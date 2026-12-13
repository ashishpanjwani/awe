/// A port of awe-app/lib/widgets/story_colors.dart and wonder_page_tint.dart.
///
/// Each story gets one colour family computed from its own photograph, so
/// each day's page carries that day's picture and no two stories can share
/// a palette by accident. Four roles, all on the photo's hue:
///   block — the title block and the Keep button, carrying white text
///   cream — the title and rule sitting on block
///   soft  — the very light "did you know" panel
///   deep  — text on soft
///
/// block is darkened until both white and cream clear MIN_CONTRAST on it, so
/// no photo can produce an unreadable page (see story-colors.test.ts).
///
/// Kept free of imports and DOM so `node --test` can run it directly.

export interface StoryColors {
  block: string;
  cream: string;
  soft: string;
  deep: string;
}

export interface PageTint {
  /// The parchment behind the story, carrying a whisper of the photo.
  background: string;
  story: StoryColors;
}

/// WCAG AA for normal-size text.
export const MIN_CONTRAST = 4.5;

const PARCHMENT: Rgb = [0xf6, 0xf1, 0xe9];
const SLATE: Rgb = [0x1d, 0x42, 0x57];

export type Rgb = [number, number, number];

export function storyColorsFromDominant(dominant: Rgb): StoryColors {
  const [hue, sat, light] = rgbToHsl(dominant);

  // A grey, snowy or washed-out photo has no hue to carry: HSL reports hue 0
  // for anything unsaturated, so a saturation floor would paint the page
  // dark red out of nothing. Those stories stay neutral.
  const neutral = sat < 0.06;
  const clamp = (v: number, lo: number, hi: number) => (neutral ? sat : Math.min(hi, Math.max(lo, v)));
  const blockSat = clamp(sat, 0.18, 0.55);
  const creamSat = clamp(sat, 0.08, 0.26);
  const softSat = clamp(sat, 0.05, 0.16);
  const deepSat = clamp(sat, 0.12, 0.4);

  const cream = hslToRgb(hue, creamSat, 0.9);

  // Cream is the binding constraint, not white: it is the darker of the
  // two, so whatever clears 4.5:1 for cream clears it for white as well.
  let blockLightness = Math.min(light, 0.42);
  let block = hslToRgb(hue, blockSat, blockLightness);
  while (
    blockLightness > 0.06 &&
    (contrast([255, 255, 255], block) < MIN_CONTRAST || contrast(cream, block) < MIN_CONTRAST)
  ) {
    blockLightness -= 0.01;
    block = hslToRgb(hue, blockSat, blockLightness);
  }

  const soft = hslToRgb(hue, softSat, 0.94);
  let deepLightness = 0.25;
  let deep = hslToRgb(hue, deepSat, deepLightness);
  while (deepLightness > 0.08 && contrast(deep, soft) < MIN_CONTRAST) {
    deepLightness -= 0.01;
    deep = hslToRgb(hue, deepSat, deepLightness);
  }

  return { block: toHex(block), cream: toHex(cream), soft: toHex(soft), deep: toHex(deep) };
}

export const FALLBACK_STORY_COLORS = storyColorsFromDominant(SLATE);

export const FALLBACK_TINT: PageTint = {
  background: toHex(PARCHMENT),
  story: FALLBACK_STORY_COLORS,
};

export function pageTintFromDominant(dominant: Rgb): PageTint {
  // The photo's colour at 12% over parchment.
  const background = PARCHMENT.map((p, i) => Math.round(dominant[i] * 0.12 + p * 0.88)) as Rgb;
  return { background: toHex(background), story: storyColorsFromDominant(dominant) };
}

/// WCAG 2.1 contrast ratio between two opaque colours, 1:1 to 21:1.
export function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]: Rgb): number {
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

function rgbToHsl([r8, g8, b8]: Rgb): [number, number, number] {
  const r = r8 / 255, g = g8 / 255, b = b8 / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
