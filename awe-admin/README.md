# Awe Admin

Generate, review and publish daily wonders. Replaces the fully automated
pipeline with a human editor: a batch is generated on demand, reviewed at
whatever pace suits, and published only when you say so.

See [`../AWE_ADMIN_PLAN.md`](../AWE_ADMIN_PLAN.md) for the design and the
reasoning behind it.

## Running locally

```bash
npm install
cp .env.local.example .env.local   # fill in from the Firebase Console
npm run dev
```

The values in `.env.local` are the Firebase **web** config for `flow-2538d`.
They are public identifiers compiled into the browser bundle by design — not
secrets. The Gemini and Unsplash keys stay in Firebase Secret Manager and are
never needed here.

## Access

Sign-in is email and password via Firebase Auth. There is no sign-up screen
by design — this app has exactly as many users as you give it.

Two steps, both in the Firebase Console, no CLI and no service account key:

1. **Authentication → Users → Add user.** Set an email and password, then
   copy the UID it generates.
2. **Firestore → `admins` collection → Add document**, using that UID as the
   document ID. Any field will do; `email` is useful for knowing whose it is.

The app watches that document live, so it unlocks the instant you create it —
no signing out and back in. Deleting the document locks the session out just
as fast, which a custom claim could not do until the token expired.

Email/password rather than Google sign-in is a deliberate trade: it means no
OAuth popup, and no need to register a domain under Authentication →
Settings → Authorised domains when deploying. The cost is that a password
protects the publish button instead of your Google 2FA, so make it a good one.

## How it fits together

This app holds no privileged credentials. It reads `wonder_drafts` over a live
Firestore listener (guarded by the admin rule) and performs every mutation
through a callable Cloud Function that re-checks `admins/{uid}`
server-side. The generation itself runs in `functions/`, on a Cloud Tasks queue with a
concurrency of one — sequential so each draft's duplicate check can see the
drafts generated before it.

| Route | What it does |
|---|---|
| `/` | Runway: days of reviewed content left, and the Generate button |
| `/batch/[batchId]` | Live queue — drafts appear as each finishes generating |
| `/draft/[draftId]` | Reader preview, inline editing, per-field regeneration, image picker, generation log |
| `/publish` | Pick approved drafts, preview the dates they'll land on, publish |

Nothing in `wonder_drafts` is reachable by the Flutter app. Publishing copies
a draft into `daily_wonders/{date}` with `status: 'ready'`, which is the only
thing the app ever reads.
