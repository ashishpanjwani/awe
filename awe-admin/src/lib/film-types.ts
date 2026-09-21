export const FILM_STATUSES = [
  "generating", "review", "in_production", "assembled", "published", "failed",
] as const;
export type FilmStatus = (typeof FILM_STATUSES)[number];

export const FILM_STATUS_LABEL: Record<FilmStatus, string> = {
  generating: "Writing",
  review: "In review",
  in_production: "In production",
  assembled: "Assembled",
  published: "Published",
  failed: "Failed",
};

export interface Shot {
  n: number;
  startSeconds: number;
  endSeconds: number;
  vo: string;
  /// Stored without the style bible. Compose with fullImagePrompt() before
  /// showing, copying or exporting it.
  imagePrompt: string;
  motionPrompt: string;
  audioCue: string;
  caption: string;
  stillDone: boolean;
  clipDone: boolean;
  stillUrl?: string;
  clipUrl?: string;
  notes?: string;
}

export interface Film {
  id: string;
  source: { collection: string; id: string; title: string; dateKey?: string | null };
  status: FilmStatus;
  targetSeconds: number;
  shotCount?: number;
  hook?: string;
  styleBible?: string;
  endCard?: string;
  postCaption?: string;
  script?: { vo: string; wordCount: number; estimatedSeconds: number };
  audio?: {
    musicMood?: string;
    ambientBed?: string;
    voiceDirection?: string;
    sfx?: string[];
  };
  shots?: Shot[];
  shotsStale?: boolean;
  error?: string;
  generationLog?: {
    model?: string;
    wordTarget?: number;
    scriptWords?: number;
    shotWords?: number;
    splitFaithful?: boolean;
  };
  createdAt?: { seconds: number } | null;
}

export const REGENERABLE_SHOT_FIELDS = [
  "imagePrompt", "motionPrompt", "audioCue", "caption",
] as const;
export type RegenerableShotField = (typeof REGENERABLE_SHOT_FIELDS)[number];

export const SHOT_FIELD_LABEL: Record<RegenerableShotField, string> = {
  imagePrompt: "Image prompt",
  motionPrompt: "Motion prompt",
  audioCue: "Audio cue",
  caption: "Caption",
};

/// Narration pace, matching WORDS_PER_MINUTE in the functions.
export const WORDS_PER_MINUTE = 130;

/// The prompt a still generator should actually receive: the shot's own
/// description plus the film's one style sentence. Composed here rather than
/// stored per shot, so editing the style updates all of them at once.
export function fullImagePrompt(shot: Shot, styleBible?: string): string {
  const base = (shot.imagePrompt || "").trim();
  const style = (styleBible || "").trim();
  if (!base) return "";
  if (!style) return base;
  return base.replace(/\.?\s*$/, ". ") + style;
}

export function shotDuration(shot: Shot): number {
  return Math.round((shot.endSeconds - shot.startSeconds) * 10) / 10;
}

export function timecode(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function filmProgress(film: Film): { stills: number; clips: number; total: number } {
  const shots = film.shots || [];
  return {
    stills: shots.filter((s) => s.stillDone).length,
    clips: shots.filter((s) => s.clipDone).length,
    total: shots.length,
  };
}
