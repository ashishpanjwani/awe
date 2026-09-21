// Export surface only. Implementations live in src/ — see AWE_ADMIN_PLAN.md
// for how the reviewed and unreviewed generation paths relate.

// ── Existing, unreviewed generation (cron + client fallback) ──────────────
const daily = require("./src/daily");
exports.generateDailyWonder = daily.generateDailyWonder;
exports.generateDailyWonderOnDemand = daily.generateDailyWonderOnDemand;

// ── Collection wonders & maintenance ──────────────────────────────────────
const collections = require("./src/collections");
exports.generateCollectionWonders = collections.generateCollectionWonders;
exports.backfillEmbeddings = collections.backfillEmbeddings;

// ── Play billing ──────────────────────────────────────────────────────────
const play = require("./src/play");
exports.verifyPlaySubscription = play.verifyPlaySubscription;

// ── Admin: batch generation into the review queue ─────────────────────────
const drafts = require("./src/drafts");
exports.startDraftBatch = drafts.startDraftBatch;
exports.generateDraftWonder = drafts.generateDraftWonder;

// ── Admin: reviewing and refining drafts ──────────────────────────────────
const draftEdit = require("./src/draft_edit");
exports.updateDraft = draftEdit.updateDraft;
exports.setDraftStatus = draftEdit.setDraftStatus;
exports.rejectDraft = draftEdit.rejectDraft;
exports.searchDraftImages = draftEdit.searchDraftImages;
exports.setDraftImage = draftEdit.setDraftImage;
exports.regenerateDraftField = draftEdit.regenerateDraftField;
exports.recritiqueDraft = draftEdit.recritiqueDraft;
exports.retryDraft = draftEdit.retryDraft;
exports.cancelBatch = draftEdit.cancelBatch;

// ── Admin: micro-films for Reels and Shorts ───────────────────────────────
const films = require("./src/films");
exports.generateFilm = films.generateFilm;

const filmEdit = require("./src/film_edit");
exports.updateFilm = filmEdit.updateFilm;
exports.updateShot = filmEdit.updateShot;
exports.retimeShots = filmEdit.retimeShots;
exports.setFilmStatus = filmEdit.setFilmStatus;
exports.deleteFilm = filmEdit.deleteFilm;
exports.regenerateFilmScript = filmEdit.regenerateFilmScript;
exports.regenerateAllShots = filmEdit.regenerateAllShots;
exports.regenerateShotField = filmEdit.regenerateShotField;

// ── Admin: publishing to the runway ───────────────────────────────────────
const publish = require("./src/publish");
exports.getRunway = publish.getRunway;
exports.publishDrafts = publish.publishDrafts;
