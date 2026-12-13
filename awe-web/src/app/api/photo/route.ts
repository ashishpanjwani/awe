import { NextResponse, type NextRequest } from "next/server";

/// Same-origin copy of a story photo, for colour sampling only.
///
/// A canvas can read an image's pixels only if its host sends CORS headers.
/// Most story photos are uploaded by hand to the project's Firebase Storage
/// bucket, which doesn't send them, so without this nearly every story
/// would fall back to the default palette. Restricted to that bucket and
/// Unsplash so it can't be used as an open proxy. Setting a CORS policy on
/// the bucket would make this unnecessary.

const BUCKET_PATH = `/v0/b/${process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET}/`;
const MAX_BYTES = 12 * 1024 * 1024;

function allowed(url: URL): boolean {
  if (url.protocol !== "https:") return false;
  if (url.hostname === "images.unsplash.com" || url.hostname === "plus.unsplash.com") return true;
  return url.hostname === "firebasestorage.googleapis.com" && url.pathname.startsWith(BUCKET_PATH);
}

export async function GET(req: NextRequest) {
  let target: URL;
  try {
    target = new URL(req.nextUrl.searchParams.get("url") ?? "");
  } catch {
    return new NextResponse("Bad url", { status: 400 });
  }
  if (!allowed(target)) return new NextResponse("Host not allowed", { status: 403 });

  const upstream = await fetch(target, { next: { revalidate: 86400 } }).catch(() => null);
  const type = upstream?.headers.get("content-type") ?? "";
  if (!upstream?.ok || !type.startsWith("image/")) return new NextResponse("Not an image", { status: 502 });
  if (Number(upstream.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return new NextResponse("Too large", { status: 413 });
  }

  return new NextResponse(upstream.body, {
    headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400, immutable" },
  });
}
