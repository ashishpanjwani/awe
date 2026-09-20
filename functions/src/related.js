const { FieldPath } = require("firebase-admin/firestore");
const { db, C_DAILY } = require("./config");

/// Pick up to 5 wonders related to this one, scored by shared category,
/// emotion, country, region and tags.
///
/// `dateKey` bounds the candidates to that day or earlier. Wonders are now
/// published a runway ahead, so without the bound a wonder scheduled for the
/// 1st could cite one scheduled for the 8th — and the app fetches related
/// wonders by id directly, checking only `status == 'ready'`, so that unseen
/// future wonder would surface in the Related row.
async function computeRelatedIds(wonder, dateKey = wonder.id) {
  try {
    let q = db
      .collection(C_DAILY)
      .where("status", "==", "ready");

    if (dateKey) q = q.where(FieldPath.documentId(), "<=", dateKey);

    const snap = await q
      .orderBy(FieldPath.documentId(), "desc")
      .limit(60)
      .get();

    const scored = [];
    for (const doc of snap.docs) {
      if (doc.id === wonder.id) continue;
      const d = doc.data();
      let score = 0;
      if (d.category === wonder.category) score += 3;
      if (d.emotion === wonder.emotion) score += 2;
      if (d.place?.country === wonder.place?.country) score += 3;
      if (d.place?.region === wonder.place?.region) score += 2;
      const tags = d.tags || [];
      const wTags = wonder.tags || [];
      for (const t of tags) {
        if (wTags.includes(t)) score += 1;
      }
      if (score > 0) scored.push({ id: doc.id, score });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 5).map((s) => s.id);
  } catch (e) {
    console.warn(`[Related] Error:`, e.message);
    return [];
  }
}

module.exports = { computeRelatedIds };
