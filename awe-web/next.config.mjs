/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The optimiser makes the small copies the globe's markers use (lib/thumb.ts).
  // Story photos come mostly from the Firebase Storage bucket and some from
  // Unsplash; a URL an editor pasted from anywhere else is shown unresized.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "firebasestorage.googleapis.com", pathname: "/v0/b/flow-2538d.firebasestorage.app/**" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "plus.unsplash.com" },
    ],
  },
  // Legacy web / Flutter web routes mapped to the new section structure.
  async redirects() {
    return [
      ...["/home", "/welcome", "/onboarding"].map((source) => ({
        source,
        destination: "/",
        permanent: false,
      })),
      {
        source: "/wonder/archive",
        destination: "/wonder/past",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
