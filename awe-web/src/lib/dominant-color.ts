"use client";

import { FALLBACK_STORY_COLORS, FALLBACK_TINT, pageTintFromDominant, storyColorsFromDominant, type PageTint, type Rgb, type StoryColors } from "./story-colors";

const cache = new Map<string, Promise<Rgb | null>>();

/// The dominant colour of a story's photograph: a 24×24 grid of pixel
/// samples averaged, as in the app. A rough reading is all a page colour
/// needs, and it stays cheap at any image resolution.
///
/// Reading pixels needs CORS. Most photos are uploaded by hand to the
/// project's Storage bucket, which sends none, so they go through the
/// same-origin /api/photo copy. The older Unsplash photos (images. and
/// plus.unsplash.com) do send it and are sampled directly. A host the route
/// refuses resolves to null and the story keeps the fallback palette.
export function dominantColorOf(url: string): Promise<Rgb | null> {
  if (!url) return Promise.resolve(null);
  let hit = cache.get(url);
  if (!hit) {
    const direct = /^https:\/\/(images|plus)\.unsplash\.com\//.test(url);
    hit = direct ? sample(url) : sample(`/api/photo?url=${encodeURIComponent(url)}`);
    cache.set(url, hit);
  }
  return hit;
}

function sample(url: string): Promise<Rgb | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      try {
        const grid = 24;
        const w = Math.min(img.naturalWidth, 240), h = Math.min(img.naturalHeight, 240);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        let r = 0, g = 0, b = 0, count = 0;
        for (let gy = 0; gy < grid; gy++) {
          const y = Math.min(h - 1, Math.floor(((gy + 0.5) / grid) * h));
          for (let gx = 0; gx < grid; gx++) {
            const x = Math.min(w - 1, Math.floor(((gx + 0.5) / grid) * w));
            const i = (y * w + x) * 4;
            r += data[i]; g += data[i + 1]; b += data[i + 2];
            count++;
          }
        }
        resolve(count ? [Math.round(r / count), Math.round(g / count), Math.round(b / count)] : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function pageTintFor(url: string): Promise<PageTint> {
  const rgb = await dominantColorOf(url);
  return rgb ? pageTintFromDominant(rgb) : FALLBACK_TINT;
}

export async function storyColorsFor(url: string): Promise<StoryColors> {
  const rgb = await dominantColorOf(url);
  return rgb ? storyColorsFromDominant(rgb) : FALLBACK_STORY_COLORS;
}
