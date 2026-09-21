"use client";

import { httpsCallable, type HttpsCallableResult } from "firebase/functions";
import { functions } from "./firebase";
import type { Draft, ImageCandidate, Critique, Runway, RegenerableField } from "./types";
import type { Film, FilmStatus, Shot, RegenerableShotField } from "./film-types";

/// Every mutation goes through a callable rather than writing Firestore
/// directly, so the admin claim is checked server-side on every single one.
async function call<Req, Res>(name: string, data?: Req): Promise<Res> {
  try {
    const fn = httpsCallable<Req, Res>(functions(), name, { timeout: 540_000 });
    const res: HttpsCallableResult<Res> = await fn(data as Req);
    return res.data;
  } catch (e) {
    throw toReadableError(e, name);
  }
}

/// Firebase wraps everything as "internal" with a terse message. Unwrap the
/// per-draft validation details from publishDrafts so the UI can show which
/// draft is blocking rather than a bare failure.
export class ApiError extends Error {
  problems?: { draftId: string; errors: string[] }[];
  constructor(message: string, problems?: { draftId: string; errors: string[] }[]) {
    super(message);
    this.name = "ApiError";
    this.problems = problems;
  }
}

function toReadableError(e: unknown, name: string): ApiError {
  const err = e as { message?: string; details?: { problems?: { draftId: string; errors: string[] }[] } };
  const problems = err?.details?.problems;
  return new ApiError(err?.message || `${name} failed`, problems);
}

export const api = {
  runway: () => call<void, Runway>("getRunway"),

  startBatch: (count: number) =>
    call<{ count: number }, { batchId: string; count: number; draftIds: string[] }>(
      "startDraftBatch", { count }),

  updateDraft: (draftId: string, fields: Partial<Draft>) =>
    call<{ draftId: string; fields: Partial<Draft> }, { updated: string[]; reEmbedded: boolean }>(
      "updateDraft", { draftId, fields }),

  reject: (draftId: string, reason?: string) =>
    call<{ draftId: string; reason?: string }, { draftId: string; replacementId: string | null }>(
      "rejectDraft", { draftId, reason }),

  setStatus: (draftId: string, status: "approved" | "review") =>
    call<{ draftId: string; status: string }, { draftId: string; status: string }>(
      "setDraftStatus", { draftId, status }),

  searchImages: (draftId: string, query?: string) =>
    call<{ draftId: string; query?: string }, { query: string; candidates: ImageCandidate[] }>(
      "searchDraftImages", { draftId, query }),

  setImage: (draftId: string, image: {
    url: string; attribution: string; downloadLocation?: string; source: "unsplash" | "custom";
  }) => call<Record<string, unknown>, { draftId: string; imageUrl: string }>(
    "setDraftImage", { draftId, ...image }),

  regenerate: (draftId: string, field: RegenerableField, instruction?: string) =>
    call<{ draftId: string; field: string; instruction?: string },
         { draftId: string; field: string; value: string | string[]; conflict: string | null }>(
      "regenerateDraftField", { draftId, field, instruction }),

  recritique: (draftId: string) =>
    call<{ draftId: string }, { draftId: string; critique: Critique }>(
      "recritiqueDraft", { draftId }),

  cancelBatch: (batchId: string) =>
    call<{ batchId: string }, { cancelled: number }>("cancelBatch", { batchId }),

  retry: (draftId: string) =>
    call<{ draftId: string }, { draftId: string; status: string }>("retryDraft", { draftId }),

  // ── Films ──────────────────────────────────────────────────────────────

  generateFilm: (collection: string, wonderId: string, targetSeconds: number) =>
    call<{ collection: string; wonderId: string; targetSeconds: number },
         { filmId: string; shotCount: number; words: number }>(
      "generateFilm", { collection, wonderId, targetSeconds }),

  updateFilm: (filmId: string, fields: Record<string, string | number>) =>
    call<{ filmId: string; fields: Record<string, string | number> }, { filmId: string; updated: string[] }>(
      "updateFilm", { filmId, fields }),

  updateShot: (filmId: string, shotIndex: number, fields: Partial<Shot>) =>
    call<{ filmId: string; shotIndex: number; fields: Partial<Shot> }, { shot: Shot }>(
      "updateShot", { filmId, shotIndex, fields }),

  retimeShots: (filmId: string) =>
    call<{ filmId: string }, { filmId: string; shots: number }>("retimeShots", { filmId }),

  setFilmStatus: (filmId: string, status: FilmStatus) =>
    call<{ filmId: string; status: FilmStatus }, { filmId: string; status: string }>(
      "setFilmStatus", { filmId, status }),

  deleteFilm: (filmId: string) =>
    call<{ filmId: string }, { filmId: string; deleted: boolean }>("deleteFilm", { filmId }),

  regenerateFilmScript: (filmId: string, instruction?: string) =>
    call<{ filmId: string; instruction?: string }, { filmId: string; words: number }>(
      "regenerateFilmScript", { filmId, instruction }),

  regenerateAllShots: (filmId: string, keepProgress = true) =>
    call<{ filmId: string; keepProgress: boolean }, { filmId: string; shots: number }>(
      "regenerateAllShots", { filmId, keepProgress }),

  regenerateShotField: (filmId: string, shotIndex: number, field: RegenerableShotField, instruction?: string) =>
    call<{ filmId: string; shotIndex: number; field: string; instruction?: string },
         { filmId: string; shotIndex: number; field: string; value: string }>(
      "regenerateShotField", { filmId, shotIndex, field, instruction }),

  publish: (draftIds: string[]) =>
    call<{ draftIds: string[] },
         { published: { draftId: string; dateKey: string; title: string }[];
           firstDate: string; lastDate: string }>("publishDrafts", { draftIds }),
};
