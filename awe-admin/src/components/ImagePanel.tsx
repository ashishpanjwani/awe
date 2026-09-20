"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card } from "@/components/ui";
import type { Draft } from "@/lib/types";

/// The wrong-image problem lives here. Generation used to take the first
/// Unsplash result sight unseen; this shows what was chosen, offers the other
/// candidates, lets the query be rewritten, and takes a pasted URL when
/// Unsplash simply has nothing right.
export function ImagePanel({ draft }: { draft: Draft }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState(draft.imageSearchQuery || "");
  const [customUrl, setCustomUrl] = useState("");
  const [customAttr, setCustomAttr] = useState("");
  const [error, setError] = useState<string | null>(null);

  const candidates = draft.imageCandidates || [];

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label); setError(null);
    try { await fn(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };

  return (
    <Card className="space-y-4">
      <h2 className="font-serif text-xl text-awe-slate">Image</h2>

      {draft.imageUrl ? (
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={draft.imageUrl}
            alt=""
            className="aspect-video w-full rounded object-cover"
          />
          <p className="mt-1 flex items-center gap-2 text-xs text-stone-500">
            <span className="font-mono">{draft.imageSource || "unsplash"}</span>
            <span>{draft.imageAttribution}</span>
          </p>
        </div>
      ) : (
        <p className="rounded bg-amber-50 p-3 text-sm text-amber-800">
          No image yet. This draft cannot be published until one is chosen.
        </p>
      )}

      <div>
        <label className="mb-1 block font-mono text-xs uppercase tracking-wide text-stone-500">
          Search query
        </label>
        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 rounded border border-stone-300 px-2 py-1.5 text-sm focus:border-awe-teal focus:outline-none"
            placeholder="e.g. Lalibela rock hewn church Ethiopia"
          />
          <Button
            variant="secondary"
            disabled={busy !== null || !query.trim()}
            onClick={() => run("search", () => api.searchImages(draft.id, query.trim()))}
          >
            {busy === "search" ? "Searching…" : "Search"}
          </Button>
        </div>
      </div>

      {candidates.length > 0 && (
        <div>
          <p className="mb-2 font-mono text-xs uppercase tracking-wide text-stone-500">
            {candidates.length} candidates — click to use
          </p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {candidates.map((c) => {
              const active = c.url === draft.imageUrl;
              return (
                <button
                  key={c.url}
                  title={c.description || c.photographer}
                  onClick={() => run("pick", () => api.setImage(draft.id, {
                    url: c.url, attribution: c.attribution,
                    downloadLocation: c.downloadLocation, source: "unsplash",
                  }))}
                  className={`overflow-hidden rounded border-2 transition ${
                    active ? "border-awe-teal" : "border-transparent hover:border-stone-300"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.thumbUrl} alt="" className="aspect-video w-full object-cover" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer font-mono text-xs uppercase tracking-wide text-stone-500">
          Use a custom image URL
        </summary>
        <div className="mt-2 space-y-2">
          <input
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="https://…"
            className="w-full rounded border border-stone-300 px-2 py-1.5 text-sm focus:border-awe-teal focus:outline-none"
          />
          <input
            value={customAttr}
            onChange={(e) => setCustomAttr(e.target.value)}
            placeholder="Attribution — required, shown to readers"
            className="w-full rounded border border-stone-300 px-2 py-1.5 text-sm focus:border-awe-teal focus:outline-none"
          />
          <Button
            variant="secondary"
            disabled={busy !== null || !customUrl.startsWith("https://") || !customAttr.trim()}
            onClick={() => run("custom", async () => {
              await api.setImage(draft.id, {
                url: customUrl.trim(), attribution: customAttr.trim(), source: "custom",
              });
              setCustomUrl(""); setCustomAttr("");
            })}
          >
            {busy === "custom" ? "Saving…" : "Use this image"}
          </Button>
        </div>
      </details>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </Card>
  );
}
