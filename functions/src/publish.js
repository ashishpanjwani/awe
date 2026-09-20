const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { FieldPath } = require("firebase-admin/firestore");

const {
  db, FieldValue, unsplashKey, REGION,
  C_DAILY, C_DRAFTS, DRAFT,
} = require("./config");
const { utcDayKey, addDays, validateWonder } = require("./util");
const { computeRelatedIds } = require("./related");
const { trackUnsplashDownload } = require("./images");
const { requireAdmin } = require("./admin");

// Fields that belong to the review process and must not follow a wonder into
// daily_wonders, where the app would have to ignore them.
const DRAFT_ONLY_FIELDS = [
  "batchId", "order", "imageCandidates", "generationLog", "editedFields",
  "publishedTo", "publishedAt", "error", "imageDownloadLocation", "imageSource",
];

/// The last date that already has a published wonder — the single source of
/// truth for where the runway ends, regardless of whether that wonder came
/// from the cron, the on-demand fallback, or a previous review batch.
async function lastCoveredDate() {
  const snap = await db.collection(C_DAILY)
    .where("status", "==", "ready")
    .orderBy(FieldPath.documentId(), "desc")
    .limit(1)
    .get();
  return snap.empty ? null : snap.docs[0].id;
}

exports.getRunway = onCall(
  { region: REGION, timeoutSeconds: 60, memory: "256MiB" },
  async (request) => {
    await requireAdmin(request);

    const today = utcDayKey(new Date());
    const last = await lastCoveredDate();

    // Days of reviewed content still ahead of the reader.
    let daysRemaining = 0;
    if (last && last >= today) {
      let cursor = today;
      while (cursor <= last) { daysRemaining++; cursor = addDays(cursor, 1); }
    }

    const [approved, review, failed, pending, published] = await Promise.all([
      db.collection(C_DRAFTS).where("status", "==", DRAFT.APPROVED).count().get(),
      db.collection(C_DRAFTS).where("status", "==", DRAFT.REVIEW).count().get(),
      db.collection(C_DRAFTS).where("status", "==", DRAFT.FAILED).count().get(),
      db.collection(C_DRAFTS).where("status", "in", [DRAFT.QUEUED, DRAFT.GENERATING]).count().get(),
      db.collection(C_DAILY).where("status", "==", "ready").count().get(),
    ]);

    return {
      today,
      lastCoveredDate: last,
      daysRemaining,
      nextPublishDate: last && last >= today ? addDays(last, 1) : today,
      approvedDrafts: approved.data().count,
      draftsInReview: review.data().count,
      failedDrafts: failed.data().count,
      pendingDrafts: pending.data().count,
      publishedCount: published.data().count,
    };
  }
);

