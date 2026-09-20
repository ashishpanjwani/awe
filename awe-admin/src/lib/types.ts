export const DRAFT_STATUSES = [
  "queued", "generating", "review", "approved", "rejected", "published", "failed",
] as const;
export type DraftStatus = (typeof DRAFT_STATUSES)[number];

export const CATEGORIES = ["place", "tradition", "taste", "story", "sound", "person"] as const;
export const EMOTIONS = ["awe", "mystery", "serenity", "lost_worlds", "sacred", "wild"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Emotion = (typeof EMOTIONS)[number];

export interface WonderPlace {
  name: string;
  country: string;
  region?: string;
  lat: number;
  lon: number;
}

export interface ImageCandidate {
  url: string;
  thumbUrl: string;
  photographer: string;
  attribution: string;
  downloadLocation: string;
  description?: string;
}

export interface Critique {
  novelty: number;
  specificity: number;
  craft: number;
  titleQuality: number;
  overall: number;
  weakest: string;
  reasons: string;
}

export interface GenerationAttempt {
  attempt: number;
  title?: string;
  outcome?: "accepted" | "duplicate" | "factcheck-rejected" | "below-threshold";
  detail?: string;
  critique?: Critique | null;
}

export interface GenerationLog {
  model?: string;
  attempts?: GenerationAttempt[];
  critique?: Critique | null;
  finalScore?: number;
  belowThreshold?: boolean;
}

export interface Draft {
  id: string;
  batchId?: string | null;
  order?: number;
  status: DraftStatus;
  title?: string;
  subtitle?: string;
  story?: string;
  curiositySpark?: string;
  category?: Category;
  emotion?: Emotion;
  place?: WonderPlace;
  tags?: string[];
  imageSearchQuery?: string;
  imageUrl?: string;
  imageAttribution?: string;
  imageSource?: "unsplash" | "custom" | "none";
  imageCandidates?: ImageCandidate[];
  generationLog?: GenerationLog;
  editedFields?: string[];
  error?: string;
  publishedTo?: string;
}

export interface Batch {
  id: string;
  total: number;
  completed: number;
  failed: number;
  startedBy?: string;
  startedAt?: { seconds: number } | null;
  finishedAt?: { seconds: number } | null;
}

export interface Runway {
  today: string;
  lastCoveredDate: string | null;
  daysRemaining: number;
  nextPublishDate: string;
  approvedDrafts: number;
  draftsInReview: number;
  failedDrafts: number;
}

/// Which draft fields a reviewer may edit, and how each should be rendered.
export const EDITABLE_TEXT = [
  { field: "title", label: "Title", rows: 1 },
  { field: "subtitle", label: "Subtitle", rows: 2 },
  { field: "curiositySpark", label: "Curiosity spark", rows: 3 },
  { field: "story", label: "Story", rows: 20 },
  { field: "imageSearchQuery", label: "Image search query", rows: 1 },
] as const;

export const REGENERABLE = [
  "title", "subtitle", "story", "curiositySpark", "tags", "imageSearchQuery",
] as const;
export type RegenerableField = (typeof REGENERABLE)[number];
