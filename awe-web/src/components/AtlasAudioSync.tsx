"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { isAmbienceEnabled, startAtlasAmbience, stopAtlasAmbience } from "@/lib/atlas-audio";

/// Keeps Atlas typewriter ambience synced to the current route at the root
/// layout level so React StrictMode remounts inside /atlas never pause audio
/// that was started synchronously by clicking the ATLAS nav link.
export function AtlasAudioSync() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== "/atlas") {
      stopAtlasAmbience();
      return;
    }

    if (!isAmbienceEnabled()) {
      stopAtlasAmbience();
      return;
    }

    const start = () => {
      startAtlasAmbience().then(stopListeners, () => {});
    };
    const stopListeners = () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    };

    startAtlasAmbience().catch(() => {
      window.addEventListener("pointerdown", start);
      window.addEventListener("keydown", start);
    });

    const onVis = () => {
      if (document.hidden) stopAtlasAmbience();
      else if (isAmbienceEnabled()) void startAtlasAmbience().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      stopListeners();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [pathname]);

  return null;
}
