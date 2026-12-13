import type { Wonder, WonderCollection } from "./types";

type Data = Record<string, unknown>;

const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const num = (v: unknown) => (typeof v === "number" ? v : 0);
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

function iso(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  if (v && typeof v === "object" && "toDate" in v && typeof (v as { toDate: unknown }).toDate === "function") {
    return (v as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof v === "string" && !Number.isNaN(Date.parse(v))) return new Date(v).toISOString();
  return new Date().toISOString();
}

/// Same defaults as Wonder.fromJson in the app, so a sparse document reads
/// the same on both clients.
export function parseWonder(id: string, data: Data): Wonder {
  const place = (data.place ?? {}) as Data;
  return {
    id,
    status: str(data.status, "ready"),
    category: str(data.category, "place"),
    emotion: str(data.emotion, "awe"),
    title: str(data.title),
    subtitle: str(data.subtitle),
    story: str(data.story),
    curiositySpark: str(data.curiositySpark),
    place: {
      name: str(place.name),
      country: str(place.country),
      region: str(place.region),
      lat: num(place.lat),
      lon: num(place.lon),
    },
    imageUrl: str(data.imageUrl),
    imageAttribution: str(data.imageAttribution),
    tags: strings(data.tags),
    relatedWonderIds: strings(data.relatedWonderIds),
    createdAt: iso(data.createdAt),
  };
}

/// A daily wonder is visible only once it's `ready` with a real title; a
/// `generating` or `failed` placeholder doc reads as missing.
export function parseReadyWonder(id: string, data: Data | undefined): Wonder | null {
  if (!data || data.status !== "ready") return null;
  if (!str(data.title).trim()) return null;
  return parseWonder(id, data);
}

export function parseCollection(id: string, data: Data): WonderCollection {
  return {
    id,
    title: str(data.title),
    subtitle: str(data.subtitle),
    description: str(data.description),
    category: str(data.category, "place"),
    wonderIds: strings(data.wonderIds),
    isFree: data.isFree === true,
    coverImageUrl: str(data.coverImageUrl),
  };
}

export function storyParagraphs(story: string): string[] {
  return story.split("\n").map((p) => p.trim()).filter(Boolean);
}
