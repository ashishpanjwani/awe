# Awe landing page

Plain static HTML, served by Firebase Hosting (target `main` in `firebase.json`). No build step and no framework.
Serve the folder over http to try it (`python3 -m http.server` in this folder). Opened straight from disk with
file://, the globe in "Keep the ones that stay with you" won't load.

## Files
- `index.html`: the whole homepage (markup, styles and script in one file).
- `contact.html`, `privacy.html`, `terms.html`, `refunds.html`: the contact and legal pages, sharing `legal.css`.
  They use the homepage's fonts, colours, nav bar and footer. `legal.css` copies those rules from `index.html`,
  and the nav and footer markup is repeated on each page, so change them everywhere at once.
  Browsers cache `legal.css` for an hour, so each page links it as `legal.css?v=N`. Bump `N` on all four pages whenever
  `legal.css` changes. Otherwise returning visitors get the new markup with the old styles.
  Privacy and Terms are ported from `awe-app/lib/screens/privacy_policy_screen.dart` and
  `terms_and_conditions_screen.dart`; keep both copies in step when either changes.
  Cancellation & refunds have their own page (`refunds.html`) and are summarised in Terms,
  section 7 (`terms.html#refunds`); keep the two in step.
- `img/`:
  - the five paintings (`hero`, `wake`, `tell`, `bigger` and `village`, all `.webp`)
  - the deer logo (`awe-logo.webp` on the homepage, `awe-logo.png` on the legal pages, plus `favicon.png` and `apple-touch-icon.png`)
  - the reading deer (`awe-reading.webp`)
  - `land.json`, the dot positions for the globe
  - `og-image.jpg`, the link-preview image (`og:image`, 1200×630): the headline and the reading deer on paper and coral.
    Keep it a JPEG, because some apps don't show WebP previews. When you replace it, bump the `?v=N` on
    `og:image` and `twitter:image` in `index.html`, or apps that already fetched it keep showing the old one.
  - `awe-surprised.webp`, which no page uses at the moment
- `js/three.min.js`: three.js r128, used only for the globe.
- `robots.txt`, `sitemap.xml`, `llms.txt`: for search engines and AI assistants. `robots.txt` keeps `/old/` out of
  search. Add any new page to `sitemap.xml`. `llms.txt` is a plain-text summary of Awe (what it is, pricing,
  sample stories, pages) for AI tools.
- Every page has a `<link rel="canonical">`; `index.html` also has JSON-LD structured data (Organization,
  WebSite, WebApplication with the prices) in its `<head>`.
- `old/`: an old Flutter web build, served at `/old/` by a rewrite in `firebase.json`.
- `awe-landing.html` is excluded from hosting in `firebase.json`.

Fonts come from Google Fonts: Inter Tight and Instrument Serif on the homepage, and the older set on the legal pages.

## Before going live
- **Social preview:** the `og:` and `twitter:` tags in `index.html` point at `https://getawe.in/`. Update them if the domain changes.
- **Prices:** Premium is ₹499 a year and ₹59 a month in India, £17.99 and £2.69 in the UK, €20.99 and
  €3.09 in the eurozone, CHF 16.00 and CHF 2.40 in Switzerland, R$ 104,99 and R$ 14,99 in Brazil, ARS 29.885,05 and ARS 4.470,05 in
  Argentina, 91,99 zł and 13,99 zł in Poland, 249 kr and 37 kr in Norway, 245 kr and 36 kr in Sweden, and $19.99 and $2.99 everywhere else,
  Liechtenstein included (search `index.html` for `const PRICES =`). The visitor's time zone picks the one
  currency shown (`ZONES`); there is no currency switch. These must match Play Console.
  The prices are also written into Terms section 7 (`terms.html` and
  `awe-app/lib/screens/terms_and_conditions_screen.dart`), `refunds.html`, the JSON-LD in `index.html`'s `<head>`
  and `llms.txt`. Change all of them together.
- **Store buttons:** both "Coming soon" blocks (under the statement and in the closing section) are
  `<span class="store off">`, not links. At launch:
  - turn each into `<a class="store" href="STORE_URL">`
  - change "Soon on the / Soon on" to "Download on the / Get it on"
  - remove the "Coming soon" label
  - in `llms.txt`, replace the "coming soon" Android line with the Play Store link, and in the JSON-LD add
    the Play Store URL to the Organization's `sameAs` and an Android `MobileApplication` entry

## Behaviour to keep
- Respects `prefers-reduced-motion`: animations stop and the globe stays still.
- The globe only animates while it's on screen.
- On phones, the three "small thing" cards become a swipeable row.
