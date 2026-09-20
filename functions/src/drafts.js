const { onCall } = require("firebase-functions/v2/https");
const { onTaskDispatched } = require("firebase-functions/v2/tasks");
const { getFunctions } = require("firebase-admin/functions");

const {
  db, FieldValue, geminiApiKey, unsplashKey, REGION,
  C_DRAFTS, C_BATCHES, DRAFT, MODEL_QUALITY, MAX_STORY_WORDS,
} = require("./config");
const { pickTitleFormat, pickCategory, pickEmotion, countWords } = require("./util");
const { generateWonder, factCheck, critiqueWonder, tightenStory, CRITIC_THRESHOLD } = require("./generation");
const { getEmbedding, embeddingText, findAnyConflict, getCollectionWonderTitles, getDraftTitles } = require("./dedupe");
const { searchUnsplash } = require("./images");
const { requireAdmin } = require("./admin");

const MAX_ATTEMPTS = 5;
const IMAGE_CANDIDATES = 10;
const DEFAULT_BATCH_SIZE = 14;
const MAX_BATCH_SIZE = 30;

// ── Start a batch ─────────────────────────────────────────────────────────

/// Creates the batch and its placeholder drafts, then hands the work to a
/// task queue and returns immediately. Generating 14 wonders at this quality
/// takes far longer than any single function may run, so the request must not
/// wait for it — the admin UI watches Firestore instead.
exports.startDraftBatch = onCall(
  { region: REGION, timeoutSeconds: 120, memory: "256MiB" },
  async (request) => {
    const uid = await requireAdmin(request);

    const raw = Number(request.data?.count ?? DEFAULT_BATCH_SIZE);
    const count = Math.max(1, Math.min(MAX_BATCH_SIZE, Math.floor(raw) || DEFAULT_BATCH_SIZE));

    const batchRef = db.collection(C_BATCHES).doc();
    const now = FieldValue.serverTimestamp();

    const writer = db.batch();
    writer.set(batchRef, {
      id: batchRef.id,
      total: count,
      completed: 0,
      failed: 0,
      startedBy: uid,
      startedAt: now,
      finishedAt: null,
    });

    const draftIds = [];
    for (let i = 0; i < count; i++) {
      const draftRef = db.collection(C_DRAFTS).doc();
      draftIds.push(draftRef.id);
      writer.set(draftRef, {
        id: draftRef.id,
        batchId: batchRef.id,
        order: i,
        status: DRAFT.QUEUED,
        createdAt: now,
        updatedAt: now,
        editedFields: [],
      });
    }
    await writer.commit();

    // maxConcurrentDispatches is 1 on this queue, so these run strictly one
    // after another. That is not only a timeout dodge: each draft's duplicate
    // check must be able to see the drafts generated before it in the batch.
    const queue = getFunctions().taskQueue("generateDraftWonder");
    for (const draftId of draftIds) {
      await queue.enqueue({ draftId, batchId: batchRef.id });
    }

    console.log(`[Batch] ${batchRef.id}: queued ${count} drafts for ${uid}`);
    return { batchId: batchRef.id, count, draftIds };
  }
);

// ── Generate one draft ────────────────────────────────────────────────────

