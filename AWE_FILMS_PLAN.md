# Awe Films — a micro-film production workspace

> Created: 21 September 2026
> Living document — update the status table as phases land.
> Companion to [AWE_ADMIN_PLAN.md](AWE_ADMIN_PLAN.md), which covers the wonder review pipeline.

## Status

| Phase | What | Status |
|---|---|---|
| 1 | Data model, rules, indexes | ✅ Done — `e1eaf0b` |
| 2 | Cloud Functions: script + shot generation, editing | ✅ Done — `e1eaf0b`. **Not yet deployed** |
| 3 | Admin app: films list, new film, workspace | ✅ Done — `e10f50d` |
| 4 | Exports: script.txt, captions.srt, shots.csv | ✅ Done — `e10f50d` |

---

## Context

Awe has ~90 published wonders and a working review pipeline, but no presence off the app. The plan
is Instagram Reels and YouTube Shorts: short narrated films built from a wonder's story, assembled
from AI stills and clips.

The production chain is five external tools — Gemini for the script, Midjourney or Flux for stills,
Runway or Kling for motion, ElevenLabs for voice, Freesound for foley, CapCut for assembly. Only the
first is automatable here today, and only Gemini and Unsplash keys exist in this project.

So this builds **the part that can be built well**: a generator that turns a wonder into a complete
production package, and a workspace that makes the manual tools fast. Every prompt one click from
the clipboard, every shot tracked, and exports shaped for the tool that consumes them.

**Decisions taken:**

| | |
|---|---|
| Scope | Generate and organise. No ElevenLabs, Flux or Runway calls. |
| Duration | Per-film, defaulting to 90s |
| Shots | Derived from duration, ~1 per 9–10s, so 90s → 9 shots |
| Assets | Links and status only. Files stay on your machine; Firebase Storage stays off. |

**Two numbers that shape the design.** At documentary pace (~130 wpm) a 90s film is ~195 words of
narration, so the script is a *retelling* of a 300-word wonder, not an expansion. And Runway and
Kling produce 5–10s clips, which is why shot count follows duration rather than being fixed at ten —
ten shots across 150s would force every shot to hold 15 seconds on a 10-second clip.

---

## 1. Data model — `wonder_films/{filmId}`

```
source          { collection, id, title, dateKey? }   which wonder this came from
status          generating | review | in_production | assembled | published | failed
targetSeconds   90
hook            the first-three-seconds line, held as its own field
styleBible      one sentence appended to every image prompt
script          { vo, wordCount, estimatedSeconds }
shots[]         { n, startSeconds, endSeconds, vo, imagePrompt, motionPrompt,
                  audioCue, caption, stillDone, clipDone, stillUrl?, clipUrl?, notes }
audio           { ambientBed, sfx[], musicMood, voiceDirection }
endCard         the closing CTA
postCaption     the Instagram/YouTube post copy, with hashtags
generationLog   attempts, model, word-count reconciliation
```

Two fields are deliberately promoted out of the script:

- **`hook`** — the first three seconds decide retention on both platforms. Buried in a paragraph it
  gets no attention; as its own field it gets judged.
- **`styleBible`** — visual incoherence across separately-generated stills is the single most common
  failure of AI micro-films. One style sentence, generated once and appended verbatim to every image
  prompt, is the practical fix. Editable, and editing it re-applies to all shots.

Rules: `wonder_films` readable only by admins, never client-writable — the same shape as the
`wonder_drafts` rule already in [firestore.rules](firestore.rules). One composite index on
`status` + `createdAt desc`.

---

## 2. Cloud Functions — `functions/src/films.js`, `film_edit.js`

Mirrors the existing `drafts.js` / `draft_edit.js` split. Reuses `requireAdmin`
([functions/src/admin.js](functions/src/admin.js)), `getAI` and `MODEL_QUALITY`
([functions/src/config.js](functions/src/config.js)), `tolerantJsonParse` and `countWords`
([functions/src/util.js](functions/src/util.js)).

**Generation is two passes, not one.** A single call producing a script plus nine shots × four
prompts is a large JSON that comes back rushed and sometimes truncated. Instead:

1. `generateFilmScript` — narration timed to `targetSeconds`, plus hook, style bible, end card and
   post caption. The creative core, judged on its own.
2. `generateFilmShots` — given the script, split it into N shots with timecodes, and per shot
   produce the VO line, image prompt (with the style bible appended), motion prompt, audio cue and
   on-screen caption.

Splitting also means a shot can be regenerated without disturbing the script, and a rewritten script
can re-derive its shots.

`generateFilm` runs both as one callable, 540s timeout, writing status as it goes so a failure
leaves a `failed` record rather than nothing.

