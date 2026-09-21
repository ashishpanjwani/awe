"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useFilm } from "@/lib/hooks";
import { Page } from "@/components/Shell";
import { Button, CopyButton, Spinner } from "@/components/ui";
import { EditableText } from "@/components/EditableText";
import { ShotCard } from "@/components/ShotCard";
import { Modal } from "@/components/PublishModal";
import {
  FILM_STATUS_LABEL, WORDS_PER_MINUTE, filmProgress, timecode, type Film, type FilmStatus,
} from "@/lib/film-types";
import {
  allImagePrompts, allMotionPrompts, captionsSrt, narrationSrt, scriptTxt, shotsCsv,
  download, filmSlug,
} from "@/lib/film-exports";

export default function FilmPage({ params }: { params: Promise<{ filmId: string }> }) {
  const { filmId } = use(params);
  const { film, loading, error } = useFilm(filmId);

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center"><Spinner className="text-lg text-muted" /></div>;
  }
  if (error) {
    return <Page><div className="rounded-xl border border-badline bg-badbg px-4 py-3 text-badink">{error}</div></Page>;
  }
  if (!film) return <Page><p className="text-muted">That film no longer exists.</p></Page>;

  if (film.status === "generating") return <Writing film={film} />;
  if (film.status === "failed") return <Failed film={film} />;

  return <Workspace film={film} />;
}

function Writing({ film }: { film: Film }) {
  return (
    <Page>
      <Back />
      <div className="card mt-6 flex items-center gap-4 px-6 py-8">
        <Spinner className="text-lg text-slate" />
        <div>
          <div className="font-serif text-xl text-ink">Writing the film</div>
          <div className="mt-1 text-[14px] text-muted">
            Script first, then the shot breakdown with prompts. A minute or two. This page updates
            itself.
          </div>
        </div>
      </div>
    </Page>
  );
}

function Failed({ film }: { film: Film }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Page>
      <Back />
      <div className="card mt-6 border-l-[3px] border-l-bad px-6 py-6">
        <div className="mb-2 font-serif text-xl text-ink">This one didn’t come back</div>
        <p className="mb-4 text-[14px] text-muted">{film.error}</p>
        <div className="flex gap-2">
          <Button
            onClick={async () => {
              setBusy(true);
              try {
                const res = await api.generateFilm(film.source.collection, film.source.id, film.targetSeconds);
                await api.deleteFilm(film.id);
                router.push(`/films/${res.filmId}`);
              } finally { setBusy(false); }
            }}
            disabled={busy}
            className="h-10"
          >
            {busy ? "Trying again…" : "Try again"}
          </Button>
          <Button
            variant="secondary"
            onClick={async () => { await api.deleteFilm(film.id); router.push("/films"); }}
            className="h-10"
          >
            Delete
          </Button>
        </div>
      </div>
    </Page>
  );
}

