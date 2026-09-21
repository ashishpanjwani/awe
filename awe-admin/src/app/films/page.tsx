"use client";

import Link from "next/link";
import { useFilms } from "@/lib/hooks";
import { Page } from "@/components/Shell";
import { Button, Thumb } from "@/components/ui";
import { FILM_STATUS_LABEL, filmProgress, timecode, type Film } from "@/lib/film-types";

export default function FilmsPage() {
  const { films, error } = useFilms();

  return (
    <Page>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="mb-1 font-serif text-[32px] leading-[1.15] text-ink">Films</h1>
          <p className="text-[15px] text-muted">
            Reels and Shorts built from published wonders — script, shots, prompts and audio cues.
          </p>
        </div>
        <Link href="/films/new">
          <Button className="h-11 px-5">New film</Button>
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-badline bg-badbg px-4 py-3 text-[13.5px] text-badink">
          {error}
        </div>
      )}

      {!films ? (
        <p className="text-muted">Loading…</p>
      ) : films.length === 0 ? (
        <div className="card px-6 py-10 text-center">
          <p className="mb-4 text-[15px] text-muted">
            No films yet. Pick a wonder and the script, shot list and prompts get written for you.
          </p>
          <Link href="/films/new">
            <Button className="h-11 px-5">Make the first one</Button>
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {films.map((f) => <FilmRow key={f.id} film={f} />)}
        </div>
      )}
    </Page>
  );
}

function FilmRow({ film }: { film: Film }) {
  const p = filmProgress(film);
  const failed = film.status === "failed";
  const working = film.status === "generating";

  return (
    <Link
      href={`/films/${film.id}`}
      className="flex items-center gap-4 rounded-[13px] border bg-white px-4.5 py-3.5 transition hover:shadow-sm"
      style={{ borderColor: failed ? "#F0D5D5" : "#E0D6C4", borderLeft: `3px solid ${failed ? "#A34C4C" : "#E0D6C4"}` }}
    >
      <Thumb size={56} />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2.5">
          <span className="rounded-xl bg-pill px-2.5 py-[3px] font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-pillink">
            {FILM_STATUS_LABEL[film.status] ?? film.status}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            {timecode(film.targetSeconds)} · {p.total || film.shotCount || "—"} shots
          </span>
        </div>
        <div className="truncate font-serif text-lg leading-tight text-ink">
          {film.hook || film.source?.title || "Untitled film"}
        </div>
        <div className="truncate font-mono text-[11px] text-muted">
          From {film.source?.title}
          {film.source?.dateKey ? ` · ${film.source.dateKey}` : ""}
        </div>
      </div>

      {failed ? (
        <span className="max-w-[280px] truncate text-[12.5px] text-bad">{film.error}</span>
      ) : working ? (
        <span className="animate-pulse font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
          Writing…
        </span>
      ) : (
        <div className="hidden flex-none gap-5 sm:flex">
          <Progress label="Stills" done={p.stills} total={p.total} />
          <Progress label="Clips" done={p.clips} total={p.total} />
        </div>
      )}
    </Link>
  );
}

function Progress({ label, done, total }: { label: string; done: number; total: number }) {
  const complete = total > 0 && done === total;
  return (
    <div className="w-16 text-right">
      <div className={`font-serif text-xl leading-none ${complete ? "text-ok" : "text-ink"}`}>
        {done}<span className="text-muted">/{total || "—"}</span>
      </div>
      <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{label}</div>
    </div>
  );
}
