"use client";

import {
  collection, doc, documentId, getCountFromServer, getDoc, getDocs, limit, orderBy, query,
  startAfter, startAt, where, type DocumentSnapshot, type QueryConstraint,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "./firebase";
import { localDayKey } from "./days";
import { parseCollection, parseReadyWonder, parseWonder } from "./parse";
import type { Wonder, WonderCollection } from "./types";

/// Client reads for the reader app, one for one with awe-app's
/// WonderService and CollectionService. Every query that could reach a
/// future date is capped at the reader's local today.

const daily = () => collection(db(), "daily_wonders");

let todayMemo: { key: string; wonder: Wonder } | null = null;

export async function getTodayWonder({ refresh = false } = {}): Promise<Wonder> {
  const key = localDayKey();
  if (!refresh && todayMemo?.key === key) return todayMemo.wonder;

  try {
    const snap = await getDoc(doc(daily(), key));
    const w = parseReadyWonder(key, snap.data());
    if (w) {
      todayMemo = { key, wonder: w };
      return w;
    }
    // Missing: the reviewed runway ran out and the cron hasn't covered
    // today. The on-demand function runs the same generate → dedupe →
    // fact-check loop and stores the result. It needs a signed-in caller.
    if (auth().currentUser) {
      const generated = await generateOnDemand(key);
      if (generated) {
        todayMemo = { key, wonder: generated };
        return generated;
      }
    }
  } catch (e) {
    console.warn("[wonders] today read failed", e);
  }
  // Never an empty screen: fall back to the most recent wonder up to today.
  return getLatestWonder();
}

async function generateOnDemand(key: string): Promise<Wonder | null> {
  try {
    const fn = httpsCallable(functions(), "generateDailyWonderOnDemand", { timeout: 300_000 });
    await fn({ dateKey: key });
    const snap = await getDoc(doc(daily(), key));
    return parseReadyWonder(key, snap.data());
  } catch (e) {
    console.warn("[wonders] on-demand generation failed", e);
    return null;
  }
}

async function getLatestWonder(): Promise<Wonder> {
  // Bounded to today or earlier. Wonders are published a runway ahead, so
  // unbounded this would surface the furthest future one and spoil a
  // fortnight of content the first time a read of today fails.
  const snap = await getDocs(
    query(
      daily(),
      where("status", "==", "ready"),
      where(documentId(), "<=", localDayKey()),
      orderBy(documentId(), "desc"),
      limit(1)
    )
  );
  const first = snap.docs[0];
  const w = first ? parseReadyWonder(first.id, first.data()) : null;
  if (!w) throw new Error("No wonders available");
  todayMemo = { key: localDayKey(), wonder: w };
  return w;
}

export async function getDailyWonder(id: string): Promise<Wonder | null> {
  const snap = await getDoc(doc(daily(), id));
  return parseReadyWonder(id, snap.data());
}

export async function getCollectionWonder(id: string): Promise<Wonder | null> {
  const snap = await getDoc(doc(db(), "wonders", id));
  return snap.exists() ? parseWonder(id, snap.data()) : null;
}

/// Ready daily wonders for a set of ids, in no particular order. `in`
/// takes 30 values per query.
export async function getDailyWondersByIds(ids: string[]): Promise<Wonder[]> {
  const out: Wonder[] = [];
  for (const batch of chunk(ids, 30)) {
    try {
      const snap = await getDocs(query(daily(), where(documentId(), "in", batch)));
      for (const d of snap.docs) {
        const w = parseReadyWonder(d.id, d.data());
        if (w) out.push(w);
      }
    } catch (e) {
      console.warn("[wonders] batch read failed", e);
    }
  }
  return out;
}

const relatedCache = new Map<string, Wonder[]>();

export async function getRelatedWonders(wonder: Wonder): Promise<Wonder[]> {
  const cached = relatedCache.get(wonder.id);
  if (cached) return cached;

  let results: Wonder[] = [];
  if (wonder.relatedWonderIds.length) {
    // Precomputed at publish time from wonders dated on or before that day,
    // so tomorrow's story can't leak in. Keep the publisher's order.
    const found = await getDailyWondersByIds(wonder.relatedWonderIds);
    const byId = new Map(found.map((w) => [w.id, w]));
    results = wonder.relatedWonderIds.map((id) => byId.get(id)).filter((w): w is Wonder => !!w);
  } else {
    try {
      const snap = await getDocs(
        query(
          daily(),
          where("status", "==", "ready"),
          where("category", "==", wonder.category),
          where(documentId(), "<=", localDayKey()),
          orderBy(documentId(), "desc"),
          limit(6)
        )
      );
      results = snap.docs
        .filter((d) => d.id !== wonder.id)
        .map((d) => parseReadyWonder(d.id, d.data()))
        .filter((w): w is Wonder => !!w)
        .slice(0, 5);
    } catch (e) {
      console.warn("[wonders] related fallback failed", e);
    }
  }
  relatedCache.set(wonder.id, results);
  return results;
}

// ── Unearth ─────────────────────────────────────────────────────────────

/// How many of the most recent wonders a free reader can read in full: the
/// Wonder Trail on Unearth. Older ones are Premium, and open as teasers.
export const FREE_TRAIL = 12;

let freeTrail: { day: string; ids: Promise<Set<string>> } | null = null;

/// The ids of the newest FREE_TRAIL wonders, which a free reader reads in
/// full. Fetched once a day; empty when the fetch failed, and then tried
/// again next time rather than kept.
export function getFreeTrailIds(): Promise<Set<string>> {
  const day = localDayKey();
  if (freeTrail?.day !== day) {
    const ids = getWonderTrail(FREE_TRAIL).then((ws) => {
      if (!ws.length && freeTrail?.ids === ids) freeTrail = null;
      return new Set(ws.map((w) => w.id));
    });
    freeTrail = { day, ids };
  }
  return freeTrail.ids;
}

export async function getWonderTrail(count = FREE_TRAIL): Promise<Wonder[]> {
  try {
    const snap = await getDocs(
      query(
        daily(),
        where("status", "==", "ready"),
        orderBy(documentId(), "desc"),
        // Descending, so "start at" today's key means "today or earlier".
        startAt(localDayKey()),
        limit(count)
      )
    );
    return snap.docs.map((d) => parseWonder(d.id, d.data()));
  } catch (e) {
    console.warn("[wonders] trail failed", e);
    return [];
  }
}

/// Published wonders so far, to number the trail ("Day 89") without
/// downloading every wonder just to count them.
export async function getReadyWonderCount(): Promise<number> {
  try {
    const agg = await getCountFromServer(
      query(daily(), where("status", "==", "ready"), where(documentId(), "<=", localDayKey()))
    );
    return agg.data().count;
  } catch (e) {
    console.warn("[wonders] count failed", e);
    return 0;
  }
}

let collectionsMemo: WonderCollection[] | null = null;

export async function getCollections(): Promise<WonderCollection[]> {
  if (collectionsMemo) return collectionsMemo;
  try {
    const snap = await getDocs(collection(db(), "collections"));
    // Reversed, as the app shows them.
    collectionsMemo = snap.docs.map((d) => parseCollection(d.id, d.data())).reverse();
    return collectionsMemo;
  } catch (e) {
    console.warn("[wonders] collections failed", e);
    return [];
  }
}

export async function getCollection(id: string): Promise<WonderCollection | null> {
  const all = await getCollections();
  const hit = all.find((c) => c.id === id);
  if (hit) return hit;
  const snap = await getDoc(doc(db(), "collections", id));
  return snap.exists() ? parseCollection(id, snap.data()) : null;
}

/// A collection's wonders from wonders/ only, in the collection's own order.
export async function getWondersForCollection(c: WonderCollection): Promise<Wonder[]> {
  const byId = new Map<string, Wonder>();
  for (const batch of chunk(c.wonderIds, 30)) {
    try {
      const snap = await getDocs(query(collection(db(), "wonders"), where(documentId(), "in", batch)));
      for (const d of snap.docs) byId.set(d.id, parseWonder(d.id, d.data()));
    } catch (e) {
      console.warn("[wonders] collection wonders failed", e);
    }
  }
  return c.wonderIds.map((id) => byId.get(id)).filter((w): w is Wonder => !!w);
}

// ── The Archive ─────────────────────────────────────────────────────────

export interface ArchivePage {
  wonders: Wonder[];
  cursor: DocumentSnapshot | null;
  hasMore: boolean;
}

/// One raw page of the archive in the given order, capped at today. The
/// category filter is applied by the caller over what's been fetched, so
/// every query keeps the shape of an index that already exists.
export async function getArchivePage(
  descending: boolean,
  cursor: DocumentSnapshot | null,
  pageSize = 20
): Promise<ArchivePage> {
  const constraints: QueryConstraint[] = [
    where("status", "==", "ready"),
    where(documentId(), "<=", localDayKey()),
    orderBy(documentId(), descending ? "desc" : "asc"),
    limit(pageSize),
  ];
  if (cursor) constraints.push(startAfter(cursor));
  const snap = await getDocs(query(daily(), ...constraints));
  return {
    wonders: snap.docs.map((d) => parseWonder(d.id, d.data())),
    cursor: snap.docs.at(-1) ?? cursor,
    hasMore: snap.docs.length === pageSize,
  };
}

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
