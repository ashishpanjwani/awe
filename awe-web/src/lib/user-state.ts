"use client";

import { deleteDoc, deleteField, doc, FieldPath, getDoc, increment, setDoc, updateDoc } from "firebase/firestore";
import { track } from "./analytics";
import { auth, db } from "./firebase";
import { EMPTY_USER_STATE, type KeptWonderDetails, type Wonder, type WonderUserState } from "./types";

/// The reader's own record, users/{uid}/wonder_state/stats, one for one with
/// awe-app's WonderUserService. The streak fields that service still writes
/// are left alone: Awe no longer has a streak, so the web never shows or
/// updates one.

let cached: { uid: string; state: WonderUserState } | null = null;
const listeners = new Set<(s: WonderUserState) => void>();

function statsDoc() {
  const uid = auth().currentUser?.uid;
  return uid ? { uid, ref: doc(db(), "users", uid, "wonder_state", "stats") } : null;
}

function publish(uid: string, state: WonderUserState) {
  cached = { uid, state };
  listeners.forEach((l) => l(state));
}

/// Re-renders callers whenever a keep changes anywhere on the page.
export function subscribeUserState(fn: (s: WonderUserState) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function invalidateUserState() {
  cached = null;
}

const LEGACY_DETAIL_PREFIX = "keptWonderDetails.";

function parseState(data: Record<string, unknown>): WonderUserState {
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const counts = (v: unknown) =>
    Object.fromEntries(
      Object.entries((v ?? {}) as Record<string, unknown>).filter(([, n]) => typeof n === "number")
    ) as Record<string, number>;

  const saved = arr(data.savedWonderIds);
  // Old documents predate engagedWonderIds; their likes were the atlas.
  const engaged = "engagedWonderIds" in data ? arr(data.engagedWonderIds) : saved;

  // Details live under the keptWonderDetails map. The app writes them with
  // a dotted key inside set(merge), which Firestore stores as a top-level
  // field literally named "keptWonderDetails.<id>", so read both shapes.
  const details: Record<string, KeptWonderDetails> = {};
  const addDetail = (id: string, raw: unknown) => {
    if (!raw || typeof raw !== "object") return;
    const r = raw as Record<string, unknown>;
    details[id] = {
      feeling: typeof r.feeling === "string" ? r.feeling : null,
      note: typeof r.note === "string" ? r.note : null,
      keptAt: typeof r.keptAt === "string" ? r.keptAt : new Date().toISOString(),
    };
  };
  for (const [k, v] of Object.entries(data)) {
    if (k.startsWith(LEGACY_DETAIL_PREFIX)) addDetail(k.slice(LEGACY_DETAIL_PREFIX.length), v);
  }
  for (const [id, v] of Object.entries((data.keptWonderDetails ?? {}) as Record<string, unknown>)) addDetail(id, v);
  // An entry never outlives its id being kept.
  for (const id of Object.keys(details)) if (!saved.includes(id)) delete details[id];

  return {
    savedWonderIds: saved,
    engagedWonderIds: engaged,
    countriesDiscovered: arr(data.countriesDiscovered),
    categoryCounts: counts(data.categoryCounts),
    emotionCounts: counts(data.emotionCounts),
    totalWondersViewed: typeof data.totalWondersViewed === "number" ? data.totalWondersViewed : 0,
    keptWonderDetails: details,
  };
}

export async function getUserState({ fresh = false } = {}): Promise<WonderUserState> {
  const s = statsDoc();
  if (!s) return EMPTY_USER_STATE;
  if (!fresh && cached?.uid === s.uid) return cached.state;
  try {
    const snap = await getDoc(s.ref);
    const state = snap.exists() ? parseState(snap.data()) : EMPTY_USER_STATE;
    publish(s.uid, state);
    return state;
  } catch (e) {
    console.warn("[user-state] read failed", e);
    return cached?.uid === s.uid ? cached.state : EMPTY_USER_STATE;
  }
}

export function isKept(state: WonderUserState, wonderId: string): boolean {
  return state.savedWonderIds.includes(wonderId);
}

/// Ensures the wonder is kept and records the reader's feeling and note.
/// Never removes, so reopening the sheet to edit a keep can't flip it out.
/// Only the first keep moves the Atlas stats and the global count; an edit
/// is a revision, not a new keep.
export async function keepWonder(wonder: Wonder, feeling: string | null, note: string | null) {
  const s = statsDoc();
  if (!s) return;
  const state = await getUserState();
  const wasKept = isKept(state, wonder.id);
  const saved = wasKept ? state.savedWonderIds : [...state.savedWonderIds, wonder.id];
  const trimmed = note?.trim() ? note.trim() : null;
  const details: KeptWonderDetails = {
    feeling,
    note: trimmed,
    // Preserve the original keep time across edits.
    keptAt: state.keptWonderDetails[wonder.id]?.keptAt ?? new Date().toISOString(),
  };

  let next: WonderUserState = {
    ...state,
    savedWonderIds: saved,
    keptWonderDetails: { ...state.keptWonderDetails, [wonder.id]: details },
  };
  const write: Record<string, unknown> = {
    savedWonderIds: saved,
    // A nested object under merge deep-merges, touching only this entry.
    keptWonderDetails: { [wonder.id]: details },
  };

  if (!wasKept) track("wonder_kept", { wonder_id: wonder.id, ...(feeling && { feeling }), has_note: String(!!trimmed) });

  // Atlas stats count each wonder once, even if it's unkept and kept again.
  if (!wasKept && !state.engagedWonderIds.includes(wonder.id)) {
    const countries = new Set(state.countriesDiscovered);
    if (wonder.place.country) countries.add(wonder.place.country);
    next = {
      ...next,
      engagedWonderIds: [...state.engagedWonderIds, wonder.id],
      totalWondersViewed: state.totalWondersViewed + 1,
      countriesDiscovered: [...countries],
      categoryCounts: { ...state.categoryCounts, [wonder.category]: (state.categoryCounts[wonder.category] ?? 0) + 1 },
      emotionCounts: { ...state.emotionCounts, [wonder.emotion]: (state.emotionCounts[wonder.emotion] ?? 0) + 1 },
    };
    Object.assign(write, {
      engagedWonderIds: next.engagedWonderIds,
      totalWondersViewed: next.totalWondersViewed,
      countriesDiscovered: next.countriesDiscovered,
      categoryCounts: next.categoryCounts,
      emotionCounts: next.emotionCounts,
    });
  }

  await setDoc(s.ref, write, { merge: true });
  await clearLegacyDetail(s.ref, wonder.id);
  publish(s.uid, next);

  if (!wasKept) await bumpKeepCount(wonder.id, 1);
}

/// Removes a keep entirely ("Remove from kept" in the edit sheet).
export async function unkeepWonder(wonderId: string) {
  const s = statsDoc();
  if (!s) return;
  const state = await getUserState();
  if (!isKept(state, wonderId)) return;
  const saved = state.savedWonderIds.filter((id) => id !== wonderId);
  const details = { ...state.keptWonderDetails };
  delete details[wonderId];

  await setDoc(s.ref, { savedWonderIds: saved, keptWonderDetails: { [wonderId]: deleteField() } }, { merge: true });
  await clearLegacyDetail(s.ref, wonderId);
  publish(s.uid, { ...state, savedWonderIds: saved, keptWonderDetails: details });
  await bumpKeepCount(wonderId, -1);
}

/// Removes the literal "keptWonderDetails.<id>" field the app may have left,
/// so an edit or removal here isn't undone by a stale copy on next read.
async function clearLegacyDetail(ref: ReturnType<typeof doc>, wonderId: string) {
  try {
    await updateDoc(ref, new FieldPath(`${LEGACY_DETAIL_PREFIX}${wonderId}`), deleteField());
  } catch {
    // No such field: nothing to clear.
  }
}

/// The global "N people have kept this" counter on the daily wonder. For a
/// collection wonder there's no daily doc and the update simply fails, as
/// it does in the app.
async function bumpKeepCount(wonderId: string, by: 1 | -1) {
  try {
    await updateDoc(doc(db(), "daily_wonders", wonderId), { likeCount: increment(by) });
  } catch {
    // Collection wonder, or offline: the count is a nicety, not a record.
  }
}

export async function getKeepCount(wonderId: string): Promise<number> {
  try {
    const snap = await getDoc(doc(db(), "daily_wonders", wonderId));
    const n = snap.data()?.likeCount;
    return typeof n === "number" ? n : 0;
  } catch {
    return 0;
  }
}

/// Deletes the stats document entirely; part of account deletion.
export async function deleteUserState() {
  const s = statsDoc();
  if (!s) return;
  await deleteDoc(s.ref);
  cached = null;
}
