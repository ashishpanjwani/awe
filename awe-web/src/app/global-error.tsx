"use client";

import { useEffect } from "react";
import "./globals.css";

/// A page's code file that fails to load (a deploy replaced it while the tab
/// was open, or the network hiccuped) would otherwise leave Next's bare
/// "Application error" screen. Reload once to pick up the current files;
/// the guard stops a file that keeps failing from reloading forever.
const RELOADED_AT = "chunk_reload_at";

function isChunkError(error: Error): boolean {
  return (
    error.name === "ChunkLoadError" ||
    /Loading (CSS )?chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(error.message)
  );
}

function reloadedRecently(): boolean {
  try {
    const at = Number(sessionStorage.getItem(RELOADED_AT));
    return Number.isFinite(at) && Date.now() - at < 30_000;
  } catch {
    return true;
  }
}

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const willReload = isChunkError(error) && !reloadedRecently();

  useEffect(() => {
    if (!willReload) return;
    try {
      sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    } catch {
      // Without storage the guard can't hold, so don't risk a loop.
      return;
    }
    window.location.reload();
  }, [willReload]);

  return (
    <html lang="en">
      <body className="bg-parchment">
        <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center text-ink">
          {willReload ? null : (
            <>
              <h1 className="font-condensed text-[42px] font-black uppercase leading-[0.9]">Something went wrong</h1>
              <p className="max-w-[34ch] font-sans text-[15px] text-muted">
                This page didn&apos;t load properly. Trying again usually fixes it.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="rounded-full bg-ink px-6 py-3 font-sans text-[14.5px] font-semibold text-parchment"
                >
                  Reload
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="rounded-full border border-ink px-6 py-3 font-sans text-[14.5px] font-semibold"
                >
                  Try again
                </button>
              </div>
            </>
          )}
        </main>
      </body>
    </html>
  );
}
