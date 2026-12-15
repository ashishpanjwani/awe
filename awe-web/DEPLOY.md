# Putting awe-web live on Cloudflare Workers (`app.getawe.in`)

`awe-web` builds as a pure static Next.js export (`output: "export"` into `out/`), served as a **Cloudflare Worker with static assets** (no Worker script; see `wrangler.jsonc`) at `https://app.getawe.in`, while `awe-landing` continues serving `https://getawe.in` from Firebase Hosting.

Firebase Storage images resize at Cloudflare's edge via `/cdn-cgi/image/...` (`src/lib/thumb.ts`), so zero Node.js server is needed.

Why Workers and not Pages: Cloudflare now recommends Workers for new projects. Pages' one advantage here was serving a domain whose DNS lives elsewhere; Workers needs the domain's DNS on Cloudflare, which step 2 sets up. `_redirects` (from `public/`) works the same on both. Pages served `404.html` automatically; Workers does it through `not_found_handling` in `wrangler.jsonc`.

---

## 1. Set CORS on the Firebase Storage bucket (one-time)

Allows browser `<canvas>` dominant-color sampling (`src/lib/dominant-color.ts`) on `localhost`, `*.workers.dev`, and `app.getawe.in`. This only grants read (`GET`/`HEAD`) headers and does **not** affect the mobile app.

Using Google Cloud CLI (or Google Cloud Shell in the Firebase/GCP Console for `flow-2538d`):

```bash
gsutil cors set awe-web/cors.json gs://flow-2538d.firebasestorage.app
```

---

## 2. Move `getawe.in` DNS to Cloudflare

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com) → **Add a domain** → enter `getawe.in` → choose the **Free** plan.
2. Cloudflare scans your existing DNS records (`@`, `www`, MX/TXT, etc.). Double-check that the existing `getawe.in` / `www` records pointing to Firebase Hosting (`awe-landing`) are kept intact so the landing page never goes down.
   - Set the Firebase `A` record to **DNS only** (grey cloud). Proxied, it can stop Firebase renewing the landing page's certificate.
   - Delete any imported `NS` records pointing at the old registrar (`ns41`/`ns42.domaincontrol.com`).
   - DNSSEC must be off at the registrar before switching (it is off for `getawe.in`).
3. Copy the two Cloudflare nameservers shown and replace the existing nameservers at your domain registrar.
4. Wait until Cloudflare shows **Active** (~5–30 minutes, occasionally a few hours).

---

## 3. Enable Cloudflare Image Transformations (free tier)

1. Inside the `getawe.in` zone in Cloudflare → **Images** → **Transformations**.
2. Enable **Transformations** for the `getawe.in` zone (Free tier includes **5,000 unique transformations/month** across your account, and transformed images are cached at the edge).
3. Restrict allowed external origins to **`firebasestorage.googleapis.com`** (or allow your Storage origin) so third parties cannot abuse your transform quota.

---

## 4. Deploy `awe-web` as a Cloudflare Worker

1. Push your repo to GitHub (make sure `.env.local` stays git-ignored).
2. In Cloudflare Dashboard → **Workers & Pages** → **Create** → **Import a repository** → select the `awe` repo:
   - **Project name**: `awe-web` (must match `name` in `wrangler.jsonc`; gives you `awe-web.<your-subdomain>.workers.dev`)
   - **Production branch**: the branch that has `awe-web` (currently `new_me`, or `main` once merged)
   - **Root directory** (under Advanced settings): `awe-web`
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
3. Add **Build variables** (under Settings → Build → Variables and secrets, *not* the Worker's runtime variables). `NEXT_PUBLIC_*` values are baked into the files at build time, so runtime variables have no effect. Use the same public values as `awe-web/.env.local`:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`
   - `NEXT_PUBLIC_SITE_URL` = `https://app.getawe.in`
4. Click **Deploy**. If the first build ran before the variables were added, retry it after adding them.

To try the Worker locally first: `npm run build && npx wrangler dev`.

---

## 5. Attach `app.getawe.in` (and optional `go.getawe.in` redirect)

1. In the `awe-web` Worker → **Settings** → **Domains & Routes** → **Add** → **Custom domain** → enter `app.getawe.in`.
   - Because `getawe.in` DNS is on Cloudflare, it creates the DNS record and issues SSL automatically.
2. *(Optional)* To also redirect `go.getawe.in` (or `web.getawe.in`) to `app.getawe.in`:
   - In DNS, add a proxied `CNAME` for `go` → `app.getawe.in` (orange cloud ON).
   - In **Rules → Redirect Rules**, add a rule matching Hostname `equals go.getawe.in` → Static redirect `https://app.getawe.in` (preserve path, 301).

---

## 6. Allow Google Sign-In on the new domain

1. Open **Firebase Console** (`flow-2538d`) → **Authentication** → **Settings** → **Authorized domains**.
2. Add **`app.getawe.in`** (and **`awe-web.<your-subdomain>.workers.dev`** if you want that address to sign in too).
   - Without this, Google Sign-In fails with `auth/unauthorized-domain`.

---

## 7. Verify live

1. Open `https://app.getawe.in` → sign in with Google.
2. Check **Network** tab on `/`, `/unearth`, and `/atlas`: Firebase Storage photos should load from `/cdn-cgi/image/...` as small `webp`/`avif` files (`Content-Type: image/webp` or `image/avif`).
3. Check a Today's Wonder page: the colored masthead picks up the photo's dominant color instead of the fallback slate/cream.
4. Click into `/unearth`, `/wonder/past`, `/atlas`, and `/collection?id=...` and refresh the browser directly on each URL to confirm every static route loads cleanly.
5. Open a made-up URL like `/nope`: it should show the Awe 404 page, and `/home` should redirect to `/`.
