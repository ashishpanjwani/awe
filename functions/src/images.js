const { unsplashKey } = require("./config");

/// Search Unsplash and return up to `perPage` candidates.
///
/// Note this does NOT fire Unsplash's download-tracking ping. Their API terms
/// want that triggered when a photo is actually *used*, and a search returns
/// candidates we may well discard — so tracking lives in trackUnsplashDownload,
/// called at publish time for the one photo that was chosen.
async function searchUnsplash(query, perPage = 10) {
  if (!query || !query.trim()) { console.warn("[Unsplash] No search query provided"); return []; }
  if (!unsplashKey.value()) { console.warn("[Unsplash] UNSPLASH_ACCESS_KEY secret not set"); return []; }

  try {
    const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}` +
      `&per_page=${perPage}&orientation=landscape&content_filter=high`;
    const resp = await fetch(url, { headers: { Authorization: `Client-ID ${unsplashKey.value()}` } });

    if (!resp.ok) {
      console.warn(`[Unsplash] HTTP ${resp.status} for query "${query}"`);
      return [];
    }
    const data = await resp.json();
    const results = data.results || [];

    return results
      .filter((p) => p.urls?.regular)
      .map((p) => ({
        url: p.urls.regular,
        thumbUrl: p.urls.thumb || p.urls.small || p.urls.regular,
        photographer: p.user?.name || "Unknown",
        attribution: `Photo by ${p.user?.name || "Unknown"} on Unsplash`,
        downloadLocation: p.links?.download_location || "",
        description: p.description || p.alt_description || "",
      }));
  } catch (e) {
    console.warn(`[Unsplash] Error:`, e.message);
    return [];
  }
}

/// Unsplash requires a ping to the photo's download_location whenever the
/// photo is actually used. Fire-and-forget: a failed ping must never block
/// a publish.
function trackUnsplashDownload(downloadLocation) {
  if (!downloadLocation || !unsplashKey.value()) return;
  fetch(downloadLocation, {
    headers: { Authorization: `Client-ID ${unsplashKey.value()}` },
  }).catch((e) => console.warn("[Unsplash] Download tracking failed:", e.message));
}

/// Single-best-result fetch, preserving the original behaviour (including the
/// immediate download ping) for the unreviewed cron path.
async function fetchUnsplashImage(query) {
  const results = await searchUnsplash(query, 1);
  if (!results.length) return null;
  const photo = results[0];
  trackUnsplashDownload(photo.downloadLocation);
  console.log(`[Unsplash] Image fetched: ${photo.url}`);
  return { url: photo.url, attribution: photo.attribution };
}

module.exports = { searchUnsplash, trackUnsplashDownload, fetchUnsplashImage };
