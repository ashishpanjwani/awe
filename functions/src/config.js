// Shared Firebase/Gemini wiring. Required by every other module, so
// initializeApp() lands here exactly once (node caches the module).

const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
const { GoogleGenAI } = require("@google/genai");
const { defineSecret } = require("firebase-functions/params");

initializeApp();
const db = getFirestore();

const geminiApiKey = defineSecret("GEMINI_API_KEY");
const unsplashKey = defineSecret("UNSPLASH_ACCESS_KEY");

const REGION = "us-central1";

// Collections
const C_DAILY = "daily_wonders";
const C_WONDERS = "wonders";
const C_COLLECTIONS = "collections";
const C_DRAFTS = "wonder_drafts";
const C_BATCHES = "wonder_batches";
const C_ADMINS = "admins";
const C_FILMS = "wonder_films";

// Draft statuses. Deliberately disjoint from the `ready` that gates the app:
// nothing in wonder_drafts is ever readable by a client.
const DRAFT = {
  QUEUED: "queued",
  GENERATING: "generating",
  REVIEW: "review",
  APPROVED: "approved",
  REJECTED: "rejected",
  PUBLISHED: "published",
  FAILED: "failed",
};

// Statuses whose topic is spoken for, and so must be visible to the
// duplicate checks. Rejected belongs here: rejecting a draft means "not this
// subject", so a replacement must not come back with it. Only `failed` is
// absent, and only because a failed draft never produced a subject to claim.
const DRAFT_BLOCKING_STATUSES = [
  DRAFT.QUEUED, DRAFT.GENERATING, DRAFT.REVIEW,
  DRAFT.APPROVED, DRAFT.PUBLISHED, DRAFT.REJECTED,
];

// A film moves through generation, then a human pass, then the manual work
// of making stills and clips outside this app, then assembly, then posting.
const FILM = {
  GENERATING: "generating",
  REVIEW: "review",
  IN_PRODUCTION: "in_production",
  ASSEMBLED: "assembled",
  PUBLISHED: "published",
  FAILED: "failed",
};

// Models. Drafts use the stronger tier: a human reviews the output before it
// ships and the extra latency is acceptable. The cron path stays on the model
// it has always used, so nothing regresses on the unreviewed path.
//
// Both ids are verified against ListModels. "gemini-3.1-flash" was assumed
// here once and does not exist — every draft 404'd. If you change these,
// call ListModels first; a wrong id fails at generation time, not at deploy.
const MODEL_FAST = "gemini-3.1-flash-lite";
const MODEL_QUALITY = "gemini-3.8-flash";
const MODEL_EMBED = "gemini-embedding-001";

// Hard ceiling on story length. The prompt asks for 250-300 words, but a
// model asked for a word count will drift over it, so a draft that comes
// back long is trimmed rather than trusted.
const MAX_STORY_WORDS = 300;

function getAI() {
  return new GoogleGenAI({ apiKey: geminiApiKey.value() });
}

function getEmbeddingAI() {
  return new GoogleGenAI({ apiKey: geminiApiKey.value(), apiVersion: "v1" });
}

module.exports = {
  db, FieldValue, Timestamp,
  geminiApiKey, unsplashKey,
  REGION,
  C_DAILY, C_WONDERS, C_COLLECTIONS, C_DRAFTS, C_BATCHES, C_ADMINS, C_FILMS,
  DRAFT, DRAFT_BLOCKING_STATUSES, FILM,
  MODEL_FAST, MODEL_QUALITY, MODEL_EMBED, MAX_STORY_WORDS,
  getAI, getEmbeddingAI,
};
