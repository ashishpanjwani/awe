# Putting awe-web live

awe-web is a Next.js app, so it needs a host that runs Node (not static
Firebase Hosting like awe-landing). The plan is Vercel, served at
`app.getawe.in`, with the landing page's "Read today's story" button
pointing at `https://app.getawe.in/start`.

## 1. Get the code onto GitHub

Vercel deploys from a Git repo. Commit `awe-web/` (and the awe-landing
change) and push. `.env.local` is git-ignored, so no keys go up.

## 2. Create the Vercel project

vercel.com → Add New → Project → import the `awe` repo.

- **Root Directory: `awe-web`** (the repo also holds the Flutter app,
  admin and functions). Framework is detected as Next.js.
- Environment variables (same values as `awe-web/.env.local`; they are
  public identifiers, not secrets):
  - `NEXT_PUBLIC_FIREBASE_API_KEY`
  - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
  - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
  - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
  - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
  - `NEXT_PUBLIC_FIREBASE_APP_ID`
  - `NEXT_PUBLIC_SITE_URL` = `https://app.getawe.in`
- Deploy. You get a `*.vercel.app` address straight away.

## 3. Connect app.getawe.in

- Vercel project → Settings → Domains → add `app.getawe.in`.
- At the DNS provider for getawe.in, add the record Vercel shows,
  normally CNAME `app` → `cname.vercel-dns.com`. HTTPS is automatic.

## 4. Allow sign-in from the new address

Firebase Console → Authentication → Settings → Authorized domains → add
`app.getawe.in` (and the `*.vercel.app` address if testing there).
Without it Google sign-in fails with "unauthorized domain".

## 5. Republish the landing page

```bash
firebase deploy --only hosting:main --project flow-2538d
```

## 6. Test

getawe.in → "Read today's story" → sign in → the globe opens on today's
story. Also open the link from inside Instagram to check the "Copy link"
screen.

## Worth knowing

- Vercel's free Hobby plan is for non-commercial use. Once Premium is
  sold, move to Pro ($20/month), or host on Firebase App Hosting instead
  (runs Next.js; the project is already on Blaze).
- After setup, every push to the connected branch redeploys.
- Premium can't currently be bought anywhere (Play-only, app unreleased):
  decide whether to hide prices/locks on web or add a web checkout.
