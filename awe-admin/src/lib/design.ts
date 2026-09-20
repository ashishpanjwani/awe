import type { Draft } from "./types";

/// Category colours mirror the reader app's own category system, so a
/// wonder reads the same here as it will on a phone.
export const CATEGORY_TINT: Record<string, string> = {
  place: "#86C4E3", tradition: "#C67D4A", taste: "#E7C98C",
  story: "#7B6B8D", sound: "#6F8C6A", person: "#B85C5C",
};
export const CATEGORY_INK: Record<string, string> = {
  place: "#2F6F8F", tradition: "#A45C2A", taste: "#8A6A22",
  story: "#6A5A7D", sound: "#4F6B4A", person: "#A34C4C",
};

export const SCORE_THRESHOLD = 7;

/// Mirrors MAX_STORY_WORDS in the functions. The generator trims to this, so
/// anything still over it here is a draft that resisted two trim passes.
export const MAX_WORDS = 300;

export function score(d: Draft): number | null {
  const s = d.generationLog?.finalScore;
  return typeof s === "number" && s > 0 ? s : null;
}

export function attempts(d: Draft): number {
  return d.generationLog?.attempts?.length ?? 0;
}

/// The single question the queue has to answer at a glance: does this one
/// need me? Three independent reasons, in the order a reviewer cares.
export function needsAttention(d: Draft): string | null {
  if (d.status === "failed") return "Generation failed";
  if (!d.imageUrl) return "No photograph";
  const s = score(d);
  if (s !== null && s <= SCORE_THRESHOLD) return "Below threshold";
  const n = attempts(d);
  if (n >= 3) return `${n} attempts`;
  return null;
}

/// Parses a YYYY-MM-DD key, or null if it is not one. These helpers are
/// called all over the render tree, so a missing or malformed key must
/// degrade to a dash rather than throw and blank the page.
function parseDay(key?: string): Date | null {
  if (typeof key !== "string") return null;
  const parts = key.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDay(key?: string): string {
  const date = parseDay(key);
  if (!date) return "—";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function formatLongDay(key?: string): string {
  const date = parseDay(key);
  if (!date) return "—";
  return date.toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
  });
}

export function addDays(key: string, n: number): string {
  const date = parseDay(key);
  if (!date) return "";
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

export function placeLine(d: Draft): string {
  const p = d.place;
  if (!p) return "";
  return [p.name, p.country].filter(Boolean).join(", ").toUpperCase();
}

export function wordCount(story?: string): number {
  return (story || "").split(/\s+/).filter(Boolean).length;
}

export function paragraphs(story?: string): string[] {
  return (story || "").split(/\n\n+/).filter(Boolean);
}