function Workspace({ film }: { film: Film }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [scriptPrompt, setScriptPrompt] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const p = filmProgress(film);
  const words = film.script?.wordCount ?? 0;
  const target = film.generationLog?.wordTarget ?? Math.round((film.targetSeconds / 60) * WORDS_PER_MINUTE);
  const drift = target ? Math.round(((words - target) / target) * 100) : 0;
  const runsLong = drift > 10;
  const slug = filmSlug(film);

  const act = async (label: string, fn: () => Promise<unknown>, done?: string) => {
    setBusy(label); setNote(null);
    try { await fn(); if (done) setNote(done); }
    catch (e) { setNote(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };

  const saveField = (key: string) => (value: string) => api.updateFilm(film.id, { [key]: value });

  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Back />
        <span className="rounded-xl bg-pill px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-pillink">
          {FILM_STATUS_LABEL[film.status]}
        </span>
        <span className="font-mono text-[11px] text-muted">
          {timecode(film.targetSeconds)} · {p.total} shots · stills {p.stills}/{p.total} · clips {p.clips}/{p.total}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          <StatusPicker film={film} onPick={(s) => act("status", () => api.setFilmStatus(film.id, s))} busy={busy === "status"} />
          <Button variant="secondary" onClick={() => setConfirmDelete(true)} className="h-9">Delete</Button>
        </div>
      </div>

      {note && <div className="mb-4 rounded-xl bg-cream px-4 py-3 text-[13.5px] text-body">{note}</div>}

      {film.shotsStale && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#E4CDA6] bg-[#FBF4E6] px-4 py-3">
          <i className="fa-solid fa-triangle-exclamation text-gold" />
          <span className="flex-1 text-[13.5px] text-body">
            The script changed, so these shots no longer match it. Re-splitting keeps whatever
            stills and clips you have already made.
          </span>
          <Button
            onClick={() => act("reshot", () => api.regenerateAllShots(film.id), "Shots re-derived from the new script.")}
            disabled={busy !== null}
            className="h-9"
          >
            {busy === "reshot" ? "Re-splitting…" : "Re-split shots"}
          </Button>
        </div>
      )}

      {/* The hook sits alone because the first three seconds decide whether
          anyone sees the fourth. */}
      <section className="mb-6">
        <div className="eyebrow-sm mb-2">The hook · first 3 seconds</div>
        <EditableText
          value={film.hook || ""}
          onSave={saveField("hook")}
          textarea
          rows={2}
          inputClass="font-serif text-[24px] leading-snug"
        >
          <p className="font-serif text-[28px] leading-snug text-slate">
            {film.hook || <span className="italic text-muted">No hook.</span>}
          </p>
        </EditableText>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          <section className="card p-5">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h2 className="font-serif text-xl text-ink">Narration</h2>
              <span className={`font-mono text-[11px] ${runsLong ? "text-bad" : "text-muted"}`}>
                {words} words / {target} target
                {runsLong && ` — ${drift}% long, it will be rushed`}
              </span>
              <span className="font-mono text-[11px] text-muted">
                ≈ {film.script?.estimatedSeconds ?? 0}s
              </span>
              <div className="ml-auto flex gap-2">
                <CopyButton text={film.script?.vo || ""} label="Copy" />
                <Button variant="secondary" onClick={() => setScriptPrompt(true)} className="h-7 text-xs">
                  Rewrite
                </Button>
              </div>
            </div>
            <EditableText
              value={film.script?.vo || ""}
              onSave={(v) => api.updateFilm(film.id, { scriptVo: v })}
              textarea
              rows={14}
              inputClass="text-[15px] leading-relaxed"
            >
              <p className="whitespace-pre-wrap font-sans text-[16px] leading-[1.7] text-body">
                {film.script?.vo}
              </p>
            </EditableText>
          </section>

          <section>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h2 className="font-serif text-xl text-ink">Shots</h2>
              <span className="font-mono text-[11px] text-muted">{p.total} shots</span>
              <div className="ml-auto flex gap-2">
                <CopyButton text={allImagePrompts(film)} label="All image prompts" />
                <CopyButton text={allMotionPrompts(film)} label="All motion prompts" />
              </div>
            </div>
            <div className="flex flex-col gap-3">
              {(film.shots || []).map((shot, i) => (
                <ShotCard key={shot.n} film={film} shot={shot} index={i} />
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <div className="eyebrow-sm mb-2">Style bible</div>
            <p className="mb-2 text-[12.5px] leading-relaxed text-muted">
              Appended to every image prompt, so the shots look like one film. Editing it here
              re-styles all {p.total} at once.
            </p>
            <EditableText
              value={film.styleBible || ""}
              onSave={saveField("styleBible")}
              textarea
              rows={3}
              inputClass="font-mono text-[12.5px] leading-relaxed"
            >
              <p className="font-mono text-[12.5px] leading-[1.6] text-body">{film.styleBible}</p>
            </EditableText>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-serif text-lg text-ink">Audio</h2>
            <AudioRow label="Ambient bed" value={film.audio?.ambientBed} onSave={saveField("ambientBed")} />
            <AudioRow label="Music" value={film.audio?.musicMood} onSave={saveField("musicMood")} />
            <AudioRow label="Voice direction" value={film.audio?.voiceDirection} onSave={saveField("voiceDirection")} />
          </section>

          <section className="card p-5">
            <div className="mb-2 flex items-center gap-2">
              <h2 className="font-serif text-lg text-ink">Post caption</h2>
              <CopyButton text={film.postCaption || ""} className="ml-auto" />
            </div>
            <EditableText
              value={film.postCaption || ""}
              onSave={saveField("postCaption")}
              textarea
              rows={6}
              inputClass="text-[13.5px] leading-relaxed"
            >
              <p className="whitespace-pre-wrap text-[13.5px] leading-[1.6] text-body">
                {film.postCaption}
              </p>
            </EditableText>
            <div className="mt-4 border-t border-rule pt-3">
              <div className="eyebrow-sm mb-1.5">End card</div>
              <EditableText value={film.endCard || ""} onSave={saveField("endCard")} inputClass="text-[14px]">
                <p className="text-[14px] text-body">{film.endCard}</p>
              </EditableText>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-1 font-serif text-lg text-ink">Export</h2>
            <p className="mb-3 text-[12.5px] leading-relaxed text-muted">
              Shaped for the tool that reads them.
            </p>
            <div className="flex flex-col gap-2">
              <Export label="script.txt" note="paste into ElevenLabs"
                onClick={() => download(`${slug}-script.txt`, scriptTxt(film))} />
              <Export label="captions.srt" note="on-screen text, into CapCut"
                onClick={() => download(`${slug}-captions.srt`, captionsSrt(film), "application/x-subrip")} />
              <Export label="narration.srt" note="subtitles, if auto-captions mishear"
                onClick={() => download(`${slug}-narration.srt`, narrationSrt(film), "application/x-subrip")} />
              <Export label="shots.csv" note="the whole shot list"
                onClick={() => download(`${slug}-shots.csv`, shotsCsv(film), "text/csv")} />
            </div>
          </section>
        </div>
      </div>

      {scriptPrompt && (
        <RewriteScriptModal
          film={film}
          onClose={() => setScriptPrompt(false)}
          onDone={() => { setScriptPrompt(false); setNote("Script rewritten. Re-split the shots when you are happy with it."); }}
        />
      )}

      {confirmDelete && (
        <Modal onClose={() => setConfirmDelete(false)} width="max-w-[440px]">
          <h2 className="mb-2 font-serif text-[22px] text-ink">Delete this film?</h2>
          <p className="mb-5 text-[14px] leading-relaxed text-muted">
            The script, shots and prompts go with it. Anything you have already generated in
            Midjourney or Runway is unaffected — those files live on your machine.
          </p>
          <div className="flex gap-2.5">
            <Button variant="secondary" onClick={() => setConfirmDelete(false)} className="h-11 flex-1">Keep</Button>
            <Button
              onClick={async () => { await api.deleteFilm(film.id); router.push("/films"); }}
              className="h-11 flex-1"
            >
              Delete
            </Button>
          </div>
        </Modal>
      )}
    </Page>
  );
}

function RewriteScriptModal({ film, onClose, onDone }: {
  film: Film; onClose: () => void; onDone: () => void;
}) {
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  return (
    <Modal onClose={onClose} width="max-w-[480px]">
      <h2 className="mb-2 font-serif text-[22px] text-ink">Rewrite the script</h2>
      <p className="mb-4 text-[14px] leading-relaxed text-muted">
        Written again from the original wonder. Your shots stay where they are but stop matching the
        narration, so you will be asked to re-split them afterwards.
      </p>
      <input
        value={instruction}
        onChange={(e) => setInstruction(e.target.value)}
        placeholder="Optional: open on the sound, less history, colder tone…"
        className="field mb-4"
      />
      {err && <p className="mb-3 text-[13.5px] text-bad">{err}</p>}
      <div className="flex gap-2.5">
        <Button variant="secondary" onClick={onClose} className="h-11 flex-1">Cancel</Button>
        <Button
          className="h-11 flex-[2]"
          disabled={busy}
          onClick={async () => {
            setBusy(true); setErr(null);
            try {
              await api.regenerateFilmScript(film.id, instruction.trim() || undefined);
              onDone();
            } catch (e) {
              setErr(e instanceof Error ? e.message : String(e));
              setBusy(false);
            }
          }}
        >
          {busy ? "Writing…" : "Rewrite"}
        </Button>
      </div>
    </Modal>
  );
}

function StatusPicker({ film, onPick, busy }: {
  film: Film; onPick: (s: FilmStatus) => void; busy: boolean;
}) {
  const flow: FilmStatus[] = ["review", "in_production", "assembled", "published"];
  const next = flow[flow.indexOf(film.status as FilmStatus) + 1];
  if (!next) return null;
  return (
    <Button onClick={() => onPick(next)} disabled={busy} className="h-9">
      {busy ? "…" : `Mark ${FILM_STATUS_LABEL[next].toLowerCase()}`}
    </Button>
  );
}

function AudioRow({ label, value, onSave }: {
  label: string; value?: string; onSave: (v: string) => Promise<unknown>;
}) {
  return (
    <div className="mb-3 last:mb-0">
      <div className="eyebrow-sm mb-1">{label}</div>
      <EditableText value={value || ""} onSave={onSave} inputClass="text-[13.5px]">
        <p className="text-[13.5px] leading-relaxed text-body">
          {value || <span className="italic text-muted">—</span>}
        </p>
      </EditableText>
    </div>
  );
}

function Export({ label, note, onClick }: { label: string; note: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 rounded-lg border border-line bg-cream px-3 py-2.5 text-left transition hover:border-teal"
    >
      <i className="fa-solid fa-download text-[11px] text-muted" />
      <span className="font-mono text-[12px] text-ink">{label}</span>
      <span className="ml-auto text-[11.5px] text-muted">{note}</span>
    </button>
  );
}

function Back() {
  return (
    <Link href="/films" className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted hover:text-teal">
      ‹ Films
    </Link>
  );
}
