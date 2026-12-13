---
name: "Awe Editorial Broadsheet"
description: "Tactile, print-inspired literary broadsheet design system for Awe, pairing warm parchment surfaces with condensed black headlines and generous serif reading prose."
---

## Overview

Awe is a daily editorial discovery publication ("One true, little-known story about the world, every day"). The design system channels the tactile authority of a print literary broadsheet—akin to *Aeon*, *Monocle*, and *The New York Times Magazine*—built for unhurried morning reading on desktop.

- **Style:** Minimalist Editorial Broadsheet. Generous parchment whitespace, hairline editorial rules, crisp asymmetry, and zero SaaS dashboard chrome.
- **Theme Polarity:** Light-only. Reading screens always render on warm parchment (`#F6F1E9`)—never dark mode.
- **Emotional Tone:** Quietly wondrous, scholarly yet intimate, grounded in place and physical print craft.

## Colors

Warm archival paper tones form the canvas, anchored by deep charcoal ink and punctuated by editorial color-blocked mastheads sampled from photography.

- **Parchment & Paper:** `canvas` (`#F6F1E9`) is the primary reading ground; `surface-warm` (`#ECE3D4`) provides subtle tonal warmth; `surface-card` (`#FFFFFF`) elevates interactive reflection cards; `border-hairline` (`#E6DCCB`) draws crisp 1px structural rules.
- **Ink Hierarchy:** `ink-primary` (`#211D18`) for headlines and primary UI; `ink-body` (`#33302A`) for longform reading prose; `ink-muted` (`#6F6252`) for mono metadata, coordinates, and attributions.
- **Editorial Accents:** `coral` (`#FF6B4A`) is reserved strictly for solid primary button fills and the active navigation indicator rule; `coral-deep` (`#B8391B`) handles small uppercase eyebrows and text links; `slate` (`#1D4257`) with `on-slate` (`#EBF3F7`) and `slate-tint` (`#E9F1F4`) anchors the Yakushima masthead and callout; `gold` (`#A9761F`) serves subtle editorial accents.
- **Related Card Mastheads:** `terracotta` (`#6E2E1E`), `moss` (`#2D4230`), and `umber` (`#4A3525`) provide high-contrast color-blocked strips for related story cards, each paired with warm cream `#F6F1E9` text.

```yaml
colors:
  primary: "#1D4257"
  on-primary: "#EBF3F7"
  canvas: "#F6F1E9"
  on-canvas: "#211D18"
  surface-warm: "#ECE3D4"
  on-surface-warm: "#211D18"
  surface-card: "#FFFFFF"
  on-surface-card: "#211D18"
  border-hairline: "#E6DCCB"
  ink-primary: "#211D18"
  ink-body: "#33302A"
  ink-muted: "#6F6252"
  coral: "#FF6B4A"
  on-coral: "#211D18"
  coral-deep: "#B8391B"
  slate: "#1D4257"
  on-slate: "#EBF3F7"
  slate-tint: "#E9F1F4"
  on-slate-tint: "#1D4257"
  gold: "#A9761F"
  terracotta: "#6E2E1E"
  on-terracotta: "#F6F1E9"
  moss: "#2D4230"
  on-moss: "#F6F1E9"
  umber: "#4A3525"
  on-umber: "#F6F1E9"
```

## Typography

A five-voice editorial typographic system hosted on Google Fonts:

- **Display & Headlines (`Barlow Condensed` — substituting for `Big Shoulders Display`):** Weight 900 (Black), ALL CAPS, compressed `0.88` line-height for dramatic broadsheet mastheads and section headers.
- **Longform Prose (`Newsreader`):** 19px with `1.75` line-height for effortless, book-like sustained reading, plus `Newsreader` semibold for the "Awe" wordmark.
- **Subtitles & Quotes (`DM Serif Display`):** Italicized for lyrical deck copy and personal reflections.
- **UI Controls (`Source Sans 3`):** Clean, legible semibold for buttons, chips, and callout body text.
- **Metadata & Eyebrows (`IBM Plex Mono`):** 11px uppercase with wide letter-spacing for dates, coordinates, tags, and photo attributions.

```yaml
typography:
  display-hero:
    fontFamily: "Barlow Condensed"
    fontSize: 68px
    fontWeight: 900
    lineHeight: 0.88
    letterSpacing: -0.02em
  display-hero-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 32px
    fontWeight: 900
    lineHeight: 0.9
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 36px
    fontWeight: 900
    lineHeight: 0.88
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 28px
    fontWeight: 900
    lineHeight: 0.92
    letterSpacing: -0.01em
  headline-md:
    fontFamily: "Barlow Condensed"
    fontSize: 26px
    fontWeight: 900
    lineHeight: 0.92
    letterSpacing: 0em
  headline-sm:
    fontFamily: "Barlow Condensed"
    fontSize: 20px
    fontWeight: 900
    lineHeight: 1
    letterSpacing: 0.02em
  wordmark-lg:
    fontFamily: "Newsreader"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.02em
  subtitle-italic:
    fontFamily: "DM Serif Display"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-story:
    fontFamily: "Newsreader"
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.75
    letterSpacing: 0em
  body-md:
    fontFamily: "Source Sans 3"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: "Source Sans 3"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0.01em
  mono-meta:
    fontFamily: "IBM Plex Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.12em
```

## Layout & Spacing

Desktop-first broadsheet layout (`1440px` reference viewport) built on generous horizontal margins and two nested editorial containers:

- **Top Navigation Bar:** Full-bleed flush header on `canvas` (`#F6F1E9`) with a 1px `border-hairline` bottom rule.
- **Hero Spread:** Centered `1280px` max-width asymmetric 2-column grid (`58%` photography / `42%` color-blocked masthead).
- **Reading Body & Sidebar:** Centered `1160px` max-width 2-column magazine spread (`65ch` prose column paired with a `320px` sticky margin sidebar).
- **Related Wonders Shelf:** Centered `1280px` max-width 3-column grid separated from the reading body by a 2px `ink-primary` (`#211D18`) editorial rule.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section-md: 48px
  section-lg: 64px
  page-margin: 40px
```

## Elevation & Depth

Flat, tactile print hierarchy. Depth is communicated through paper-tone shifts (`canvas` → `surface-warm` / `surface-card`), 1px `border-hairline` rules, and 2px `ink-primary` section dividers rather than drop shadows. No heavy shadows, no glassmorphism on reading cards (only a subtle frosted dark pill over hero photography).

## Shapes

Sharp editorial edges with restrained, intentional corner radii:
- Hero spread and related wonder cards use subtle `4px` (`sm`) or `8px` (`DEFAULT`) editorial corners.
- Reflection card and sidebar callout use `16px` (`lg`) soft paper corners.
- Interactive buttons, mood chips, and category tags use full pill radii (`9999px`).

```yaml
rounded:
  none: 0px
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Quiet, physical, and unhurried—like turning a heavy paper page. Interactive chips and buttons respond crisply within `120ms`, while hover states on editorial cards ease smoothly without layout shift.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Literary, observant, wonder-struck without hyperbole. Avoids SaaS jargon, clickbait, or exclamation-heavy travel copy.
- **Headlines & Eyebrows:** Display headlines and mono metadata are uppercase; subtitles and story prose use sentence case.
- **Dates & Coordinates:** Written in full editorial broadsheet format (`13 DECEMBER 2026`, `30.35°N, 130.52°E`).
- **Action Labels:** Intimate, reflective verbs (`Keep it`, `Share`) rather than generic form labels (`Submit`, `Save`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
