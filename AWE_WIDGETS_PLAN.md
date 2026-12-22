# Awe Widgets — today's wonder on the home screen

> Created: 22 December 2026
> Living document — update the status table as phases land.
> Designs: [Awe home screen widgets](https://claude.ai/artifact/EfXd9Yzkugrj8ZuYz5deHX) (design canvas, three directions × three sizes).

## Status

| Phase | What | Platform | Status |
|---|---|---|---|
| 1 | **A · Masthead**, small (2×2) and medium (4×2), two picker entries | Android | Built, tried on the API 35 emulator. Not yet on a real phone or in a release build |
| 2 | A · Masthead, large (photo on top, subtitle) | Android | Planned |
| 3 | **B · Guess first**, small (2×2) and medium (4×2), tap to reveal | Android | Built, tried on the API 35 emulator. Large (the quiz) still planned |
| 4 | **C · Paper**, title plus this week's story colours and streak | Android | Planned |
| 5 | A, B and C on iOS (WidgetKit) | iOS | Planned |

---

## Context

Awe is one story a day. A widget puts that day's story where the reader already looks, so the
habit doesn't depend on a notification being opened. Android ships first because that's where the
app is live. iOS follows once the Android widgets have settled, and the data contract below is
shaped so both platforms read the same thing.

**Decisions taken:**

| | |
|---|---|
| First widget | A · Masthead, small and medium |
| Platform order | Android now, iOS next |
| Colour | Taken from the story's photo, exactly as on the story screen (`StoryColors`) |
| Tap | Opens the app on today's story. No in-widget actions in phase 1. |
| Refresh | The widget fetches the day's story on its own. It doesn't need the app to be opened. |

---

## The three directions

All three show the same day's story. They differ in what they ask of the reader.

### A · Masthead

The story screen, small. The title block in the story's own colour: date, title in Big Shoulders,
the short cream rule, then place. Nothing is laid over the photo, as on the story screen.

| Size | Content |
|---|---|
| Small (2×2) | Colour block only: date, title, rule, country |
| Medium (4×2) | Photo on the left, colour block on the right: full date, title, rule, place · country |
| Large (4×4) | Photo on top, block below: full date, title, subtitle, rule, place · country, coordinates |

### B · Guess first

The coordinates come first and the place comes second, so the widget hands the reader a small
puzzle before the story. Ink background (`#1B1A17`), paper text, deer coral (`#FB5E3C`) accents
from the onboarding.

| Size | Content |
|---|---|
| Small | "Where in the world?", the coordinates, "Tap to find out". Tapping reveals country and title. |
| Medium | The same, with a line-drawn globe and today's dot |
| Large | Globe and coordinates, then "Which country is today's story from?" with three choices |

**Built (small and medium, Android).** Two picker entries, "Where in the world?" (2×2) and
"Where in the world? On a globe" (4×2). The first tap is a broadcast to `GuessWidgetProvider`,
which records the day as revealed (`revealedDateKey`) and redraws every Guess first widget with
the country and title; a tap on a revealed widget opens the app. The reveal lasts for that story's
day. A story without coordinates has nothing to guess and shows revealed. The globe is centred on
the story's own meridian, so it gives away the hemisphere and latitude, not the longitude. Pickers
never show the answer: the live previews and the bundled samples are always the question.
Coordinates reach the widget from the app (`lat`, `lon` on the channel) and from the widget's own
fetch (`place.lat`, `place.lon`).

Needs (large): a tap that changes the widget in place, not only one that opens the app. Three choices per
day: today's country and two others. The distractors should come from the server, generated with
the wonder (`guessChoices` on `daily_wonders/{date}`), so they're plausible for the region and
the same for every reader. Picking at random on the device can't promise that.

### C · Paper

Cream and type, no photo. Today's title in the story colour, and this week as seven swatches, each
in that day's story colour. A missed day is a dashed outline. The streak ("4 days in a row") sits
beside it.

Needs: the reader's last seven days (read or not) and each of those days' story colours. That data
only changes when the reader opens the app, apart from the day rolling over, so the app pushes it
to the widget whenever it changes, and the widget only redraws today's empty slot at midnight.

---

## Shared data contract

What every widget needs for a day, whatever the platform:

```
dateKey        "2026-12-22"        the daily_wonders doc id, the reader's local date
title          "Waitomo Glowworm Caves"
subtitle       "The stars on this cave ceiling are hungry."   (A large)
placeName      "Waitomo Glowworm Caves"
country        "New Zealand"
lat, lon       -38.2609, 175.1036                              (A large, B)
imageUrl       Firebase Storage URL                            (A medium, A large)
block, cream   ARGB ints from StoryColors                      (A, C)
guessChoices   ["New Zealand", "Chile", "Norway"]              (B, server, later)
```

**Where it comes from.** The scheduled function writes each day's story a day early
(`generateDailyWonder` at 10:05 UTC writes *tomorrow's* key), so by the reader's local midnight
`daily_wonders/{dateKey}` is normally already `ready`. The widget reads it on the same terms as
`WonderService._parseDoc`: `status == "ready"` and a non-empty title.

**`daily_wonders` won't stay world-readable**, so the widget never reads it anonymously. It
reads through the native Firebase SDK the app already ships, which carries the app's own sign-in,
so it gets exactly the access the app has under whatever rules replace the public read. Two
consequences to keep in mind when the rules change:

- **Signed-out readers.** If the new rules need a signed-in user, the app itself needs a way in
  for signed-out readers (anonymous auth, or a callable function). Whatever the app uses, the
  widget's background read uses too.
- **App Check.** If App Check is turned on, the Android side must register its App Check provider
  natively as well, or the widget's own refresh is refused. It would then only update when the
  app is opened.

When the widget's read is refused for any reason, it keeps the last story the app gave it.

**If today's doc isn't ready**, the widget keeps showing the last story it drew, with that story's
own date. It never shows today's date on yesterday's story, and it never calls the generation
function. Generating a story stays the job of the app and the scheduler.

**Colour.** The app works out `StoryColors` from the photo before the story screen shows. The
widget should match it exactly, so:

1. When the app loads today's wonder, it sends the widget that wonder's `block` and `cream`
   (`WonderCubit.loadTodayWonder` → platform channel). Those exact values win.
2. When the widget fetches a day the app hasn't opened, it works the colours out itself from the
   photo, using a port of `StoryColors.fromDominant` and `dominantColorOf` (same 24×24 sample
   grid, same contrast floor). The port is tested against the Dart output for fixed inputs so the
   two can't drift apart.

---

## Android

**Rendering.** Android widgets (RemoteViews, and Glance on top of them) can't use a font file, so
Big Shoulders and IBM Plex Mono can't be set on a TextView. The widget therefore draws itself into
a bitmap with `Canvas` at the widget's real size, using TTFs bundled in
`android/app/src/main/assets/fonts/` (the same Google Fonts files the app downloads at runtime,
OFL-licensed). One `ImageView` shows it, with the title and place as its content description for
TalkBack. Corners: Android 12+ clips to the system widget radius; older versions get rounded
corners drawn into the bitmap.

**Sizes.** Two entries in the picker, both drawn by the same code: **Today's wonder** (2×2, the
colour block) and **Today's wonder, with photo** (4×2, photo on the left). 4×2 is Android's
standard medium size. Both are resizable, and the renderer picks the layout from the real shape:
under a 4×2 shape it draws the small layout. The two kinds share the saved story and the jobs,
which stop only when neither is left on the home screen. Phase 2 adds the
tall layout at 4×4. This is how Android launchers expect widgets to behave, and the reader picks
one "Awe · Today's wonder" widget, not three.

**Picker previews.** On Android 15+ the picker shows today's own story in both entries, drawn by
the renderer at the design's sizes (2×2 at 170 × 170 dp, 4×2 at 364 × 170 dp for both styles; launcher grids vary,
and the placed widget fills whatever cells it gets) and sent
with `setWidgetPreview` (`TodayWidgetPreview.kt`) whenever the story or its colour changes. The
system allows only a couple an hour per widget, so a refused preview is retried on the next run.
The previews need the photo, so on 15+ the app fetches it after opening the day's story even when
no widget is placed. Earlier versions show bundled samples drawn by the same renderer
(`res/drawable-nodpi/today_widget_preview.png` and `today_widget_wide_preview.png`: The Richat
Structure, dated "TODAY"). Preview layouts scale to fit, never stretch. To redraw the samples
after a design change, render them with `TodayWidgetRenderer.render(…, dateLabel = "TODAY")` on a
device (170 × 170 and 364 × 170) and replace the PNGs.

