"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { usePublishedWonders, useDraftsByStatus } from "@/lib/hooks";
import { Page } from "@/components/Shell";
import { Button, Thumb } from "@/components/ui";
import { WORDS_PER_MINUTE } from "@/lib/film-types";

const DURATIONS = [
  { seconds: 60, label: "60s", note: "tightest, highest completion" },
  { seconds: 90, label: "90s", note: "the default" },
  { seconds: 120, label: "2 min", note: "room to breathe" },
  { seconds: 150, label: "2.5 min", note: "the far end of the format" },
];

export default function NewFilmPage() {
  const router = useRouter();
  const published = usePublishedWonders();
  const { drafts: approved } = useDraftsByStatus("approved");
  const [seconds, setSeconds] = useState(90);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sources = useMemo(() => {
    const fromPublished = (published || []).map((w) => ({
      collection: "daily_wonders", id: w.id, title: w.title,
      subtitle: w.subtitle, imageUrl: w.imageUrl, tag: w.id,
    }));
    const fromDrafts = (approved || []).map((d) => ({
      collection: "wonder_drafts", id: d.id, title: d.title || "Untitled",
      subtitle: d.subtitle, imageUrl: d.imageUrl, tag: "approved draft",
    }));
    const all = [...fromPublished, ...fromDrafts];
    const q = query.trim().toLowerCase();
    return q ? all.filter((s) => `${s.title} ${s.subtitle ?? ""}`.toLowerCase().includes(q)) : all;
  }, [published, approved, query]);

  const start = async (collection: string, wonderId: string) => {
    setBusy(wonderId); setError(null);
    try {
      const res = await api.generateFilm(collection, wonderId, seconds);
      router.push(`/films/${res.filmId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  };

  const words = Math.round((seconds / 60) * WORDS_PER_MINUTE);
  const shots = Math.max(3, Math.min(20, Math.round(seconds / 10)));

  return (
    <Page>
      <Link href="/films" className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted hover:text-teal">
        ‹ Films
      </Link>
      <h1 className="mb-1 mt-2 font-serif text-[32px] leading-[1.15] text-ink">New film</h1>
      <p className="mb-6 text-[15px] text-muted">
        Pick a wonder. The script, shot list, image and motion prompts, audio cues and post caption
        get written in one pass.
      </p>

      <div className="card mb-6 p-5">
        <div className="eyebrow-sm mb-3">Runtime</div>
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((d) => (
            <button
              key={d.seconds}
              onClick={() => setSeconds(d.seconds)}
              className={`rounded-[19px] px-4 py-2 text-left font-sans text-[13px] font-semibold transition ${
                seconds === d.seconds
                  ? "border border-slate bg-slate text-white"
                  : "border border-line bg-white text-body hover:border-teal"
              }`}
            >
              {d.label}
              <span className={`ml-2 font-normal ${seconds === d.seconds ? "text-white/60" : "text-muted"}`}>
                {d.note}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[13px] text-muted">
          {seconds}s means about <b className="text-ink">{words} words</b> of narration across{" "}
          <b className="text-ink">{shots} shots</b> — roughly ten seconds each, which is what Runway
          and Kling actually produce.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-badline bg-badbg px-4 py-3 text-[13.5px] text-badink">
          {error}
        </div>
      )}

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search wonders by title…"
        className="field mb-4"
      />

      {!published ? (
        <p className="text-muted">Loading wonders…</p>
      ) : sources.length === 0 ? (
        <div className="card px-5 py-8 text-center text-[14.5px] text-muted">
          Nothing matches “{query}”.
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          {sources.map((s) => (
            <div
              key={`${s.collection}/${s.id}`}
              className="flex items-center gap-4 border-b border-rule3 px-4 py-3 last:border-0 hover:bg-cream"
            >
              <Thumb url={s.imageUrl} size={44} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-serif text-base leading-tight text-ink">{s.title}</div>
                <div className="truncate text-[13px] text-muted">{s.subtitle}</div>
              </div>
              <span className="hidden flex-none font-mono text-[10px] uppercase tracking-[0.12em] text-muted sm:block">
                {s.tag}
              </span>
              <Button
                onClick={() => start(s.collection, s.id)}
                disabled={busy !== null}
                className="h-9 flex-none"
              >
                {busy === s.id ? "Writing…" : "Make film"}
              </Button>
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}
