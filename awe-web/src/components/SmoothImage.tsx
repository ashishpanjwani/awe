"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { rawUrlFromThumb } from "@/lib/thumb";

/// Every image that has finished loading in this tab. The browser keeps
/// them, so showing one again (back on a list, say) needs no fade. Checking
/// `img.complete` alone misses lazy images, which never report complete
/// until they've been laid out.
const seen = new Set<string>();

/// Image that fades in smoothly once decoded instead of snapping in, while
/// skipping the fade if already cached by the browser. Falls back to the raw
/// source URL once if a Cloudflare `/cdn-cgi/image` transform fails.
export function SmoothImage({
  src,
  alt,
  className = "",
  loading = "lazy",
}: {
  src: string;
  alt: string;
  className?: string;
  loading?: "eager" | "lazy";
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [activeSrc, setActiveSrc] = useState(src);
  const [loaded, setLoaded] = useState(() => seen.has(src));
  // Already shown in this tab, or already in the browser's cache: show it
  // as is, without the fade.
  const [instant, setInstant] = useState(() => seen.has(src));

  useEffect(() => {
    setActiveSrc(src);
  }, [src]);

  // Before paint, so a cached image never shows its empty first frame.
  useLayoutEffect(() => {
    const img = ref.current;
    const cached = seen.has(activeSrc) || (!!img?.complete && img.naturalWidth > 0);
    setLoaded(cached);
    setInstant(cached);
  }, [activeSrc]);

  const handleError = () => {
    const fallback = rawUrlFromThumb(activeSrc);
    if (fallback && fallback !== activeSrc) {
      setActiveSrc(fallback);
    }
  };

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={activeSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      onLoad={() => {
        seen.add(activeSrc);
        setLoaded(true);
      }}
      onError={handleError}
      className={`${instant ? "" : "transition-opacity duration-500 ease-out"} ${loaded ? "opacity-100" : "opacity-0"} ${className}`}
    />
  );
}