**In the app.** Settings has a "Home screen widgets" card (Android only; design: the "In Settings"
board on the canvas). A switch picks the style, Today's wonder or Where in the world?, and the
card shows that style's 2×2 and 4×2, drawn from today's story by the widgets' own renderers.
Under each preview is a pill button, "Add small" or "Add wide", which opens the system's "Add to
home screen" dialog (`requestPinAppWidget`; apps can't open the launcher's own picker); once that
widget is on the home screen it reads "Added". Launchers that don't take add requests get
"Long-press your home screen, then tap Widgets." The card reads again when the app comes back and
says when a widget was added. Until today's photo is on the device the Masthead previews are the
bundled samples (`TodayWidgetSettings.kt`, channel methods `widgetState` and `requestAdd`).

**Refresh.**

| When | What |
|---|---|
| Widget added, resized, or device reboots | Redraw from the saved story; fetch if it's stale |
| App loads today's wonder | The app pushes the story and its exact colours; the widget redraws at once |
| Just after the reader's local midnight | WorkManager one-off job: fetch the new day, redraw, schedule the next midnight |
| Every 6 hours | WorkManager periodic job as a safety net (network was down at midnight, etc.) |

The photo is downloaded once per day, cropped to the widget's shape, and cached on disk next to the
saved story. All network work runs in WorkManager, never in the broadcast receiver.

