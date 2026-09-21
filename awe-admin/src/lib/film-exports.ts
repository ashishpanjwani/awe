import { fullImagePrompt, type Film, type Shot } from "./film-types";

/// SRT wants HH:MM:SS,mmm — note the comma before milliseconds, which is the
/// single most common reason an otherwise fine file is rejected on import.
function srtTime(seconds: number): string {
  const ms = Math.round(seconds * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const rest = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(rest).padStart(3, "0")}`;
}

function buildSrt(entries: { start: number; end: number; text: string }[]): string {
  return entries
    .map((e, i) =>
      `${i + 1}\n${srtTime(e.start)} --> ${srtTime(e.end)}\n${e.text.trim()}\n`
    )
    .join("\n");
}

/// The short on-screen fragments. Shots deliberately left silent are skipped
/// rather than emitted blank, which some editors render as an empty card.
export function captionsSrt(film: Film): string {
  const entries = (film.shots || [])
    .filter((s) => (s.caption || "").trim())
    .map((s) => ({ start: s.startSeconds, end: s.endSeconds, text: s.caption }));
  return buildSrt(entries);
}

/// The narration itself, split by shot. Useful as subtitles when CapCut's
/// auto-captions mishear a place name, which they reliably do.
export function narrationSrt(film: Film): string {
  const entries = (film.shots || [])
    .filter((s) => (s.vo || "").trim())
    .map((s) => ({ start: s.startSeconds, end: s.endSeconds, text: s.vo }));
  return buildSrt(entries);
}

/// Narration only, ready to paste into a voice generator. No timecodes, no
/// shot numbers — anything else in the file gets read aloud.
export function scriptTxt(film: Film): string {
  return (film.script?.vo || "").trim() + "\n";
}

function csvCell(value: string | number | boolean): string {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function shotsCsv(film: Film): string {
  const header = [
    "shot", "start", "end", "seconds", "narration",
    "image_prompt", "motion_prompt", "audio_cue", "caption",
    "still_done", "clip_done",
  ];
  const rows = (film.shots || []).map((s: Shot) => [
    s.n,
    s.startSeconds,
    s.endSeconds,
    Math.round((s.endSeconds - s.startSeconds) * 10) / 10,
    s.vo,
    fullImagePrompt(s, film.styleBible),
    s.motionPrompt,
    s.audioCue,
    s.caption,
    s.stillDone,
    s.clipDone,
  ]);
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}

/// Every image prompt in order, one per line, for pasting into a generator
/// that takes a batch.
export function allImagePrompts(film: Film): string {
  return (film.shots || [])
    .map((s) => fullImagePrompt(s, film.styleBible))
    .filter(Boolean)
    .join("\n");
}

export function allMotionPrompts(film: Film): string {
  return (film.shots || [])
    .map((s, i) => `${i + 1}. ${s.motionPrompt}`)
    .filter(Boolean)
    .join("\n");
}

/// A filesystem-safe stem from the film's source title.
export function filmSlug(film: Film): string {
  const base = (film.source?.title || "film")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
  return base || "film";
}

export function download(filename: string, contents: string, type = "text/plain") {
  const blob = new Blob([contents], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Revoking immediately can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
