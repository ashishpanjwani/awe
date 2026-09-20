// Pure helpers — no Firestore, no network.

const _TITLE_FORMATS = ["A", "B", "C", "D", "E", "F"];
const _CATEGORIES = ["place", "tradition", "taste", "story", "sound", "person"];
const _EMOTIONS = ["awe", "mystery", "serenity", "lost_worlds", "sacred", "wild"];

function pickTitleFormat() { return _TITLE_FORMATS[Math.floor(Math.random() * _TITLE_FORMATS.length)]; }
function pickCategory() { return _CATEGORIES[Math.floor(Math.random() * _CATEGORIES.length)]; }
function pickEmotion() { return _EMOTIONS[Math.floor(Math.random() * _EMOTIONS.length)]; }

function utcDayKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

/// Day key `n` days after `key` ("2026-09-20", 1 → "2026-09-21").
/// Goes through Date so month and year rollover are handled for us.
function addDays(key, n) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return utcDayKey(d);
}

function isDayKey(s) {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

const _STOP_WORDS = new Set(["the", "of", "a", "an", "in", "at", "on", "and", "or", "is", "its", "this", "to", "by", "with", "from"]);

function _titleKeywords(title) {
  return (title || "").toLowerCase().split(/\W+/).filter(w => w.length > 3 && !_STOP_WORDS.has(w));
}

function titleToId(title, placeName) {
  const slug = (s) => s
    .toLowerCase()
    .replace(/^(the|a|an)\s+/i, "")
    .replace(/[^a-z0-9\s]/g, "")
    .trim()
    .replace(/\s+/g, "_");

  // "The Marble Caves of Patagonia" → "marble_caves" + "patagonia"
  const withoutArticle = title.replace(/^the\s+/i, "");
  const ofMatch = withoutArticle.match(/^(.+?)\s+of\s+(the\s+)?(.+)$/i);
  if (ofMatch) {
    return (slug(ofMatch[1]) + "_" + slug(ofMatch[3])).substring(0, 60);
  }

  // No "of" — fall back to title slug + place name
  return (slug(title) + "_" + slug(placeName || "")).replace(/_+$/, "").substring(0, 60);
}

function tolerantJsonParse(raw) {
  let cleaned = raw.replace(/```json/g, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    cleaned = cleaned.substring(start, end + 1);
  }
  cleaned = cleaned.replace(/,\s*([}\]])/g, "$1");
  return JSON.parse(cleaned);
}

function countWords(text) {
  return (text || "").trim().split(/\s+/).filter(Boolean).length;
}

/// Everything a wonder needs before it can be written to daily_wonders.
/// Returns an array of human-readable problems; empty means publishable.
function validateWonder(w) {
  const problems = [];
  const need = (f) => {
    const v = w[f];
    if (typeof v !== "string" || !v.trim()) problems.push(`${f} is empty`);
  };
  ["title", "subtitle", "story", "curiositySpark"].forEach(need);

  if (!_CATEGORIES.includes(w.category)) problems.push(`category "${w.category}" is not one of ${_CATEGORIES.join(", ")}`);
  if (!_EMOTIONS.includes(w.emotion)) problems.push(`emotion "${w.emotion}" is not one of ${_EMOTIONS.join(", ")}`);

  const p = w.place || {};
  if (!p.name) problems.push("place.name is empty");
  if (!p.country) problems.push("place.country is empty");
  const lat = Number(p.lat), lon = Number(p.lon);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) problems.push(`place.lat ${p.lat} is out of range`);
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) problems.push(`place.lon ${p.lon} is out of range`);
  // 0,0 is in the Atlantic — always a model that failed to pick a real place.
  if (lat === 0 && lon === 0) problems.push("place lat/lon is 0,0 — no real location");

  if (!Array.isArray(w.tags) || w.tags.length === 0) problems.push("tags is empty");
  if (typeof w.imageUrl !== "string" || !w.imageUrl.trim()) problems.push("imageUrl is empty");

  return problems;
}

module.exports = {
  pickTitleFormat, pickCategory, pickEmotion,
  utcDayKey, addDays, isDayKey,
  _titleKeywords, titleToId, tolerantJsonParse, countWords,
  validateWonder,
  CATEGORIES: _CATEGORIES, EMOTIONS: _EMOTIONS, TITLE_FORMATS: _TITLE_FORMATS,
};
