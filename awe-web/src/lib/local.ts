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
