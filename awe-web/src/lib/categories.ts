/// Mirrors awe-app/lib/data/wonder_categories.dart.

export const CATEGORIES = ["place", "tradition", "taste", "story", "sound", "person"] as const;
export type Category = (typeof CATEGORIES)[number];

const CATEGORY_META: Record<Category, { label: string; plural: string; color: string }> = {
  place: { label: "Place", plural: "places", color: "#86C4E3" },
  tradition: { label: "Tradition", plural: "traditions", color: "#C67D4A" },
  taste: { label: "Taste", plural: "tastes", color: "#E7C98C" },
  story: { label: "Story", plural: "stories", color: "#7B6B8D" },
  sound: { label: "Sound", plural: "sounds", color: "#6F8C6A" },
  // "persons" would be wrong, hence an explicit plural for every category.
  person: { label: "Person", plural: "people", color: "#B85C5C" },
};

export function toCategory(value: string): Category {
  return (CATEGORIES as readonly string[]).includes(value) ? (value as Category) : "place";
}

export function categoryLabel(value: string): string {
  return CATEGORY_META[toCategory(value)].label;
}

export function categoryPlural(value: string): string {
  return CATEGORY_META[toCategory(value)].plural;
}

/// Tuned for fills, washes and pins.
export function categoryColor(value: string): string {
  return CATEGORY_META[toCategory(value)].color;
}

/// A legible variant of categoryColor for text on cream. Place and taste are
/// light enough to nearly vanish as text, so the lightness is capped at 0.48;
/// the four darker categories come through basically unchanged.
export function categoryLabelColor(value: string): string {
  return capLightness(categoryColor(value), 0.48);
}

/// The Atlas pins and legend use brighter variants that read on the night
/// globe; the parchment colours above go muddy against navy.
export const ATLAS_PIN_COLORS: Record<Category, string> = {
  place: "#54A8D6",
  tradition: "#E0805E",
  taste: "#E2B04A",
  story: "#A48FC4",
  sound: "#8FB084",
  person: "#D96A5E",
};

export const EMOTIONS = ["awe", "mystery", "serenity", "lost_worlds", "sacred", "wild"] as const;
export type Emotion = (typeof EMOTIONS)[number];

/// A clause split so the UI can underline just the highlighted piece.
export interface SentenceFragment {
  prefix: string;
  highlight: string;
  suffix: string;
}

const frag = (prefix: string, highlight: string, suffix = ""): SentenceFragment => ({ prefix, highlight, suffix });

// Each emotion owns its whole clause: sacred and wild are adjectives and
// lost_worlds isn't a noun, so one "carrying a little ___" template breaks.
const EMOTION_META: Record<Emotion, { label: string; clause: SentenceFragment }> = {
  awe: { label: "Awe", clause: frag("usually the ones carrying a little ", "awe") },
  mystery: { label: "Mystery", clause: frag("usually the ones carrying a little ", "mystery") },
  serenity: { label: "Serenity", clause: frag("usually the ones carrying a little ", "serenity") },
  lost_worlds: { label: "Lost Worlds", clause: frag("usually the ones that feel ", "half-forgotten") },
  sacred: { label: "Sacred", clause: frag("usually the ones touched with something ", "sacred") },
  wild: { label: "Wild", clause: frag("usually the ones with a ", "wild streak") },
};

export function toEmotion(value: string): Emotion {
  const normalized = value.replace(/_/g, "").toLowerCase();
  const hit = EMOTIONS.find((e) => e.replace(/_/g, "") === normalized);
  return hit ?? "awe";
}

export function emotionLabel(value: string): string {
  return EMOTION_META[toEmotion(value)].label;
}

export function emotionClause(value: string): SentenceFragment {
  return EMOTION_META[toEmotion(value)].clause;
}

/// The five feelings offered in the Keep sheet, in their display order.
export const FEELINGS = ["Small", "Curious", "Unsettled", "Homesick", "Delighted"] as const;

export const FEELING_CLAUSES: Record<string, SentenceFragment> = {
  Small: frag("They tend to leave you feeling ", "small", "."),
  Curious: frag("They tend to leave you feeling ", "curious", "."),
  Unsettled: frag("They tend to leave you feeling a little ", "unsettled", "."),
  Homesick: frag("They tend to leave you feeling ", "homesick", "."),
  Delighted: frag("They tend to leave you feeling ", "delighted", "."),
};

function capLightness(hex: string, max: number): string {
  const [h, s, l] = hexToHsl(hex);
  return hslToHex(h, s, Math.min(l, max));
}

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}
