# awe-web

Awe for the browser: an editorial broadsheet adaptation of `awe-app`, built with Next.js 15 (App Router),
React 19, Tailwind and the Firebase JS SDK. It reads and writes the same Firestore documents as the
app, so an account, its keeps and its premium status are shared between phone and web.

## Run it

```bash
cd awe-web
cp .env.local.example .env.local   # fill in NEXT_PUBLIC_FIREBASE_* (web keys from firebase_options.dart)
npm install
npm run dev                        # http://localhost:3000
npm test                           # story-colour contrast tests
npm run typecheck                  # TypeScript check
npm run build                      # production build + typecheck
```

## What's here

Web Awe pairs the app's four-section structure (`AWE`, `UNEARTH`, `ATLAS`, `ME`) with a wide-screen
parchment-and-ink magazine layout, gated behind Google Sign-In (no guest access, matching `awe-app`):

- **`/` (`AWE`)** & **`/wonder/daily?id=...`**: Today's story (or a specific daily wonder) in an asymmetric
  photo + dominant-color masthead split, `65ch` Newsreader prose, sticky `✦ DID YOU KNOW` sidebar,
  inline `"Keep this one"` feeling & note card, and a 3-column `"RELATED WONDERS"` shelf.
- **`/unearth`** & **`/wonder/past`**: Search, category filter chips, sort toggle, 4-column staggered Wonder Trail
  archive, full archive index (`/wonder/past`), and themed Collections.
- **`/collection?id=...`** & **`/wonder/read?id=...`**: Editorial collection cover banner and numbered
  Table of Contents anthology; paid collections gate behind `/paywall`.
- **`/atlas`**: Dedicated dark night-sky (`#091B26`) 3D globe sanctuary (`react-globe.gl`) with
  My Kept Stories / All Published toggle, country & wonder counters, category legend filter,
  typewriter ambience toggle, and floating parchment story preview card.
- **`/me`**, **`/paywall`**, **`/settings`**: Personal reading reflection (`"WHAT AWE HAS NOTICED"`),
  kept stories archive, Awe Premium plans (`₹59/mo`, `₹499/yr`, Razorpay web checkout coming soon),
  legal pages (`/terms`, `/privacy`), and account deletion.
- **`/start`**: Split sign-in screen with in-app browser detection (Instagram, Facebook, TikTok).

## Deploying

`awe-web` exports statically (`output: "export"` into `out/`) for a **Cloudflare Worker with static assets** at `app.getawe.in`,
using Cloudflare Image Transformations (`/cdn-cgi/image`) for Storage photo resizing. See
[DEPLOY.md](./DEPLOY.md) for full setup steps.
