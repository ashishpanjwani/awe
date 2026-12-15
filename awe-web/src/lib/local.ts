"use client";

/// Browser storage for per-device conveniences only, the same things the app
/// keeps in SharedPreferences. Every access is guarded: storage can be
/// blocked (private windows, strict settings) and the page must still work.

function read(store: "local" | "session", key: string): string | null {
  try {
    return (store === "local" ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}

function write(store: "local" | "session", key: string, value: string) {
  try {
    (store === "local" ? localStorage : sessionStorage).setItem(key, value);
  } catch {
    // Nothing to do: the convenience just won't be remembered.
  }
}

/// Whether storyId's photo should develop now: true the first time it is
/// asked on a given day, false after. The list is wiped when the day rolls
/// over, so stored state stays proportional to "stories read today".
///
/// Resolve this before the story renders, so the photo never flashes
/// through the wrong state for a frame.
export function claimDevelop(storyId: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  let ids: string[] = [];
  try {
    if (read("local", "story_develop_day") === today) {
      ids = JSON.parse(read("local", "story_develop_ids") || "[]");
    } else {
      write("local", "story_develop_day", today);
    }
  } catch {
    ids = [];
  }
  if (ids.includes(storyId)) return false;
  write("local", "story_develop_ids", JSON.stringify([...ids, storyId]));
  // Storage unavailable reads as "not yet developed": better to replay the
  // opening than to silently lose it on every story.
  return true;
}

/// Where the reader was in the Archive when they opened a story, so coming
/// back lands on the same row with the same filters. Kept for the tab only
/// and used once: arriving at the Archive any other way starts at the top.
export type ArchiveView = {
  category: string;
  query: string;
  newestFirst: boolean;
  visibleCount: number;
  scrollY: number;
};

export function saveArchiveView(view: ArchiveView) {
  write("session", "archive_view", JSON.stringify(view));
}

export function takeArchiveView(): ArchiveView | null {
  const raw = read("session", "archive_view");
  if (!raw) return null;
  try {
    sessionStorage.removeItem("archive_view");
  } catch {
    // Storage blocked: nothing was saved either.
  }
  try {
    return JSON.parse(raw) as ArchiveView;
  } catch {
    return null;
  }
}

/// The scroll position to come back to on a list page after opening a story
/// from it. Like the Archive view, kept for the tab and used once.
export function saveReturnScroll(page: string) {
  write("session", `return_scroll_${page}`, String(window.scrollY));
}

/// Whether a return position is waiting, without using it up.
export function hasReturnScroll(page: string): boolean {
  return read("session", `return_scroll_${page}`) !== null;
}

export function takeReturnScroll(page: string): number | null {
  const raw = read("session", `return_scroll_${page}`);
  if (raw === null) return null;
  try {
    sessionStorage.removeItem(`return_scroll_${page}`);
  } catch {
    // Storage blocked: nothing was saved either.
  }
  const y = Number(raw);
  return Number.isFinite(y) ? y : null;
}
