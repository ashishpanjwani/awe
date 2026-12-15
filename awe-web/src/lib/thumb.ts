/// A small copy of a story photo, for the globe's markers, archive cards, and
/// story banners: 100+ full-size photos would be tens of megabytes for 30px
/// pins and slow down mobile browsing.
///
/// - Unsplash resizes its own images from URL parameters, so those are requested
///   directly from images/plus.unsplash.com.
/// - Firebase Storage photos route through Cloudflare Image Transformations
///   (`/cdn-cgi/image/...`) when served from `*.getawe.in`, turning multi-MB
///   uploads into fast WebP/AVIF thumbnails at the edge.
/// - On localhost and `*.workers.dev` preview URLs (where zone transforms aren't
///   active), raw URLs are returned unchanged.

const CF_PREFIX = "/cdn-cgi/image/";

const CF_WIDTHS: Record<96 | 256 | 640 | 1280, number> = {
  96: 192,
  256: 480,
  640: 1200,
  1280: 1800,
};

function canUseCloudflareImages(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "getawe.in" || host.endsWith(".getawe.in");
}

export function thumb(url: string, width: 96 | 256 | 640 | 1280 = 96): string {
  if (!url) return "";
  if (/^https:\/\/(images|plus)\.unsplash\.com\//.test(url)) {
    const u = new URL(url);
    u.searchParams.set("w", String(width * 2));
    u.searchParams.set("q", "70");
    u.searchParams.set("fit", "crop");
    u.searchParams.set("auto", "format");
    return u.toString();
  }
  if (url.startsWith("https://firebasestorage.googleapis.com/") && canUseCloudflareImages()) {
    const opts = `width=${CF_WIDTHS[width]},quality=75,fit=cover,format=auto`;
    return `${CF_PREFIX}${opts}/${encodeURIComponent(url)}`;
  }
  return url;
}

/// If a `/cdn-cgi/image/...` request fails (e.g. before Image Transformations
/// is enabled in Cloudflare), extract the original URL so components can fall
/// back cleanly instead of showing a broken image.
export function rawUrlFromThumb(src: string): string | null {
  if (!src.startsWith(CF_PREFIX)) return null;
  const rest = src.slice(CF_PREFIX.length);
  const slash = rest.indexOf("/");
  if (slash === -1) return null;
  try {
    return decodeURIComponent(rest.slice(slash + 1));
  } catch {
    return null;
  }
}
