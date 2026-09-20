/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Wonder images are hotlinked from Unsplash, and reviewers may paste a URL
  // from anywhere, so the optimiser is off rather than maintaining a host
  // allowlist that would silently break a custom image.
  images: { unoptimized: true },
};

export default nextConfig;
