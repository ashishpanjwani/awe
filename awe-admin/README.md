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

Sign-in is Google via Firebase Auth, and every screen requires an
`admin: true` custom claim. Grant it from the repo root:

```bash
GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json \
  node scripts/set-admin.js you@example.com
```

Then sign out and back in so the ID token picks up the new claim.
`--revoke` takes it away, `--list` shows who has it.

## How it fits together

This app holds no privileged credentials. It reads `wonder_drafts` over a live
Firestore listener (guarded by the admin rule) and performs every mutation
through a callable Cloud Function that re-checks the claim server-side. The
generation itself runs in `functions/`, on a Cloud Tasks queue with a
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