Prompt requirements, because these are what separate a usable package from a plausible one:

- **Script**: hook inside three seconds; word count computed from `targetSeconds` at 130 wpm and
  stated as a hard target; present tense; no "imagine if"; ends on the curiosity spark.
- **Image prompts**: subject, composition, lighting, lens and mood — then the style bible verbatim.
  Never a bare noun phrase.
- **Motion prompts**: camera move only, slow, one instruction. Runway and Kling respond to "slow
  push in", not to paragraphs.
- **Captions**: short on-screen text, not the VO line repeated.

Other callables: `regenerateFilmScript`, `regenerateShotField`, `regenerateAllShots`, `updateFilm`,
`updateShot`, `setFilmStatus`, `deleteFilm`. All admin-gated with `await requireAdmin(request)` —
that `await` is load-bearing, since a missing one returns a truthy promise and authorises anyone.

---

## 3. Admin app — `awe-admin`

| Route | What |
|---|---|
| `/films` | Every film: source wonder, duration, status, per-film progress (stills done, clips done) |
| `/films/new` | Pick a source — recent published wonders and approved drafts — set duration, generate |
| `/films/[filmId]` | The workspace |

The workspace, top to bottom: source wonder and status; the hook, alone and prominent; the script,
inline-editable, with word count against target and estimated runtime; the style bible; the shot
list; the audio panel; the post caption; the export bar.

Each shot card carries its timecode, VO line, image prompt, motion prompt, audio cue and caption —
every prompt with a copy button — plus checkboxes for *still done* and *clip done*, optional URLs,
and per-field regeneration with a free-text instruction.

`/films/new` queries `daily_wonders` directly from the browser: those documents are world-readable
under the live rules, so no new callable is needed to list them.

Reuses [Modal](awe-admin/src/components/PublishModal.tsx),
[InlineEdit](awe-admin/src/components/InlineEdit.tsx),
[ui.tsx](awe-admin/src/components/ui.tsx), [Shell](awe-admin/src/components/Shell.tsx), the `call`
wrapper in [api.ts](awe-admin/src/lib/api.ts), and the listener patterns in
[hooks.ts](awe-admin/src/lib/hooks.ts). Sidebar gains a Films item.

---

## 4. Exports — the point of the whole thing

Generated client-side as Blob downloads, no backend:

- **`script.txt`** — narration only, ready to paste into ElevenLabs
- **`captions.srt`** — timed from the shot timecodes, imports straight into CapCut
- **`shots.csv`** — n, timecode, image prompt, motion prompt, audio cue
- **Copy all image prompts** — newline-separated, for batch pasting

---

## Verification

1. **Generate one film** from a known published wonder at 90s. Confirm 9 shots, timecodes covering
   0–90s with no gaps, script within ±10% of 195 words, style bible present verbatim in every image
   prompt.
2. **Check the hook** is genuinely a hook — a concrete image or claim, not a throat-clear.
3. **Regenerate one shot's image prompt**; confirm nothing else changed.
4. **Rewrite the script**, re-derive shots, confirm timecodes and word counts recompute.
5. **Edit the style bible**; confirm it re-applies to every image prompt.
6. **Import `captions.srt` into CapCut** — the real test of the export, and the most likely place for
   a format error.
7. **Take one film all the way through** — one still, one clip, one voiceover — before generating a
   second. One end-to-end pass teaches more about the prompts than any amount of reading them.
8. **Confirm `wonder_films` is unreadable** when signed in as a non-admin.

---

## Deliberately not in this

- **ElevenLabs, Flux, Runway and Kling API calls.** The per-shot structure is designed so each can
  slot in later against a single shot without reshaping anything. ElevenLabs is the one worth doing
  next: simple API, low cost, removes the most tedious step.
- **Firebase Storage.** Provisioned in this project but unused, and not needed while assembly
  happens locally.
- **CapCut automation and posting to Instagram or YouTube.** Both platforms have publishing APIs;
  both are their own project.

## Worth saying plainly

A 90-second target is a starting guess, not a finding. The only way to know what works for Awe is to
ship a few and read retention. Duration is per-film precisely so that is cheap to test.

---

## To deploy

```bash
cd /Users/ashish/development/nonapzone/awe
firebase deploy --only firestore:indexes --project flow-2538d
firebase deploy --only firestore:rules --project flow-2538d
firebase deploy --only functions --project flow-2538d
```

Nine new functions: `generateFilm`, `updateFilm`, `updateShot`, `retimeShots`, `setFilmStatus`,
`deleteFilm`, `regenerateFilmScript`, `regenerateAllShots`, `regenerateShotField`.

The admin app needs no deploy for local use — `npm run dev` in `awe-admin` picks the routes up.
