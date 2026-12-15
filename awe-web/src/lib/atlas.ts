import { localDayKey } from "./days";
import { getDocument, queryPublished } from "./firestore-rest";
import { parseReadyWonder, parseWonder } from "./parse";
import type { Wonder } from "./types";

/// Every field a story page shows: everything but the embedding.
export const STORY_FIELDS = [
  "status", "category", "emotion", "title", "subtitle", "story", "curiositySpark", "place",
  "imageUrl", "imageAttribution", "tags", "relatedWonderIds", "createdAt",
];

/// What a pin needs: enough to place it, label it and filter it. The story
/// text loads when a pin is opened.
const PIN_FIELDS = ["category", "emotion", "title", "subtitle", "place", "imageUrl", "tags", "relatedWonderIds", "createdAt"];

/// Every published daily wonder up to the reader's own today, newest first.
/// Anything already scheduled for a later date stays off the globe.
/// Fetched once per day per tab, so going back to the Atlas or the Archive
/// shows the list at once instead of loading it again.
let atlas: { day: string; list: Promise<Wonder[]> } | null = null;

export function loadAtlas(): Promise<Wonder[]> {
  const day = localDayKey();
  if (atlas?.day !== day) {
    const list = queryPublished(day, PIN_FIELDS).then((rows) =>
      rows
        .map(({ id, data }) => parseWonder(id, { ...data, status: "ready" }))
        .filter((w) => w.title && (w.place.lat !== 0 || w.place.lon !== 0))
    );
    // A failed fetch shouldn't stick: the next visit tries again.
    list.catch(() => {
      if (atlas?.list === list) atlas = null;
    });
    atlas = { day, list };
  }
  return atlas.list;
}

const stories = new Map<string, Promise<Wonder | null>>();

/// The full story for a pin, fetched once.
export function loadStory(id: string): Promise<Wonder | null> {
  let hit = stories.get(id);
  if (!hit) {
    hit = getDocument(`daily_wonders/${id}`, STORY_FIELDS).then((d) => parseReadyWonder(id, d ?? undefined));
    stories.set(id, hit);
  }
  return hit;
}

/// Seeds the cache with a story the server already read.
export function primeStory(w: Wonder) {
  stories.set(w.id, Promise.resolve(w));
}

/// Great-circle distance in km.
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(s)));
}
