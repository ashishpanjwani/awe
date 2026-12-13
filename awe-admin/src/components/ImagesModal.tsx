"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Modal } from "@/components/PublishModal";
import { Button } from "@/components/ui";
import type { Draft } from "@/lib/types";

/// The wrong-photograph problem, solved by showing alternatives. Generation
/// used to take the first search result unseen; here the query is editable,
/// ten candidates are offered, and anything on the web is accepted as a last
/// resort.
export function ImagesModal({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const [query, setQuery] = useState(draft.imageSearchQuery || "");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [customUrl, setCustomUrl] = useState("");
  const [customAttr, setCustomAttr] = useState("");

  const candidates = draft.imageCandidates || [];

  const run = async (label: string, fn: () => Promise<unknown>, close?: boolean) => {
    setBusy(label); setErr(null);
    try { await fn(); if (close) onClose(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };

  return (
    <Modal onClose={onClose}>
      <div className="mb-5 flex items-start gap-4">
        <div className="flex-1">
          <h2 className="mb-1 font-serif text-2xl text-ink">Choose a photograph</h2>
          <p className="text-[13.5px] text-muted">
            {candidates.length
              ? `${candidates.length} results for this query. A draft cannot publish without one.`
              : "No candidates yet — run the search."}
          </p>
        </div>
        <button onClick={onClose} className="text-[17px] text-muted hover:text-ink">
          <i className="fa-solid fa-xmark" />
        </button>
      </div>

      <div className="mb-5 flex gap-2.5">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. moss temple garden kyoto"
          className="field h-11 flex-1"
        />
        <Button
          onClick={() => run("search", () => api.searchImages(draft.id, query.trim()))}
          disabled={busy !== null || !query.trim()}
          className="h-11"
        >
          {busy === "search" ? "Searching…" : "Search again"}
        </Button>
      </div>

      {candidates.length > 0 && (
        <div className="mb-5 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {candidates.map((c) => {
            const active = c.url === draft.imageUrl;
            return (
              <button
                key={c.url}
                title={c.description || `Photograph by ${c.photographer}`}
                onClick={() => run("pick", () => api.setImage(draft.id, {
                  url: c.url, attribution: c.attribution,
                  downloadLocation: c.downloadLocation, source: "unsplash",
                }))}
                className="relative aspect-[390/540] overflow-hidden rounded-[10px] transition"
                style={{
                  outline: active ? "3px solid #1D4257" : "1px solid #E0D6C4",
                  outlineOffset: active ? 2 : 0,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.thumbUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                {active && (
                  <span className="absolute right-1.5 top-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-slate">
                    <i className="fa-solid fa-check text-[9px] text-white" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {err && <p className="mb-4 text-[13.5px] text-bad">{err}</p>}

      <div className="border-t border-rule pt-4">
        <div className="eyebrow-sm mb-3">Or supply your own</div>
        <div className="flex flex-wrap gap-2.5">
          <input
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="https://…"
            className="field h-[42px] min-w-0 flex-[2]"
          />
          <input
            value={customAttr}
            onChange={(e) => setCustomAttr(e.target.value)}
            placeholder="Attribution"
            className="field h-[42px] min-w-0 flex-1"
          />
          <Button
            variant="secondary"
            disabled={busy !== null || !customUrl.startsWith("https://") || !customAttr.trim()}
            onClick={() => run("custom", () => api.setImage(draft.id, {
              url: customUrl.trim(), attribution: customAttr.trim(), source: "custom",
            }), true)}
            className="h-[42px]"
          >
            {busy === "custom" ? "Saving…" : "Use this"}
          </Button>
        </div>
        <p className="mt-2 text-[12.5px] text-muted">
          Attribution is shown to readers, so it is required for anything not from Unsplash.
        </p>
      </div>
    </Modal>
  );
}
