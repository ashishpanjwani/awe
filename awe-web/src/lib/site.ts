/// The public origin, for share links and Open Graph URLs. Falls back to
/// Cloudflare Pages' or Vercel's build URL, then to localhost for `next dev`.
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  if (process.env.CF_PAGES_URL) return process.env.CF_PAGES_URL.replace(/\/$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

export const FEEDBACK_EMAIL = "madebyfeelsgood@gmail.com";
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.feelsgood.awe";
