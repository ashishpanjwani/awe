"use client";

import { useEffect, useRef, useState } from "react";
import { rawUrlFromThumb } from "@/lib/thumb";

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
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setActiveSrc(src);
  }, [src]);

  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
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
      onLoad={() => setLoaded(true)}
      onError={handleError}
      className={`transition-opacity duration-500 ease-out ${loaded ? "opacity-100" : "opacity-0"} ${className}`}
    />
  );
}
