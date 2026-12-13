/// Mirrors awe-app/lib/models. Field names match Firestore exactly, so a
/// document read by either client means the same thing.

export interface WonderPlace {
  name: string;
  country: string;
  region: string;
  lat: number;
  lon: number;
}

export interface Wonder {
  id: string;
  status: string;
  category: string;
  emotion: string;
  title: string;
  subtitle: string;
  story: string;
  curiositySpark: string;
  place: WonderPlace;
  imageUrl: string;
  imageAttribution: string;
  tags: string[];
  relatedWonderIds: string[];
  createdAt: string; // ISO
}

/// Where a wonder lives. Daily wonders are keyed by date in daily_wonders;
/// collection wonders live in wonders/ and are only reached via a collection.
export type WonderSource = "daily" | "collection";

export interface WonderCollection {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  wonderIds: string[];
  isFree: boolean;
  coverImageUrl: string;
}

/// A reader's own reaction to a wonder they kept, from the "Keep this one"
/// sheet. Unrelated to Wonder.emotion, which is an editorial mood tag.
export interface KeptWonderDetails {
  feeling: string | null;
  note: string | null;
  keptAt: string; // ISO
}

/// users/{uid}/wonder_state/stats
export interface WonderUserState {
  savedWonderIds: string[];
  engagedWonderIds: string[];
  countriesDiscovered: string[];
  categoryCounts: Record<string, number>;
  emotionCounts: Record<string, number>;
  totalWondersViewed: number;
  keptWonderDetails: Record<string, KeptWonderDetails>;
}

export const EMPTY_USER_STATE: WonderUserState = {
  savedWonderIds: [],
  engagedWonderIds: [],
  countriesDiscovered: [],
  categoryCounts: {},
  emotionCounts: {},
  totalWondersViewed: 0,
  keptWonderDetails: {},
};

/// users/{uid}: the profile plus the premium record that
/// verifyPlaySubscription writes after a Play purchase.
export interface AweProfile {
  id: string;
  name: string;
  email: string;
  photoUrl: string | null;
  createdAt: Date | null;
  isPremium: boolean;
  subscriptionType: "monthly" | "annual" | null;
  subscriptionExpiry: Date | null;
  isOnTrial: boolean;
}
