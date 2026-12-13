/// A small copy of a story photo, for the globe's markers and the strip of
/// days: 126 full-size photos would be tens of megabytes for circles 30px
/// across.
///
/// Unsplash resizes its own images from URL parameters, so those are asked
/// for directly. Storage photos go through Next's image optimiser (the
/// bucket is allowed in next.config.mjs). Anything else, such as a URL an
/// editor pasted from elsewhere, is used as it is.

/// `width` must be one of Next's image sizes (16, 32, 48, 64, 96, 128, 256, 384, 640…).
export function thumb(url: string, width: 96 | 256 | 640 = 96): string {
  if (!url) return "";
  if (/^https:\/\/(images|plus)\.unsplash\.com\//.test(url)) {
    const u = new URL(url);
    u.searchParams.set("w", String(width * 2));
    u.searchParams.set("q", "70");
    u.searchParams.set("fit", "crop");
    u.searchParams.set("auto", "format");
    return u.toString();
  }
  if (url.startsWith("https://firebasestorage.googleapis.com/")) {
    return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=70`;
  }
  return url;
}
