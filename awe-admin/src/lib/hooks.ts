"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection, doc, onSnapshot, orderBy, query, where, limit,
  type QueryConstraint,
} from "firebase/firestore";
import { db } from "./firebase";
import { api } from "./api";
import type { Batch, Draft, DraftStatus, Runway } from "./types";

/// Reads go straight to Firestore over a live listener rather than polling a
/// callable: during a batch the drafts stream in one at a time, and the
/// reviewer can start on the first while the last is still generating.
export function useDrafts(constraints: QueryConstraint[], deps: unknown[] = []) {
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const memoConstraints = useMemo(() => constraints, deps);

  useEffect(() => {
    const q = query(collection(db(), "wonder_drafts"), ...memoConstraints);
    return onSnapshot(
      q,
      (snap) => {
        setDrafts(snap.docs.map((d) => ({ ...(d.data() as Draft), id: d.id })));
        setError(null);
      },
      (e) => setError(e.message)
    );
  }, [memoConstraints]);

  return { drafts, error };
}

export function useDraft(draftId: string | null) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!draftId) return;
    setLoading(true);
    return onSnapshot(
      doc(db(), "wonder_drafts", draftId),
      (snap) => {
        setDraft(snap.exists() ? ({ ...(snap.data() as Draft), id: snap.id }) : null);
        setLoading(false);
      },
      (e) => { setError(e.message); setLoading(false); }
    );
  }, [draftId]);

  return { draft, error, loading };
}

export function useBatch(batchId: string | null) {
  const [batch, setBatch] = useState<Batch | null>(null);
  useEffect(() => {
    if (!batchId) return;
    return onSnapshot(doc(db(), "wonder_batches", batchId), (snap) => {
      setBatch(snap.exists() ? ({ ...(snap.data() as Batch), id: snap.id }) : null);
    });
  }, [batchId]);
  return batch;
}

export function useBatches(max = 10) {
  const [batches, setBatches] = useState<Batch[] | null>(null);
  useEffect(() => {
    const q = query(collection(db(), "wonder_batches"), orderBy("startedAt", "desc"), limit(max));
    return onSnapshot(q, (snap) => {
      setBatches(snap.docs.map((d) => ({ ...(d.data() as Batch), id: d.id })));
    }, () => setBatches([]));
  }, [max]);
  return batches;
}

export function useDraftsByStatus(status: DraftStatus) {
  return useDrafts([where("status", "==", status), orderBy("order", "asc")], [status]);
}

/// The runway comes from a callable rather than a listener because it is an
/// aggregate over daily_wonders, which the admin has no reason to read
/// wholesale. `tick` lets a caller refresh it after publishing.
export function useRunway(tick = 0) {
  const [runway, setRunway] = useState<Runway | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.runway()
      .then((r) => { if (!cancelled) { setRunway(r); setError(null); } })
      .catch((e) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [tick]);

  return { runway, error };
}

// ── Films ─────────────────────────────────────────────────────────────────

export function useFilms(max = 50) {
  const [films, setFilms] = useState<import("./film-types").Film[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db(), "wonder_films"), orderBy("createdAt", "desc"), limit(max));
    return onSnapshot(
      q,
      (snap) => {
        setFilms(snap.docs.map((d) => ({ ...(d.data() as import("./film-types").Film), id: d.id })));
        setError(null);
      },
      (e) => { setError(e.message); setFilms([]); }
    );
  }, [max]);

  return { films, error };
}

export function useFilm(filmId: string | null) {
  const [film, setFilm] = useState<import("./film-types").Film | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!filmId) return;
    setLoading(true);
    return onSnapshot(
      doc(db(), "wonder_films", filmId),
      (snap) => {
        setFilm(snap.exists() ? ({ ...(snap.data() as import("./film-types").Film), id: snap.id }) : null);
        setLoading(false);
      },
      (e) => { setError(e.message); setLoading(false); }
    );
  }, [filmId]);

  return { film, error, loading };
}

/// Published wonders, newest first, for choosing a film's source. daily_wonders
/// is world-readable under the live rules, so this needs no callable.
export function usePublishedWonders(max = 60) {
  const [wonders, setWonders] = useState<
    { id: string; title: string; subtitle?: string; imageUrl?: string; place?: { country?: string } }[] | null
  >(null);

  useEffect(() => {
    const q = query(
      collection(db(), "daily_wonders"),
      where("status", "==", "ready"),
      orderBy("__name__", "desc"),
      limit(max)
    );
    return onSnapshot(
      q,
      (snap) => setWonders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as { title: string }) }))),
      () => setWonders([])
    );
  }, [max]);

  return wonders;
}
