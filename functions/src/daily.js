const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onCall, HttpsError } = require("firebase-functions/v2/https");

const { db, FieldValue, geminiApiKey, unsplashKey } = require("./config");
const { utcDayKey, pickTitleFormat, pickCategory, pickEmotion } = require("./util");
const { generateWonder, factCheck } = require("./generation");
const { getEmbedding, findSemanticConflict, findConflict, getCollectionWonderTitles } = require("./dedupe");
const { fetchUnsplashImage } = require("./images");
const { computeRelatedIds } = require("./related");

// NOTE: these two are the pre-existing, unreviewed generation paths and are
// deliberately left as they were. Both skip any date already marked ready, so
// while a reviewed runway exists they do nothing at all; they resume only if
// the runway empties, as a last resort against an empty screen.
//
// The one behavioural change they inherit: findSemanticConflict now also
// looks at wonder_drafts, so the cron can no longer burn a topic that is
// sitting in review.

// ── Scheduled: generate daily wonder ──────────────────────────────────────

exports.generateDailyWonder = onSchedule(
  {
    schedule: "5 10 * * *",
    timeZone: "UTC",
    secrets: [geminiApiKey, unsplashKey],
    timeoutSeconds: 120,
    memory: "512MiB",
    region: "us-central1",
  },
  async () => {
    // Generate for tomorrow's date so the wonder is ready before any timezone hits that midnight.
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const key = utcDayKey(tomorrow);
    const docRef = db.collection("daily_wonders").doc(key);
    console.log(`[DailyWonder] Generating for ${key}`);

    // Check if already exists
    const existing = await docRef.get();
    if (existing.exists && existing.data()?.status === "ready") {
      console.log(`[DailyWonder] Already exists for ${key}, skipping`);
      return;
    }

    // Claim the slot
    await docRef.set(
      { status: "generating", createdAt: FieldValue.serverTimestamp() },
      { merge: true }
    );

    try {
      const collectionTitles = await getCollectionWonderTitles();

      // Generate wonder with conflict-check + fact-check retry loop
      let wonder, embedding, checked;
      let avoidHint = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        wonder = await generateWonder(collectionTitles, key, avoidHint, pickTitleFormat(), pickCategory(), pickEmotion());
        embedding = await getEmbedding(
          `${wonder.title}. ${wonder.subtitle}. ${wonder.curiositySpark}. ${(wonder.tags || []).join(", ")}`
        );
        const conflict =
          (await findSemanticConflict(wonder, embedding)) ||
          (await findConflict(wonder));
        if (conflict) {
          console.log(`[DailyWonder] Conflict on attempt ${attempt}: ${conflict}`);
          avoidHint = conflict;
          continue;
        }
        // Passed duplicate check — verify the core claim is real
        const factResult = await factCheck(wonder);
        if (factResult._shouldReject) {
          console.log(`[DailyWonder] FactCheck rejected on attempt ${attempt}: ${factResult._rejectionHint}`);
          avoidHint = `"${wonder.title}" was rejected — ${factResult._rejectionHint}`;
          continue;
        }
        checked = factResult;
        break;
      }
      if (!checked) checked = wonder; // fallback: use last generated wonder if all 3 attempts failed

      // Fetch image
      const image = await fetchUnsplashImage(checked.imageSearchQuery || "");
      if (image) {
        checked.imageUrl = image.url;
        checked.imageAttribution = image.attribution;
      }

      // Compute related wonder IDs
      checked.relatedWonderIds = await computeRelatedIds(checked);

      // Write to Firestore
      checked.id = key;
      checked.status = "ready";
      checked.createdAt = checked.createdAt || new Date().toISOString();
      checked.updatedAt = FieldValue.serverTimestamp();
      if (embedding) checked.embedding = FieldValue.vector(embedding);

      await docRef.set(checked, { merge: true });
      console.log(`[DailyWonder] Stored: ${checked.title}`);
    } catch (e) {
      console.error(`[DailyWonder] Generation failed:`, e);
      await docRef.set(
        { status: "failed", error: e.message, updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
    }
  }
);

// ── On-demand daily wonder generation (Flutter fallback) ──────────────────

exports.generateDailyWonderOnDemand = onCall(
  {
    secrets: [geminiApiKey, unsplashKey],
    timeoutSeconds: 300,
    memory: "512MiB",
    region: "us-central1",
  },
  async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Must be signed in");
    const { dateKey } = request.data;
    if (!dateKey || typeof dateKey !== "string") throw new HttpsError("invalid-argument", "dateKey required");

    const docRef = db.collection("daily_wonders").doc(dateKey);

    // If already generated (race between client call and scheduled CF), return immediately.
    const existing = await docRef.get();
    if (existing.exists && existing.data()?.status === "ready") {
      console.log(`[OnDemand] Already exists for ${dateKey}, skipping`);
      return { status: "exists" };
    }

    await docRef.set(
      { status: "generating", createdAt: FieldValue.serverTimestamp() },
      { merge: true }
    );

    try {
      const collectionTitles = await getCollectionWonderTitles();

      let wonder, embedding, checked;
      let avoidHint = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        wonder = await generateWonder(collectionTitles, dateKey, avoidHint, pickTitleFormat());
        embedding = await getEmbedding(
          `${wonder.title}. ${wonder.subtitle}. ${wonder.curiositySpark}. ${(wonder.tags || []).join(", ")}`
        );
        const conflict =
          (await findSemanticConflict(wonder, embedding)) ||
          (await findConflict(wonder));
        if (conflict) {
          console.log(`[OnDemand] Conflict on attempt ${attempt}: ${conflict}`);
          avoidHint = conflict;
          continue;
        }
        const factResult = await factCheck(wonder);
        if (factResult._shouldReject) {
          console.log(`[OnDemand] FactCheck rejected on attempt ${attempt}: ${factResult._rejectionHint}`);
          avoidHint = `"${wonder.title}" was rejected — ${factResult._rejectionHint}`;
          continue;
        }
        checked = factResult;
        break;
      }
      if (!checked) checked = wonder;

      const image = await fetchUnsplashImage(checked.imageSearchQuery || "");
      if (image) {
        checked.imageUrl = image.url;
        checked.imageAttribution = image.attribution;
      }

      checked.relatedWonderIds = await computeRelatedIds(checked);
      checked.id = dateKey;
      checked.status = "ready";
      checked.createdAt = checked.createdAt || new Date().toISOString();
      checked.updatedAt = FieldValue.serverTimestamp();
      if (embedding) checked.embedding = FieldValue.vector(embedding);

      await docRef.set(checked, { merge: true });
      console.log(`[OnDemand] Stored: ${checked.title}`);
      return { status: "generated", title: checked.title };
    } catch (e) {
      console.error(`[OnDemand] Generation failed:`, e);
      await docRef.set(
        { status: "failed", error: e.message, updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
      throw new HttpsError("internal", `Generation failed: ${e.message}`);
    }
  }
);