**Files.**

```
android/app/src/main/kotlin/com/feelsgood/awe/widget/
  TodayWidgetProvider.kt     AppWidgetProviders (2×2, and TodayWideWidgetProvider at 4×2):
                             draw on update/resize, schedule work
  TodayWidgetRenderer.kt     Canvas drawing for each layout
  TodayWidgetRepository.kt   SharedPreferences store, Firestore fetch (native SDK), photo cache
  TodayWidgetWorker.kt       WorkManager jobs (midnight + periodic)
  TodayWidgetPreview.kt      Live picker preview of today (Android 15+)
  TodayWidgetSettings.kt     Settings card: today's previews, "Add to home screen"
  GuessWidgetProvider.kt     Guess first (2×2, and GuessWideWidgetProvider at 4×2): tap to reveal
  GuessWidgetRenderer.kt     Canvas drawing for Guess first, with the line globe
  WidgetCanvas.kt            Shared fonts, scaled bitmap, rounded corners
  StoryColors.kt             port of lib/widgets/story_colors.dart
android/app/src/main/res/xml/today_widget_info.xml        2×2
android/app/src/main/res/xml/today_widget_wide_info.xml   4×2
android/app/src/main/res/xml/guess_widget_info.xml        Guess first 2×2
android/app/src/main/res/xml/guess_widget_wide_info.xml   Guess first 4×2
android/app/src/main/res/layout/today_widget.xml
lib/services/home_widget_service.dart   MethodChannel "awe/home_widget"
```

---

## iOS (phase 5)

WidgetKit with SwiftUI. Unlike Android, iOS widgets can use bundled fonts, so the layouts are
plain SwiftUI views, not bitmaps.

- **Extension:** a Widget Extension target with `supportedFamilies` small, medium and large. Each
  direction is its own `Widget` in one `WidgetBundle`.
- **Shared data:** an App Group (`group.com.feelsgood.awe`). The app writes the same contract as
  JSON to the group's `UserDefaults`, and the photo to the group container.
- **Timeline:** the provider reads the shared story and returns a timeline whose next entry is the
  reader's local midnight. To fetch a new day by itself, the extension needs Firebase too
  (FirebaseCore and Firestore in the extension target, sharing the app's sign-in through a
  shared keychain access group). Until then, iOS widgets update when the app is opened.
- **Colour:** the same rule as Android, with a Swift port of `StoryColors` tested against the same
  fixed inputs.
- **B on iOS:** tap to reveal and the quiz need iOS 17 interactive widgets (`Button` with an
  `AppIntent`). On iOS 16 the widget falls back to opening the app.
- **Deep link:** `widgetURL` opens the app on today's story.

---

## Open questions

- **A large:** the designs leave the subtitle out. The real data has one ("The stars on this cave
  ceiling are hungry.") and the story screen shows it in DM Serif Display. It likely belongs in
  the large size.
- **B distractors:** confirm they're generated with the wonder (a function change) before phase 3.
- **C streak:** a signed-out reader has no streak (the Me tab asks them to sign in). Decide whether
  C shows the week's colours alone for them or asks them to sign in.
- **Premium:** is any direction Premium-only? Nothing here assumes so.
