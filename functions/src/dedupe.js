const {
  db, FieldValue, MODEL_EMBED, getEmbeddingAI,
  C_DAILY, C_WONDERS, C_DRAFTS, DRAFT_BLOCKING_STATUSES,
} = require("./config");
const { _titleKeywords } = require("./util");

const SEMANTIC_THRESHOLD = 0.10;

async function getEmbedding(text) {
  const ai = getEmbeddingAI();
  const result = await ai.models.embedContent({
    model: MODEL_EMBED,
    contents: text,
    config: { outputDimensionality: 768 },
  });
  return result.embeddings[0].values;
}

/// The text a wonder is embedded from. Kept in one place so a draft and the
/// daily wonder it becomes always hash the same way — otherwise the dedupe
/// silently stops matching across the two collections.
function embeddingText(w) {
  return `${w.title}. ${w.subtitle}. ${w.curiositySpark}. ${(w.tags || []).join(", ")}`;
}

function cosineDist(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 1 : 1 - dot / denom;
}

/// Vector-similarity check across published wonders, collection wonders and
/// pending drafts. Drafts are included so a batch can't propose a topic that
/// an earlier, still-unpublished draft already claimed.
async function findSemanticConflict(wonder, embedding, { excludeId = null } = {}) {
  const vector = FieldValue.vector(embedding);
  for (const collName of [C_DAILY, C_WONDERS, C_DRAFTS]) {
    try {
      const snap = await db
        .collection(collName)
        .findNearest("embedding", vector, {
          limit: 3,
          distanceMeasure: "COSINE",
          distanceResultField: "_dist",
        })
        .get();
      for (const doc of snap.docs) {
        if (doc.id === wonder.id || doc.id === excludeId) continue;
        // A rejected or failed draft is a topic we decided against, not one
        // we've claimed — it must not block a later attempt.
        if (collName === C_DRAFTS && !DRAFT_BLOCKING_STATUSES.includes(doc.data().status)) continue;
        const dist = doc.get("_dist") ?? 1;
        if (dist < SEMANTIC_THRESHOLD) {
          return `topic too similar to "${doc.data().title}" (distance ${dist.toFixed(3)})`;
        }
      }
    } catch (e) {
      console.error(`[SemanticConflict] ${collName} check FAILED — semantic guard skipped:`, e.message, e.stack);
    }
  }
  return null;
}

/// Structural duplicate check: same place, overlapping title keywords, or the
/// same country with a shared tag.
function _structuralConflict(wonder, docs, placeLabel, { excludeId = null } = {}) {
  const newCountry = wonder.place?.country;
  const newPlace = wonder.place?.name;
  const newTags = wonder.tags || [];
  const newWords = _titleKeywords(wonder.title);

  for (const doc of docs) {
    if (doc.id === wonder.id || doc.id === excludeId) continue;
    const d = doc.data();
    const existingWords = _titleKeywords(d.title);

    if (newPlace && d.place?.name && newPlace === d.place.name) {
      return `the place "${newPlace}" (already ${placeLabel} in ${doc.id})`;
    }
    // >=2 significant title words shared = same subject, different framing
    const titleOverlap = newWords.filter(w => existingWords.includes(w));
    if (titleOverlap.length >= 2) {
      return `title too similar to "${d.title}" -- shared keywords: ${titleOverlap.join(", ")}`;
    }
    if (newCountry && newCountry === d.place?.country) {
      const overlap = newTags.filter(t => (d.tags || []).includes(t));
      if (overlap.length >= 1) {
        return `${newCountry} with topic overlap on: ${overlap.join(", ")}`;
      }
    }
  }
  return null;
}

async function findConflict(wonder, opts = {}) {
  try {
    const snap = await db.collection(C_DAILY)
      .where("status", "==", "ready")
      .select("place", "tags", "title")
      .get();
    return _structuralConflict(wonder, snap.docs, "covered", opts);
  } catch (e) {
    console.warn("[Conflict] Check failed (non-fatal):", e.message);
    return null;
  }
}

async function findConflictInWonders(wonder, opts = {}) {
  try {
    const snap = await db.collection(C_WONDERS)
      .where("status", "==", "ready")
      .select("place", "tags", "title")
      .get();
    return _structuralConflict(wonder, snap.docs, "in collections", opts);
  } catch (e) {
    console.warn("[WonderConflict] Check failed:", e.message);
    return null;
  }
}

/// Same structural check against drafts that are still headed for publication.
async function findConflictInDrafts(wonder, opts = {}) {
  try {
    const snap = await db.collection(C_DRAFTS)
      .where("status", "in", DRAFT_BLOCKING_STATUSES)
      .select("place", "tags", "title")
      .get();
    return _structuralConflict(wonder, snap.docs, "drafted", opts);
  } catch (e) {
    console.warn("[DraftConflict] Check failed:", e.message);
    return null;
  }
}

/// Every duplicate guard in one call, cheapest first. Returns a reason string
/// suitable for feeding back to the model as an avoid-hint, or null.
async function findAnyConflict(wonder, embedding, opts = {}) {
  return (
    (await findSemanticConflict(wonder, embedding, opts)) ||
    (await findConflict(wonder, opts)) ||
    (await findConflictInWonders(wonder, opts)) ||
    (await findConflictInDrafts(wonder, opts))
  );
}

async function getAllTitles() {
  try {
    const snap = await db.collection(C_DAILY)
      .where("status", "==", "ready")
      .select("title")
      .get();
    return snap.docs.map(doc => (doc.data().title || "").trim()).filter(t => t.length > 0);
  } catch (e) {
    console.warn("[AllTitles] Error:", e.message);
    return [];
  }
}

async function getCollectionWonderTitles() {
  try {
    const snap = await db.collection(C_WONDERS).get();
    return snap.docs
      .map((doc) => (doc.data().title || "").trim())
      .filter((t) => t.length > 0);
  } catch (e) {
    console.warn("[CollectionTitles] Error:", e.message);
    return [];
  }
}

/// Titles of drafts still headed for publication, so a new batch doesn't
/// re-propose something already sitting in review.
async function getDraftTitles() {
  try {
    const snap = await db.collection(C_DRAFTS)
      .where("status", "in", DRAFT_BLOCKING_STATUSES)
      .select("title")
      .get();
    return snap.docs.map(d => (d.data().title || "").trim()).filter(t => t.length > 0);
  } catch (e) {
    console.warn("[DraftTitles] Error:", e.message);
    return [];
  }
}

module.exports = {
  SEMANTIC_THRESHOLD,
  getEmbedding, embeddingText, cosineDist,
  findSemanticConflict, findConflict, findConflictInWonders, findConflictInDrafts,
  findAnyConflict,
  getAllTitles, getCollectionWonderTitles, getDraftTitles,
};
