# Awe Admin — batch generation, human review, manual publish

> Created: 20 September 2026
> Living document — update the status table as phases land.

**Note on file paths:** Flutter paths are given as `awe-app/…`, their location after the Phase 1
move. Commits made before that move refer to them without the prefix.

## Status

| Phase | What | Status |
|---|---|---|
| 0 | Sync live Firestore rules + indexes into the repo | ✅ Done — `bbfe096` (baseline), `87715d9` (admin rules) |
| 1 | Move Flutter app into `awe-app/` | ✅ Done — `d99b1bc` (move), `9562746` (paths) |
| 2 | Backend: draft queue, batch generation, publish | ✅ Done — `a08d51a` |
| 3 | Close future-wonder leaks in the Flutter app | ✅ Done — `29b082e` |
| 4 | `awe-admin` Next.js app on Vercel | ✅ Built — `546e18f`. Not yet deployed |

---

## Context

Today every daily wonder is generated and published by a machine with no human in the loop.
`generateDailyWonder` ([functions/index.js:29](functions/index.js#L29)) runs on a cron, generates
tomorrow's wonder, and writes it straight to `daily_wonders/{date}` with `status: 'ready'` — which
is the app's publish gate. There is no draft state, no approval step, and no admin surface. The
Firebase Console is the only review tool.

The consequences:

- **Wrong images ship.** `fetchUnsplashImage` ([functions/index.js:280](functions/index.js#L280))
  requests `per_page=1` and takes `results[0]` unconditionally. Nobody ever sees an alternative, and
  nobody can reject a bad match.
- **Mediocre stories ship.** The pipeline gates on *duplication* (`findConflict`,
  `findSemanticConflict`) and *factual verifiability* (`factCheck`), but never on *quality*. A story
  that is unique and true but boring passes every gate.
- **No time to intervene.** Generation happens hours before publication, so even if you wanted to
  check it, there's no window.

**Goal:** an `awe-admin` web app where you press one button, wait while 14 high-quality wonders are
generated into a draft queue, review and refine them at your own pace, then press Publish — which
assigns them to the days after whatever date is currently covered. The editor is a human; nothing
reaches users without approval.

**Explicitly unchanged:** the existing scheduled generator and the client on-demand fallback keep
working exactly as they do now. They need no change because both short-circuit on
`status === 'ready'` ([index.js:48](functions/index.js#L48), [index.js:814](functions/index.js#L814)) —
so while a reviewed runway exists they are silent, and if it ever runs dry they resume as the safety
net. Quality over speed for the new path: it is fine if generating 14 wonders takes ten minutes.

---

## Target repo layout

```
awe/
├── awe-app/            ← Flutter app (moved wholesale)
│   ├── lib/ android/ ios/ web/ assets/
│   ├── pubspec.yaml  analysis_options.yaml  .metadata  .env
├── awe-admin/          ← Next.js admin (new)
├── functions/          ← shared Cloud Functions (stays at root)
├── scripts/            ← one-off admin scripts (new)
├── firebase.json  firestore.rules  firestore.indexes.json  .firebaserc
```

---

## Phase 0 — Prerequisite: reconcile Firestore rules and indexes

**Indexes: verified in sync, nothing to do.** `firebase firestore:indexes --project flow-2538d`
returns exactly what [firestore.indexes.json](firestore.indexes.json) already contains — the two
768-dim vector indexes and no composite indexes. An earlier read of this repo assumed composite
indexes were missing for the app's `status` + `__name__` queries; they are not needed. Firestore
serves conjunctions of equality filters ordered by `__name__` from single-field indexes, which is
why those queries work with nothing declared.

**Rules: still stale, and this is the real blocker.** [firestore.rules](firestore.rules) only covers
`users`, `destinations`, `features`. It has no rule for `daily_wonders`, `wonders`, `collections`, or
`users/{uid}/wonder_state/**`, which the app reads constantly in production — so the deployed rules
must differ from this file.

There is no CLI command that reads deployed rules (`firebase firestore:` exposes indexes, databases
and backups only), and `gcloud` is not installed on this machine. So:

1. Copy the live ruleset from Firebase Console → Firestore Database → Rules for `flow-2538d` into
   [firestore.rules](firestore.rules) verbatim, and commit it as a standalone baseline.
2. Only after that baseline exists, add the `wonder_drafts` admin rules from Phase 2.

Never run `firebase deploy --only firestore:rules` from this repo before step 1 — it would drop
every rule the app depends on and lock it out of its own data. Deploying *indexes* alone
(`--only firestore:indexes`) is safe and additive.

---

## Phase 1 — Move the Flutter app into `awe-app/`

Two commits, so the diff stays reviewable:

**Commit 1 — move only, no content edits.** `git mv` the tracked Flutter paths into `awe-app/`:
`.metadata`, `analysis_options.yaml`, `android/`, `assets/`, `ios/`, `lib/`, `pubspec.yaml`,
`web/`, `README.md`. Also move these untracked-but-required files on disk:
`.env`, `pubspec.lock`, `android/app/google-services.json`, `ios/Runner/GoogleService-Info.plist`,
`android/key.properties`. Delete the regenerable `build/`, `.dart_tool/`, `.flutter-plugins*` from
root rather than moving them.

Stays at root: `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `.firebaserc`,
`functions/`, `.github/`, `.gitignore`, `architecture.md`, `KNOWN_ISSUES.md`, `AWE_PRODUCT_PLAN.md`,
`AWE_ADMIN_PLAN.md`.

**Commit 2 — fix paths.** In [firebase.json](firebase.json):
- `hosting[].public`: `build/web` → `awe-app/build/web`, `build/web_new` → `awe-app/build/web_new`
- `flutter.platforms.android.default.fileOutput` → `awe-app/android/app/google-services.json`
- `flutter.platforms.dart` key → `awe-app/lib/firebase_options.dart`
- `flutter.platforms.ios.default.fileOutput` → `awe-app/ios/Runner/GoogleService-Info.plist`

In [.gitignore](.gitignore), the `lib/.DS_Store` and `ios/.DS_Store` entries need an `awe-app/`
prefix. Everything else already uses `**/` or bare directory names, which git matches at any depth.

Known-safe: `android/key.properties` points at an **absolute** `storeFile` path, so release signing
is unaffected by the move. `.env` is a declared Flutter asset in `pubspec.yaml` and moves with the
app, so `flutter_dotenv` keeps resolving it.

Verify with `cd awe-app && flutter pub get && flutter analyze && flutter build apk --debug`.

---

## Phase 2 — Backend: draft queue, batch generation, publish

All in [functions/index.js](functions/index.js), reusing its existing helpers. The file is already
938 lines; split it into `functions/src/` modules (`generation.js`, `dedupe.js`, `images.js`,
`drafts.js`, `publish.js`) with `index.js` as the export surface, since this roughly doubles it.

### 2a. New collection: `wonder_drafts/{draftId}`

Drafts must live outside `daily_wonders` because a draft has **no date** — the date is assigned at
publish time. `daily_wonders` uses the date as its document ID, so there is nowhere to put a dateless
draft. A separate collection also guarantees zero leakage: every client query filters
`status == 'ready'` on `daily_wonders`, and drafts are simply not in that collection.

Fields: all the Wonder fields the generator already produces (`title`, `subtitle`, `story`,
`curiositySpark`, `category`, `emotion`, `place{}`, `tags[]`, `imageSearchQuery`, `imageUrl`,
`imageAttribution`, `embedding`), plus:

| Field | Purpose |
|---|---|
| `status` | `queued` → `generating` → `review` → `approved` \| `rejected` → `published` \| `failed` |
| `batchId` | groups the 14 drafts from one run |
| `order` | position within the batch; drives publish date assignment, reorderable in the UI |
| `generationLog` | attempts made, conflicts hit, fact-check corrections, critic score + reasons |
| `imageSource` | `unsplash` \| `custom` — so attribution and download-tracking behave correctly |
| `editedFields[]` | which fields were hand-edited, so a later re-roll doesn't clobber them |
| `publishedTo`, `publishedAt` | the `daily_wonders` doc id it became |

Add a 768-dim flat vector index on `wonder_drafts.embedding` to
[firestore.indexes.json](firestore.indexes.json), mirroring the two that already exist.

Rules (appended to the Phase 0 baseline): `wonder_drafts` readable only when an `admins/{uid}`
document exists for the caller, and **not** client-writable at all — every mutation goes through a
callable that checks the same document server-side.

### 2b. Dedupe must see drafts

Otherwise a batch of 14 can duplicate a pending-but-unpublished draft. Extend
`findSemanticConflict`'s collection loop ([index.js:429](functions/index.js#L429)) from
`["daily_wonders", "wonders"]` to include `"wonder_drafts"` (excluding `rejected`), and add an
equivalent structural pass alongside `findConflict` / `findConflictInWonders`
([index.js:358](functions/index.js#L358), [index.js:754](functions/index.js#L754)).

### 2c. Batch generation — Cloud Tasks, one wonder per task

14 wonders at higher quality will exceed any single function's 540s ceiling, so don't try. Use a
Cloud Tasks queue with **`maxConcurrentDispatches: 1`** — sequential execution is not just a
timeout dodge, it's required for correctness: each draft's semantic dedupe must see the drafts
generated before it in the same batch.

- `startDraftBatch` — `onCall`, admin-claim gated. Takes `{ count = 14 }`. Creates
  `wonder_batches/{batchId}` and `count` `wonder_drafts` docs with `status: 'queued'`, then enqueues
  one task per draft. Returns immediately with `batchId`.
- `generateDraftWonder` — `onTaskDispatched`, `timeoutSeconds: 540`, secrets
  `[geminiApiKey, unsplashKey]`. Generates exactly one draft and writes it with `status: 'review'`.
  Cloud Tasks retries on failure; after exhausting retries the draft goes `status: 'failed'` with the
  error, and the UI offers a per-draft retry.
- `wonder_batches/{batchId}` tracks `total`, `completed`, `failed`, `startedAt`, `finishedAt`.

The admin UI subscribes to the batch doc and the drafts with `onSnapshot`, so drafts stream in and
review can start on the first one while the fourteenth is still generating. No polling, no long open
HTTP request.

`generateCollectionWonders` ([index.js:544](functions/index.js#L544)) is the closest existing
template — reuse its in-run `runEmbeddings` pattern for same-batch dedupe as a belt-and-braces check
against Firestore's vector-index lag.

### 2d. Quality gates — the "not Mehhh" requirement

Since latency is explicitly acceptable, spend it:

1. **Stronger model for drafts.** Hoist the hardcoded `"gemini-3.1-flash-lite"` strings
   ([index.js:191](functions/index.js#L191), [index.js:245](functions/index.js#L245),
   [index.js:744](functions/index.js#L744)) into named constants, and point draft generation at the
   stronger tier — `AWE_PRODUCT_PLAN.md` already assumed Flash for fact-checking while the code
   quietly uses Flash Lite for both. Confirm the exact model id against the live Gemini model list
   before flipping; keep the cron path on its current model so nothing regresses.
2. **A critic pass.** After fact-check passes, a separate grounded call scores the draft 1–10 on
   novelty ("would a well-read person already know this?"), specificity, story craft, and title-format
   compliance, returning a score plus concrete reasons. Below threshold → regenerate with the critique
   as an avoid-hint. Store the final score and reasons in `generationLog` so the UI can sort
   worst-first and show *why* something is weak. This is the gate the current pipeline is missing
   entirely.
3. **Raise `maxAttempts` from 3 to 5.** The existing loops silently fall back to the last rejected
   wonder when all attempts fail (`if (!checked) checked = wonder;`,
   [index.js:88](functions/index.js#L88)). In the draft pipeline, do **not** do that — mark the draft
   `failed` instead. Shipping a known-rejected wonder is the exact failure mode being removed.

### 2e. Images

Drop `per_page=1`. Refactor `fetchUnsplashImage` ([index.js:275](functions/index.js#L275)) into
`searchUnsplash(query, perPage)` returning a list of `{url, thumbUrl, attribution, photographer,
downloadLocation}`, with the current single-result behaviour as a thin wrapper so the cron path is
untouched.

For drafts: the generator stores its best guess as `imageUrl`. In the UI the `imageSearchQuery` is
editable and the search re-runnable, returning ~10 results to choose from — a "regenerate image"
button has to show something to pick, so the candidate grid falls out of per-field regeneration.
Plus a **paste-custom-URL** field with hand-written attribution text, setting `imageSource: 'custom'`.

**Unsplash compliance fix:** the download-tracking ping currently fires at fetch time for `results[0]`
([index.js:300](functions/index.js#L300)) — a photo that may never be used. Move it to publish time,
firing only for the photo actually selected.

### 2f. Per-field regeneration

`regenerateDraftField` — `onCall`, admin-gated. Takes `{ draftId, field, instruction? }` where field
is one of `title | subtitle | story | curiositySpark | tags | imageSearchQuery`. Sends the full draft
as context plus a targeted instruction ("give me a different title, Format C, don't reuse these
words"), rewrites only that field, and re-runs dedupe if `title` or `tags` changed. Also
`regenerateDraft` for a full re-roll that keeps the draft's slot in the batch.

### 2g. Publish

`publishDrafts` — `onCall`, admin-gated. Takes `{ draftIds }` in publish order.

1. **Find the runway end.** Query `daily_wonders` where `status == 'ready'`, `orderBy(__name__ desc)`,
   `limit(1)` — the single source of truth for "last day a wonder was generated", regardless of which
   pipeline produced it. Start date = `max(lastCoveredDate + 1, tomorrow)`.
2. **Assign consecutive dates** to the approved drafts in order. Skip any date already `ready` rather
   than overwriting (defensive against a cron run that landed mid-review).
3. **Validate before writing**: non-empty title/subtitle/story/curiositySpark, `lat`/`lon` in range and
   non-zero, category and emotion in the known enums
   ([index.js:122-123](functions/index.js#L122-L123)), `imageUrl` present. Reject the whole batch with
   a per-draft error list if anything fails — no partial publish.
4. **Write** each to `daily_wonders/{date}` with `status: 'ready'`, carrying the embedding across,
   computing `relatedWonderIds` (see the fix in 2h), and firing the Unsplash download ping for the
   selected photo.
5. Mark drafts `published` with `publishedTo`/`publishedAt`.

Do the whole thing in a Firestore transaction or batched write so a mid-publish failure can't leave a
half-scheduled runway.

### 2h. Fix `computeRelatedIds` for future-dated wonders

`computeRelatedIds` ([index.js:317](functions/index.js#L317)) scores the 60 most recent `ready`
wonders by `__name__ desc`. Publishing 14 days ahead means a wonder for day X can get
`relatedWonderIds` pointing at day X+5. The app then fetches those by ID directly
([wonder_service.dart:186](awe-app/lib/services/wonder_service.dart#L186)) and `_parseDoc` only checks
`status == 'ready'` — so a future wonder leaks into the Related row. **Bound the query to document
IDs `<=` the wonder's own date key.**

---

## Phase 3 — Close the future-wonder leaks in the Flutter app

The Wonder Trail already handles this correctly — `startAt([_localDayKey()])` on a descending
document-ID order ([collection_service.dart:131](awe-app/lib/services/collection_service.dart#L131)) and a
`<= localDayKey` bound on the count
([collection_service.dart:158](awe-app/lib/services/collection_service.dart#L158)), and
[past_wonders_screen.dart:96](awe-app/lib/screens/past_wonders_screen.dart#L96) does the same. Two paths do
not, and a 14-day runway makes both reachable:

1. **`_getLatestWonder()`** ([wonder_service.dart:150](awe-app/lib/services/wonder_service.dart#L150)) —
   `orderBy(documentId desc).limit(1)` with no upper bound. This is the fallback when today's read
   fails, and it would return the **furthest-future** wonder, spoiling two weeks of content. Add
   `.where(FieldPath.documentId, isLessThanOrEqualTo: _localDayKey(DateTime.now()))`.
2. **`getRelatedWonders()` fallback query**
   ([wonder_service.dart:195](awe-app/lib/services/wonder_service.dart#L195)) — same missing bound. Add it.

`wonder_map_cubit.dart:52` and `wonder_archive_screen.dart:46` use `whereIn` over IDs the user has
already visited, so they can't surface unseen future content — no change needed.

**These two fixes must ship to users before the first 14-day publish.** That makes an app release a
gate on the rollout.

---

## Phase 4 — `awe-admin` (Next.js on Vercel)

Next.js App Router + TypeScript + Tailwind, deployed to Vercel.

**No service account on Vercel.** The admin app is a Firebase *client*: Google sign-in via Firebase
Auth, direct `onSnapshot` reads of `wonder_drafts` (guarded by the admin-claim rule), and every
mutation through `httpsCallable` into the functions above. Gemini and Unsplash keys stay in Firebase
Secret Manager where they already are, and no privileged credential ever reaches Vercel. Vercel only
needs the public Firebase web config (already in
[awe-app/lib/firebase_options.dart:49-57](awe-app/lib/firebase_options.dart#L49-L57)).

**Admin access:** email/password sign-in, with admin identity held as a document at
`admins/{uid}`. Both are created by hand in the Firebase Console — no service account key, no CLI,
no custom claim. The Firestore rules check the same document with `exists()`, and every callable
awaits a lookup of it server-side rather than trusting the rules alone. The app watches the document
live, so access is granted and revoked instantly; a custom claim would have lingered in an issued
token until it expired.

**Screens:**

| Route | Purpose |
|---|---|
| `/` | Runway: days covered as a tick chart, counters, the **"Generate 14 wonders"** CTA, and the approved queue with dates and a publish confirmation |
| `/batch/[batchId]` | Live queue — drafts stream in as they finish, filterable, score and attempt count as paired numerals, Stop for what hasn't started |
| `/draft/[draftId]` | Reading column with click-to-edit text and a critique rail: scores per axis, the critic's note, every attempt, per-field rewriting |
| `/failed` | Exhausted drafts with their reasons and a retry |

The draft editor renders the story with the same typography as
[daily_wonder_screen.dart](awe-app/lib/screens/daily_wonder_screen.dart) — parchment `#F6F1E9`, DM Serif
Display headings, Source Sans 3 body — so the judgement is on what the reader will actually see, not
raw text in a form. Paragraph breaks (`\n\n`) matter here; the prompt demands 4–6 of them and it
should be obvious at a glance when the model ignored that.

The generation log panel is what makes the reviewer an editor rather than a rubber stamp: how many
attempts it took, what it collided with, what the fact-checker corrected, what the critic marked
down. A wonder that needed four attempts and scored 6/10 deserves a closer read than one that passed
first time at 9/10.

**Deploy:** Vercel project, private by default. The existing Firebase hosting targets `main` and `new`
are both already serving copies of the Flutter web app, so nothing there gets repurposed.

---

## Verification

1. **Repo move**: `cd awe-app && flutter pub get && flutter analyze && flutter build apk --debug`,
   then `flutter build web` and confirm `firebase deploy --only hosting:main` resolves
   `awe-app/build/web`. `git log --follow awe-app/lib/main.dart` should show full history.
2. **Rules sync**: after Phase 0, diff the pulled rules against what the app needs; run the app
   against the emulator with those rules and confirm the daily wonder, trail, collections, and user
   stats all still load.
3. **Batch generation**: trigger `startDraftBatch({count: 2})` from the admin UI against the
   emulator/dev project first. Confirm tasks run strictly one at a time, drafts appear in the UI as
   they complete, and the second draft's dedupe sees the first.
4. **Dedupe across drafts**: generate a batch, then generate another without publishing. No draft in
   batch 2 should duplicate a place, title, or topic from batch 1.
5. **Quality gate**: temporarily set the critic threshold high and confirm drafts are regenerated
   rather than accepted, and that failures land as `status: 'failed'` — never as a silently-accepted
   rejected wonder.
6. **Publish**: with a known last-covered date, publish 3 approved drafts and confirm they land on the
   next 3 consecutive dates in `daily_wonders` with `status: 'ready'`, correct `relatedWonderIds`
   (none pointing at a later date), and drafts marked `published`.
7. **No leakage — the critical check.** With 14 future-dated wonders published, on a device:
   today's wonder is correct; the Wonder Trail shows nothing past today; Related Wonders shows nothing
   past today; and with airplane mode forcing the `_getLatestWonder()` fallback, it returns today or
   earlier — never a future wonder.
8. **Cron self-suppression**: confirm the scheduled `generateDailyWonder` logs
   "Already exists for {date}, skipping" while the runway is full, and resumes generating once it
   empties.

---

## Deliberately out of scope

- Changing or disabling the scheduled generator and the client on-demand fallback. They self-suppress
  while a runway exists and stay as the safety net.
- Moving images to Firebase Storage. Unsplash URLs are hotlinked today; the custom-URL field accepts
  any URL, and Storage can come later if uploads are wanted.
- Other admin capabilities — collections management, user stats, content analytics. The
  draft/review/publish loop lands first; the auth, rules, and app shell built here are what those
  would slot into.

## Known issues worth fixing while in here (small, optional)

- The cron comment says "00:05 UTC" but `schedule: "5 10 * * *"` is 10:05 UTC
  ([index.js:31](functions/index.js#L31)).
- `createdAt` has inconsistent types on `daily_wonders` — `serverTimestamp()` on the claim write,
  ISO string on the ready write. The Flutter side normalises for it
  ([wonder_service.dart:140](awe-app/lib/services/wonder_service.dart#L140)); the admin app will need to too.
- Day-key skew: the Cloud Function uses UTC (`utcDayKey`), Flutter uses device-local
  (`_localDayKey`). Harmless with a 14-day runway, but worth a comment so it isn't rediscovered.
- [awe-app/lib/services/seed_migration_service.dart](awe-app/lib/services/seed_migration_service.dart) is dead code
  whose own header says to delete it after seeding.

---

## What is left to do

Everything below needs either a credential or a deploy, so none of it could
be done from the repo alone.

### 1. Deploy

```bash
# Indexes first — additive and safe on their own.
firebase deploy --only firestore:indexes --project flow-2538d

# Rules: the baseline now matches production, so this is safe.
firebase deploy --only firestore:rules --project flow-2538d

# Functions: 11 new, 5 unchanged.
firebase deploy --only functions --project flow-2538d
```

The vector index on `wonder_drafts.embedding` takes a few minutes to build.
Until it is ready the semantic duplicate check against drafts logs a failure
and is skipped — generation still works, it is just less guarded.

`generateDraftWonder` creates a Cloud Tasks queue on first deploy. If
`startDraftBatch` fails to enqueue, the functions service account is missing
the Cloud Tasks Enqueuer role.

### 2. Grant yourself admin

Entirely in the Firebase Console:

1. **Authentication → Sign-in method** — enable Email/Password if it is not already.
2. **Authentication → Users → Add user** — set an email and password, copy the UID.
3. **Firestore → `admins` → Add document** — document ID is that UID.

The admin app unlocks the moment the document exists.

### 3. Ship the app fix before the first publish

Phase 3 is committed but lives only in the repo. Until a build carrying it
reaches users, publishing a runway would let `_getLatestWonder()` serve a
future wonder to anyone whose read of today's wonder fails. **An app release
gates the first 14-day publish.**

### 4. Deploy awe-admin — optional

`npm run dev` in `awe-admin` is enough for a single operator on their own
machine, and needs no deploy at all.

To host it: Vercel, root directory `awe-admin`, with the six
`NEXT_PUBLIC_FIREBASE_*` variables from `.env.local.example`. Authorised
domains do not apply — that restriction covers OAuth popups, and this app
signs in with email and password.

### Worth doing, not yet done

- **Try a batch of 2 before 14.** `startDraftBatch` takes a count; the UI
  button is hardcoded to 14. Call it with 2 from the console first to watch
  the pipeline end to end cheaply.
- **Nothing has run against real data yet.** Every module was verified by
  loading, static reference checks and a build. The pipeline has not been
  executed against Firestore or Gemini even once.

---

## Open security finding: content collections are writable by any signed-in user

Not introduced by this work — it is in the live ruleset — but worth recording
now that the rules are under version control.

`daily_wonders`, `wonders`, `collections`, `destinations`, `features`,
`daily_facts` and `daily_world_cards` all carry:

```
allow write: if request.auth != null;
```

Any signed-in user of the app — not an admin, any of them — can overwrite or
delete every wonder and every collection. The whole review process this plan
builds is undone if a reader can rewrite a published wonder directly.

Audited what the client actually needs to write:

| Collection | Live client writes |
|---|---|
| `daily_wonders` | `likeCount` (increment), `imageUrl` + `imageAttribution` |
| `wonders` | none — only `seed_migration_service.dart`, which is dead code |
| `collections` | none |
| `destinations`, `features`, `daily_facts`, `daily_world_cards` | none found |

So the rules can be tightened to exactly that without touching app code.
Cloud Functions use the Admin SDK and bypass rules entirely, so generation
and publishing are unaffected:

```
match /daily_wonders/{dateId} {
  allow read: if true;
  allow update: if request.auth != null
    && request.resource.data.diff(resource.data).affectedKeys()
         .hasOnly(['likeCount', 'imageUrl', 'imageAttribution']);
  allow create, delete: if false;
}

match /wonders/{wonderId} {
  allow read: if true;
  allow write: if false;
}
// ...and the same `allow write: if false` for collections, destinations,
// features, daily_facts, daily_world_cards.
```

Deliberately not applied: it is outside the scope of the admin work and
would ship a production rules change that could break a client write path
this audit missed. Worth doing as its own change, with the app exercised
against the emulator first.
