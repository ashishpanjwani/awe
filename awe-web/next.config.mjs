/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  reactStrictMode: true,
  // Static export serves pre-built HTML/JS from a Cloudflare Worker (static assets, see wrangler.jsonc) without a Node server.
  // Story thumbnails resize via Cloudflare Image Transformations (/cdn-cgi/image) in
  // src/lib/thumb.ts when served on getawe.in, and Unsplash uses its own query params.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