exports.publishDrafts = onCall(
  {
    region: REGION,
    secrets: [unsplashKey],
    timeoutSeconds: 540,
    memory: "512MiB",
  },
  async (request) => {
    const uid = await requireAdmin(request);
    const { draftIds } = request.data || {};
    if (!Array.isArray(draftIds) || draftIds.length === 0) {
      throw new HttpsError("invalid-argument", "draftIds array required");
    }
    if (draftIds.length > 60) {
      throw new HttpsError("invalid-argument", "Publish at most 60 drafts at a time");
    }

    // ── Load and validate everything before writing anything ──────────────
    const refs = draftIds.map((id) => db.collection(C_DRAFTS).doc(id));
    const snaps = await db.getAll(...refs);

    const problems = [];
    const drafts = [];
    snaps.forEach((snap, i) => {
      const id = draftIds[i];
      if (!snap.exists) { problems.push({ draftId: id, errors: ["draft not found"] }); return; }
      const d = snap.data();
      if (d.status === DRAFT.PUBLISHED) { problems.push({ draftId: id, errors: ["already published"] }); return; }
      if (d.status !== DRAFT.APPROVED) { problems.push({ draftId: id, errors: [`status is "${d.status}" — approve it first`] }); return; }
      const errors = validateWonder(d);
      if (errors.length) { problems.push({ draftId: id, errors }); return; }
      drafts.push({ id, ref: snap.ref, data: d });
    });

    // All-or-nothing: a partial publish leaves a runway with holes in it,
    // which is worse than publishing nothing and being told why.
    if (problems.length) {
      throw new HttpsError("failed-precondition", "Some drafts are not publishable", { problems });
    }

    // ── Assign consecutive dates ──────────────────────────────────────────
    const today = utcDayKey(new Date());
    const last = await lastCoveredDate();
    let cursor = last && last >= today ? addDays(last, 1) : today;

    const assignments = [];
    for (const draft of drafts) {
      // Skip any date that filled up while this review was in progress —
      // a cron run mid-review must never be silently overwritten.
      for (;;) {
        const existing = await db.collection(C_DAILY).doc(cursor).get();
        if (!existing.exists || existing.data().status !== "ready") break;
        console.log(`[Publish] ${cursor} already ready, skipping`);
        cursor = addDays(cursor, 1);
      }
      assignments.push({ ...draft, dateKey: cursor });
      cursor = addDays(cursor, 1);
    }

    // ── Write ─────────────────────────────────────────────────────────────
    const writer = db.batch();
    const now = FieldValue.serverTimestamp();

    for (const a of assignments) {
      const payload = { ...a.data };
      DRAFT_ONLY_FIELDS.forEach((f) => delete payload[f]);

      payload.id = a.dateKey;
      payload.status = "ready";
      payload.createdAt = typeof a.data.createdAt === "string" ? a.data.createdAt : new Date().toISOString();
      payload.updatedAt = now;
      payload.publishedBy = uid;
      payload.relatedWonderIds = [];

      // Carry the embedding across so the duplicate guard keeps working once
      // the draft is gone. Re-wrap rather than passing the read value back.
      const emb = a.data.embedding;
      const arr = typeof emb?.toArray === "function" ? emb.toArray() : (Array.isArray(emb) ? emb : null);
      if (arr) payload.embedding = FieldValue.vector(arr);
      else delete payload.embedding;

      writer.set(db.collection(C_DAILY).doc(a.dateKey), payload, { merge: true });
      writer.update(a.ref, {
        status: DRAFT.PUBLISHED,
        publishedTo: a.dateKey,
        publishedAt: now,
        publishedBy: uid,
        updatedAt: now,
      });
    }

    await writer.commit();
    console.log(`[Publish] ${assignments.length} wonders published by ${uid}: ${assignments.map(a => a.dateKey).join(", ")}`);

    // ── After the commit: best-effort finishing touches ───────────────────
    // Both of these are non-essential, and neither should be able to undo a
    // publish that has already succeeded.

    // Unsplash wants the download ping when a photo is actually used, which
    // is now — not when it was one of ten candidates on a search result.
    for (const a of assignments) {
      if (a.data.imageSource === "unsplash" && a.data.imageDownloadLocation) {
        trackUnsplashDownload(a.data.imageDownloadLocation);
      }
    }

    // Related ids are computed after the write so each wonder can see the
    // earlier ones from this same batch. computeRelatedIds bounds candidates
    // to the wonder's own date, so nothing cites a later day.
    for (const a of assignments) {
      try {
        const related = await computeRelatedIds({ ...a.data, id: a.dateKey }, a.dateKey);
        if (related.length) {
          await db.collection(C_DAILY).doc(a.dateKey).update({ relatedWonderIds: related });
        }
      } catch (e) {
        console.warn(`[Publish] Related ids for ${a.dateKey} failed (non-fatal):`, e.message);
      }
    }

    return {
      published: assignments.map((a) => ({ draftId: a.id, dateKey: a.dateKey, title: a.data.title })),
      firstDate: assignments[0].dateKey,
      lastDate: assignments[assignments.length - 1].dateKey,
    };
  }
);

module.exports.lastCoveredDate = lastCoveredDate;