exports.generateDraftWonder = onTaskDispatched(
  {
    region: REGION,
    secrets: [geminiApiKey, unsplashKey],
    timeoutSeconds: 540,
    memory: "512MiB",
    retryConfig: { maxAttempts: 3, minBackoffSeconds: 10 },
    rateLimits: { maxConcurrentDispatches: 1, maxDispatchesPerSecond: 1 },
  },
  async (request) => {
    const { draftId, batchId } = request.data || {};
    if (!draftId) { console.error("[Draft] No draftId in task payload"); return; }

    const draftRef = db.collection(C_DRAFTS).doc(draftId);
    const snap = await draftRef.get();
    if (!snap.exists) { console.warn(`[Draft] ${draftId} no longer exists, skipping`); return; }

    const current = snap.data().status;
    if (current !== DRAFT.QUEUED && current !== DRAFT.FAILED) {
      console.log(`[Draft] ${draftId} is ${current}, not regenerating`);
      return;
    }

    await draftRef.update({ status: DRAFT.GENERATING, updatedAt: FieldValue.serverTimestamp() });

    const log = { attempts: [], model: MODEL_QUALITY };

    try {
      const [collectionTitles, draftTitles] = await Promise.all([
        getCollectionWonderTitles(),
        getDraftTitles(),
      ]);
      const avoidTitles = [...collectionTitles, ...draftTitles];

      let best = null;
      let avoidHint = null;

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const entry = { attempt };

        const wonder = await generateWonder(
          avoidTitles, null, avoidHint,
          pickTitleFormat(), pickCategory(), pickEmotion(),
          { model: MODEL_QUALITY }
        );
        entry.title = wonder.title;

        const embedding = await getEmbedding(embeddingText(wonder));

        const conflict = await findAnyConflict(wonder, embedding, { excludeId: draftId });
        if (conflict) {
          entry.outcome = "duplicate";
          entry.detail = conflict;
          log.attempts.push(entry);
          avoidHint = conflict;
          console.log(`[Draft] ${draftId} attempt ${attempt}: duplicate — ${conflict}`);
          continue;
        }

        const factResult = await factCheck(wonder, { model: MODEL_QUALITY });
        if (factResult._shouldReject) {
          entry.outcome = "factcheck-rejected";
          entry.detail = factResult._rejectionHint;
          log.attempts.push(entry);
          avoidHint = `"${wonder.title}" was rejected — ${factResult._rejectionHint}`;
          console.log(`[Draft] ${draftId} attempt ${attempt}: factcheck rejected — ${factResult._rejectionHint}`);
          continue;
        }
        delete factResult._shouldReject;
        delete factResult._rejectionHint;

        const critique = await critiqueWonder(factResult, { model: MODEL_QUALITY });
        entry.critique = critique;

        // Keep the strongest candidate that cleared duplication and fact
        // checking, even if the critic marked it down.
        const score = critique?.overall ?? 0;
        if (!best || score > best.score) {
          best = { wonder: factResult, embedding, score, critique };
        }

        if (critique && critique.overall < CRITIC_THRESHOLD) {
          entry.outcome = "below-threshold";
          entry.detail = `scored ${critique.overall}/10 — ${critique.reasons}`;
          log.attempts.push(entry);
          avoidHint = `the previous attempt scored ${critique.overall}/10. ${critique.reasons} Pick a different subject entirely rather than rewriting this one.`;
          console.log(`[Draft] ${draftId} attempt ${attempt}: below threshold (${critique.overall})`);
          continue;
        }

        entry.outcome = "accepted";
        log.attempts.push(entry);
        break;
      }

      if (!best) {
        // Nothing survived duplication and fact checking. Failing is correct:
        // the old pipeline's habit of shipping the last rejected wonder is
        // exactly what this whole review flow exists to stop.
        await draftRef.update({
          status: DRAFT.FAILED,
          error: "No candidate passed duplicate and fact checks in " + MAX_ATTEMPTS + " attempts",
          generationLog: log,
          updatedAt: FieldValue.serverTimestamp(),
        });
        await bumpBatch(batchId, { failed: 1 });
        return;
      }

      const wonder = best.wonder;

      // Enforce the word ceiling before anyone reads it. Two passes, because
      // one pass sometimes lands just over; after that, leave it long and let
      // the editor see the flag rather than mangling the prose further.
      log.words = countWords(wonder.story);
      if (log.words > MAX_STORY_WORDS) {
        log.trimmedFrom = log.words;
        for (let pass = 1; pass <= 2; pass++) {
          try {
            const tightened = await tightenStory(wonder, MAX_STORY_WORDS, { model: MODEL_QUALITY });
            const words = countWords(tightened);
            // Only accept a trim that actually helped and kept the story whole.
            if (words < log.words && words > MAX_STORY_WORDS * 0.6) {
              wonder.story = tightened;
              log.words = words;
            }
            if (log.words <= MAX_STORY_WORDS) break;
          } catch (e) {
            console.warn(`[Draft] ${draftId} trim pass ${pass} failed:`, e.message);
            break;
          }
        }
        console.log(`[Draft] ${draftId} trimmed ${log.trimmedFrom} -> ${log.words} words`);
      }

      log.belowThreshold = best.score > 0 && best.score < CRITIC_THRESHOLD;
      log.finalScore = best.score;
      log.critique = best.critique;

      // Image candidates rather than a single blind pick. The reviewer
      // chooses; the download ping fires at publish time for that choice.
      const candidates = await searchUnsplash(wonder.imageSearchQuery || "", IMAGE_CANDIDATES);

      const payload = {
        ...wonder,
        id: draftId,
        batchId: batchId || null,
        status: DRAFT.REVIEW,
        imageCandidates: candidates,
        imageUrl: candidates[0]?.url || "",
        imageAttribution: candidates[0]?.attribution || "",
        imageDownloadLocation: candidates[0]?.downloadLocation || "",
        imageSource: candidates.length ? "unsplash" : "none",
        embedding: FieldValue.vector(best.embedding),
        generationLog: log,
        error: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      delete payload.createdAt; // keep the placeholder's original createdAt

      await draftRef.set(payload, { merge: true });
      await bumpBatch(batchId, { completed: 1 });
      console.log(`[Draft] ${draftId} ready for review: "${wonder.title}" (score ${best.score})`);
    } catch (e) {
      console.error(`[Draft] ${draftId} generation failed:`, e);
      await draftRef.update({
        status: DRAFT.FAILED,
        error: e.message,
        generationLog: log,
        updatedAt: FieldValue.serverTimestamp(),
      });
      await bumpBatch(batchId, { failed: 1 });
      throw e; // let Cloud Tasks retry
    }
  }
);

async function bumpBatch(batchId, { completed = 0, failed = 0 }) {
  if (!batchId) return;
  const ref = db.collection(C_BATCHES).doc(batchId);
  try {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;
      const d = snap.data();
      const nextCompleted = (d.completed || 0) + completed;
      const nextFailed = (d.failed || 0) + failed;
      const done = nextCompleted + nextFailed >= (d.total || 0);
      tx.update(ref, {
        completed: nextCompleted,
        failed: nextFailed,
        finishedAt: done ? FieldValue.serverTimestamp() : null,
      });
    });
  } catch (e) {
    console.warn(`[Batch] Could not update ${batchId}:`, e.message);
  }
}

module.exports.bumpBatch = bumpBatch;
module.exports.MAX_ATTEMPTS = MAX_ATTEMPTS;
