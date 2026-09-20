const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFunctions } = require("firebase-admin/functions");

const {
  db, FieldValue, geminiApiKey, unsplashKey, REGION,
  C_DRAFTS, C_BATCHES, DRAFT, MODEL_QUALITY, getAI,
} = require("./config");
const { tolerantJsonParse, CATEGORIES, EMOTIONS } = require("./util");
const { getEmbedding, embeddingText, findAnyConflict } = require("./dedupe");
const { critiqueWonder } = require("./generation");
const { searchUnsplash } = require("./images");
const { requireAdmin } = require("./admin");

// Fields a reviewer may edit by hand. Anything not listed here — status,
// embedding, batchId, generationLog — is owned by the pipeline.
const TEXT_FIELDS = ["title", "subtitle", "story", "curiositySpark", "imageSearchQuery"];
const EDITABLE = new Set([...TEXT_FIELDS, "tags", "category", "emotion", "place"]);

// Changing any of these changes what the wonder is *about*, so the embedding
// has to be recomputed or the duplicate checks drift out of sync with reality.
const SEMANTIC_FIELDS = new Set(["title", "subtitle", "curiositySpark", "tags"]);

async function loadDraft(draftId) {
  if (!draftId || typeof draftId !== "string") {
    throw new HttpsError("invalid-argument", "draftId required");
  }
  const ref = db.collection(C_DRAFTS).doc(draftId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", `Draft ${draftId} not found`);
  return { ref, draft: snap.data() };
}

function assertMutable(draft) {
  if (draft.status === DRAFT.PUBLISHED) {
    throw new HttpsError("failed-precondition", "This draft is already published — edit the daily wonder instead");
  }
}

// ── Inline edits ──────────────────────────────────────────────────────────

exports.updateDraft = onCall(
  { region: REGION, secrets: [geminiApiKey], timeoutSeconds: 120, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { draftId, fields } = request.data || {};
    if (!fields || typeof fields !== "object") {
      throw new HttpsError("invalid-argument", "fields object required");
    }

    const { ref, draft } = await loadDraft(draftId);
    assertMutable(draft);

    const update = {};
    const touched = [];
    let semanticChanged = false;

    for (const [key, value] of Object.entries(fields)) {
      if (!EDITABLE.has(key)) {
        throw new HttpsError("invalid-argument", `Field "${key}" is not editable`);
      }
      if (key === "category" && !CATEGORIES.includes(value)) {
        throw new HttpsError("invalid-argument", `category must be one of ${CATEGORIES.join(", ")}`);
      }
      if (key === "emotion" && !EMOTIONS.includes(value)) {
        throw new HttpsError("invalid-argument", `emotion must be one of ${EMOTIONS.join(", ")}`);
      }
      if (key === "tags" && !Array.isArray(value)) {
        throw new HttpsError("invalid-argument", "tags must be an array");
      }
      if (key === "place" && (typeof value !== "object" || value === null)) {
        throw new HttpsError("invalid-argument", "place must be an object");
      }
      update[key] = value;
      touched.push(key);
      if (SEMANTIC_FIELDS.has(key)) semanticChanged = true;
    }

    if (!touched.length) return { updated: [] };

    if (semanticChanged) {
      const merged = { ...draft, ...update };
      try {
        const embedding = await getEmbedding(embeddingText(merged));
        update.embedding = FieldValue.vector(embedding);
      } catch (e) {
        console.warn(`[Draft] Re-embed after edit failed (non-fatal):`, e.message);
      }
    }

    update.editedFields = FieldValue.arrayUnion(...touched);
    update.updatedAt = FieldValue.serverTimestamp();

    await ref.update(update);
    console.log(`[Draft] ${draftId} edited: ${touched.join(", ")}`);
    return { updated: touched, reEmbedded: semanticChanged };
  }
);

// ── Approve / reject ──────────────────────────────────────────────────────

exports.setDraftStatus = onCall(
  { region: REGION, timeoutSeconds: 60, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { draftId, status } = request.data || {};
    // Rejection goes through rejectDraft, which also queues the replacement.
    if (![DRAFT.APPROVED, DRAFT.REVIEW].includes(status)) {
      throw new HttpsError("invalid-argument", `status must be ${DRAFT.APPROVED} or ${DRAFT.REVIEW}`);
    }
    const { ref, draft } = await loadDraft(draftId);
    assertMutable(draft);

    await ref.update({ status, updatedAt: FieldValue.serverTimestamp() });
    console.log(`[Draft] ${draftId} -> ${status}`);
    return { draftId, status };
  }
);

// ── Images ────────────────────────────────────────────────────────────────

/// Re-run the Unsplash search, optionally with a different query, and store
/// the candidates on the draft for the reviewer to choose from.
exports.searchDraftImages = onCall(
  { region: REGION, secrets: [unsplashKey], timeoutSeconds: 120, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { draftId, query } = request.data || {};
    const { ref, draft } = await loadDraft(draftId);
    assertMutable(draft);

    const q = (query || draft.imageSearchQuery || "").trim();
    if (!q) throw new HttpsError("invalid-argument", "No search query to run");

    const candidates = await searchUnsplash(q, 10);
    await ref.update({
      imageCandidates: candidates,
      imageSearchQuery: q,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { query: q, candidates };
  }
);

/// Commit one image to the draft — either a candidate from the grid or a URL
/// pasted by hand when nothing Unsplash returned is right.
exports.setDraftImage = onCall(
  { region: REGION, timeoutSeconds: 60, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { draftId, url, attribution, downloadLocation, source } = request.data || {};
    if (typeof url !== "string" || !/^https:\/\//.test(url)) {
      throw new HttpsError("invalid-argument", "url must be an https URL");
    }
    const { ref, draft } = await loadDraft(draftId);
    assertMutable(draft);

    const isCustom = source === "custom" || !downloadLocation;
    if (isCustom && !(attribution || "").trim()) {
      throw new HttpsError("invalid-argument", "A custom image needs attribution text");
    }

    await ref.update({
      imageUrl: url,
      imageAttribution: attribution || "",
      imageDownloadLocation: isCustom ? "" : downloadLocation,
      imageSource: isCustom ? "custom" : "unsplash",
      editedFields: FieldValue.arrayUnion("imageUrl"),
      updatedAt: FieldValue.serverTimestamp(),
    });
    console.log(`[Draft] ${draftId} image set (${isCustom ? "custom" : "unsplash"})`);
    return { draftId, imageUrl: url };
  }
);

// ── Regenerate one field ──────────────────────────────────────────────────

const FIELD_BRIEF = {
  title: 'A title. Specific and surprising. Never "The [Adjective] [Noun] of [Place]".',
  subtitle: 'One sentence that earns its place. Must NOT start with "Where" or "When".',
  story: "The full story: 500-800 words, narrative voice, 4-6 short paragraphs separated by \\n\\n, hooking in the first paragraph.",
  curiositySpark: "The ONE fact that makes someone want to share this.",
  tags: "3-5 specific keywords, not generic ones like travel or beautiful.",
  imageSearchQuery: "A 3-6 word Unsplash search query for a beautiful, relevant landscape photo. Be specific; for traditions or people describe the visual scene.",
};

exports.regenerateDraftField = onCall(
  { region: REGION, secrets: [geminiApiKey], timeoutSeconds: 300, memory: "512MiB" },
  async (request) => {
    await requireAdmin(request);
    const { draftId, field, instruction } = request.data || {};
    if (!FIELD_BRIEF[field] && field !== "tags") {
      throw new HttpsError("invalid-argument", `Cannot regenerate "${field}"`);
    }
    const { ref, draft } = await loadDraft(draftId);
    assertMutable(draft);

    const ai = getAI();
    const prompt = `You are rewriting ONE field of an existing wonder for a daily discovery app. Everything else about the wonder stays exactly as it is — do not change the subject, the place, or the facts.

Current wonder:
Title: ${draft.title}
Subtitle: ${draft.subtitle}
Category: ${draft.category} | Emotion: ${draft.emotion}
Place: ${draft.place?.name}, ${draft.place?.country}
Curiosity Spark: ${draft.curiositySpark}
Tags: ${(draft.tags || []).join(", ")}
Story:
${draft.story}

Rewrite ONLY the "${field}" field.
Brief: ${FIELD_BRIEF[field]}
${instruction ? `The editor asks specifically: ${instruction}` : ""}
Do not reproduce the current ${field} — produce a genuinely different one.

Output ONLY this JSON:
{ "${field}": ${field === "tags" ? "[string]" : "string"} }`;

    const result = await ai.models.generateContent({
      model: MODEL_QUALITY,
      contents: prompt,
      config: { responseMimeType: "application/json", temperature: 0.95 },
    });

    const text = result.text;
    if (!text || !text.trim()) throw new HttpsError("internal", "Empty response from the model");

    const parsed = tolerantJsonParse(text);
    const value = parsed[field];
    if (value === undefined || value === null || (typeof value === "string" && !value.trim())) {
      throw new HttpsError("internal", `Model did not return a ${field}`);
    }

    const update = { [field]: value, updatedAt: FieldValue.serverTimestamp() };
    const merged = { ...draft, [field]: value };
    let conflict = null;

    if (SEMANTIC_FIELDS.has(field)) {
      try {
        const embedding = await getEmbedding(embeddingText(merged));
        update.embedding = FieldValue.vector(embedding);
        // A new title or tag set can collide with something already covered,
        // so re-check rather than assume a field-level rewrite stays unique.
        conflict = await findAnyConflict(merged, embedding, { excludeId: draftId });
      } catch (e) {
        console.warn(`[Draft] Re-check after ${field} rewrite failed (non-fatal):`, e.message);
      }
    }

    await ref.update(update);
    console.log(`[Draft] ${draftId} regenerated ${field}${conflict ? ` (conflict: ${conflict})` : ""}`);
    return { draftId, field, value, conflict };
  }
);

// ── Re-critique after edits ───────────────────────────────────────────────

exports.recritiqueDraft = onCall(
  { region: REGION, secrets: [geminiApiKey], timeoutSeconds: 300, memory: "512MiB" },
  async (request) => {
    await requireAdmin(request);
    const { draftId } = request.data || {};
    const { ref, draft } = await loadDraft(draftId);
    assertMutable(draft);

    const critique = await critiqueWonder(draft, { model: MODEL_QUALITY });
    if (!critique) throw new HttpsError("internal", "Critique failed");

    await ref.update({
      "generationLog.critique": critique,
      "generationLog.finalScore": critique.overall,
      "generationLog.belowThreshold": critique.overall < 7,
      "generationLog.recritiquedAt": FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { draftId, critique };
  }
);

// ── Retry a failed draft ──────────────────────────────────────────────────

exports.retryDraft = onCall(
  { region: REGION, timeoutSeconds: 60, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { draftId } = request.data || {};
    const { ref, draft } = await loadDraft(draftId);
    if (draft.status !== DRAFT.FAILED) {
      throw new HttpsError("failed-precondition", `Only failed drafts can be retried (this one is ${draft.status})`);
    }

    await ref.update({ status: DRAFT.QUEUED, error: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
    await getFunctions().taskQueue("generateDraftWonder").enqueue({ draftId, batchId: draft.batchId || null });
    console.log(`[Draft] ${draftId} re-queued`);
    return { draftId, status: DRAFT.QUEUED };
  }
);

// ── Stop a batch in flight ────────────────────────────────────────────────

/// Deletes the drafts that have not started yet. Their queued tasks then find
/// no document and no-op, so nothing has to be cancelled in Cloud Tasks.
///
/// The one currently generating is left alone: it is mid-flight inside a
/// function invocation and stopping it would mean killing work already paid
/// for. It finishes and lands in review like any other.
exports.cancelBatch = onCall(
  { region: REGION, timeoutSeconds: 120, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { batchId } = request.data || {};
    if (!batchId) throw new HttpsError("invalid-argument", "batchId required");

    const snap = await db.collection(C_DRAFTS)
      .where("batchId", "==", batchId)
      .where("status", "==", DRAFT.QUEUED)
      .get();

    if (snap.empty) return { cancelled: 0 };

    const writer = db.batch();
    snap.docs.forEach((d) => writer.delete(d.ref));
    writer.update(db.collection("wonder_batches").doc(batchId), {
      total: FieldValue.increment(-snap.size),
      cancelledAt: FieldValue.serverTimestamp(),
    });
    await writer.commit();

    console.log(`[Batch] ${batchId}: cancelled ${snap.size} queued drafts`);
    return { cancelled: snap.size };
  }
);

// ── Reject, and generate a replacement ────────────────────────────────────

/// Rejecting is not merely setting a draft aside. A batch of fourteen is
/// fourteen days of content, so discarding one leaves a hole that somebody
/// has to notice and fill later. This closes that loop: the draft is
/// rejected and a fresh one is queued into the same slot immediately.
///
/// The rejected draft is kept rather than deleted. It still holds its
/// embedding, and rejected topics block duplicates — so the replacement
/// cannot come back with the subject you just turned down.
exports.rejectDraft = onCall(
  { region: REGION, timeoutSeconds: 120, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);
    const { draftId, replace = true, reason } = request.data || {};

    const { ref, draft } = await loadDraft(draftId);
    assertMutable(draft);
    if (draft.status === DRAFT.REJECTED) {
      throw new HttpsError("failed-precondition", "This draft is already rejected");
    }

    const now = FieldValue.serverTimestamp();
    await ref.update({
      status: DRAFT.REJECTED,
      rejectedAt: now,
      rejectedReason: reason || null,
      updatedAt: now,
    });

    if (!replace) {
      console.log(`[Draft] ${draftId} rejected, no replacement`);
      return { draftId, replacementId: null };
    }

    const replacement = db.collection(C_DRAFTS).doc();
    const writer = db.batch();
    writer.set(replacement, {
      id: replacement.id,
      batchId: draft.batchId || null,
      // Same slot, so the batch list keeps the order the editor knows.
      order: draft.order ?? 0,
      status: DRAFT.QUEUED,
      replacesDraftId: draftId,
      createdAt: now,
      updatedAt: now,
      editedFields: [],
    });

    // A finished draft counted toward the batch's progress; its replacement
    // has not been written yet, so hand that tally back.
    if (draft.batchId && ![DRAFT.QUEUED, DRAFT.GENERATING].includes(draft.status)) {
      writer.update(db.collection(C_BATCHES).doc(draft.batchId), {
        completed: FieldValue.increment(-1),
      });
    }
    await writer.commit();

    await getFunctions().taskQueue("generateDraftWonder")
      .enqueue({ draftId: replacement.id, batchId: draft.batchId || null });

    console.log(`[Draft] ${draftId} rejected -> replacement ${replacement.id} queued`);
    return { draftId, replacementId: replacement.id };
  }
);
