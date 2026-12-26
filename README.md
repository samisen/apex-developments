# Apex Developments — Bali villas

The website of a developer of tailor-made villas in Bali, in English, French and
Turkish, with a villa editor, a map of the island, yield calculators and the
team's own admin panel.

> We are not simply building villas. We are creating a way to own, experience
> and benefit from Bali.

Angular 22 (standalone, zoneless, signals) · Ant Design via ng-zorro-antd 22 ·
light and dark theme · mobile first · ready for Cloudflare Pages.

## Running it

```bash
nvm use            # Node 26, see .nvmrc
npm ci
npm start          # http://localhost:4200, panel at /admin
```

Before launch the site opens behind an access code, and the panel has a password
of its own. For this computer, set them with:

```bash
npm run password            # the site's access code
npm run password -- admin   # the local admin panel
```

They ask without showing what is typed and write to `.env`, which git ignores.
**Choose new ones before publishing**: the ones used when `.env` is missing are in
`scripts/gate-key.mjs`, for anyone with the code to read. A Cloudflare build
refuses to run on them.

`npm run build` writes the finished site to `dist/`, and `npm run check:server`
type-checks the server code.

> **`Could not resolve "./gate-key"`** means `src/app/core/gate-key.ts` has not been
> generated. It is derived from the access code at build time and deliberately not
> committed, so `npm install`, `npm start` and `npm run build` all generate it — but
> `ng serve` and `ng build` run directly skip npm's hooks and will not. Either use the
> npm scripts, or run `npm run gate:key` once.

> **If a page renders as header + footer with nothing between them**, the dev
> server's dependency pre-bundle has gone stale — Vite logs "Re-optimizing
> dependencies" and the lazy route chunk 404s. `angular.json` now excludes
> `ng-zorro-antd` from pre-bundling (`serve.options.prebundle.exclude`), which
> removes the trigger, but if you ever see it: stop `npm start` and start it again.

## Pages

The funnel: why the island, then why the numbers, then what is open, then design
one. Every page ends in the same two actions — write to us, or message us on
WhatsApp (a floating button follows the visitor down every page).

Menu: **Why Bali · The Opportunity · Projects · Design Your Villa · How We Build**,
with **Start a Conversation** as the header CTA. Insights is reached from Why Bali,
from The Opportunity's related reading and from the footer — the bar stays short.

| Route | What it is |
| --- | --- |
| `/` | Short by design: hero, the two values, two doors into the story, the map with featured projects, the configurator teaser, final CTA |
| `/why-bali` | The lifestyle and tourism story, the 2025 arrivals data, the six draws, the island area by area |
| `/opportunity` | The 12–22% indicative gross yield module, the short-term hospitality model, the global comparison chart, and the methodology behind every figure |
| `/projects` · `/projects/:slug` | An interactive map of Bali (markers sized by project count) that filters the grid. Each project page carries gallery, walkthrough video, fact bar, construction timeline and an interactive yield model |
| `/design-your-villa` | **The editor** — see below |
| `/how-we-build` | The six steps in depth, the budget breakdown, what operations does after handover with a sample owner statement, our principles, the four common failure modes, and the FAQ |
| `/insights` · `/insights/:slug` | Ten investor-education and lifestyle articles across the brief's five categories |
| `/contact` | Three fields to start; budget, timeline and country are folded behind an optional disclosure |

`/areas`, `/about`, `/operations`, `/management` and `/how-it-works` redirect into
the pages that absorbed them.

## The villa editor

`/design-your-villa` sits in the normal page layout — the site's container,
header and footer — with the editor as a boxed panel inside it. A **full screen**
button in the toolbar lifts that panel to a fixed overlay above the site chrome
(and asks for the real Fullscreen API where the browser allows it); Esc returns.

The configuration sits on the left and the drawing fills the rest. A
**Simple / Advanced** switch at the top of the panel decides how much is on
show: Simple keeps it to the seven decisions that move the budget most, and
Advanced adds room-by-room areas, architectural style and options.

The drawing is plain inline SVG, laid out **in metres**, so every area it reports
is measured off the geometry rather than estimated beside it. It carries the
things that make a plan readable: dimension lines with measurements, poché walls,
door swings, a hatched pool, a 1 m grid, a scale bar, a north arrow and a title
block. Two floors share one sheet, and an upper floor draws over a faint outline
of the floor below.

**100% fits the sheet to the canvas on both axes**, measured with a
`ResizeObserver` so it follows the panel, the window and full screen. Fitting on
width alone made the drawing overrun its own height on a wide canvas, which read
as "too zoomed". Zoom runs 50%–300% from there.

**Room areas are editable.** `RoomSizes` in `core/villa-config.ts` drives the
layout: set the master at 30 m² and the row grows, the building grows, the
footprint grows and the budget follows. Where the two wings have to reconcile
their heights the living room absorbs the slack, so the panel shows the area the
drawing actually gives you next to the one you asked for.

**Site coverage follows Bali's KDB rule**: at most 50% of the plot may be roofed,
and the pool, deck and carport are open structures that do not count towards it
(`COVERAGE_LIMIT_PCT`). The editor shows footprint against the allowance at all
times and flags going over.

**Sending it takes two fields.** The toolbar's *Send to the team* opens a drawer
with the configuration already written up as a brief, a name/email form, and a
WhatsApp hand-off that carries the same summary in the message body.

## The map

`core/bali-geo.ts` holds Bali's coastline, projected once from the Indonesian
province boundary (BAKOSURTANAL 1:250,000 via the indonesia-geojson dataset)
with a latitude-corrected equirectangular projection, then simplified. Area
markers are placed from real coordinates, so Uluwatu sits on the Bukit and the
airport sits on the isthmus.

Marker area tracks the project count (`13 + sqrt(count) * 7`), so two projects
do not look like four. Hovering shows an area's numbers; selecting one filters
the project list. On a phone the map pans instead of shrinking, because Canggu,
Pererenan and Seminyak are a few kilometres apart on a 150 km island.

## Financial messaging

The brief is strict about this, so it is centralised rather than typed by hand:

- **`core/brand.ts`** holds `YIELD_CLAIM` — the 12–22% range, its subline and its
  mandatory footnote. The range is never rendered without the footnote.
- **`core/yield-model.ts`** is the only place a yield is calculated. Gross is the
  headline figure (revenue before costs); net is shown beside it, after an 18%
  management fee and 20% operating cost. Project cards, project pages and the
  configurator all read from these functions, so they cannot drift apart.
- Language rules from the brief are enforced by review, not by code: no
  "guaranteed return", no "passive income", no "best investment", no fear-based
  framing. Use "tailor-made", "indicative", "projected", "designed to perform as
  well as possible".
- The global comparison chart never draws the Bali range as a seventh bar — it is
  a different measure from a different operating model, so it sits in its own card.
- The "7.5 billion tourists" figure is not used anywhere. The site uses
  6,948,754 direct foreign arrivals to Bali in 2025 (+9.72%) and ~1.4bn
  international arrivals worldwide in 2024, both with sources in `brand.ts`.

## Admin panel

At `/admin`, in Turkish or English:

- **Statistics** (`/admin/statistics`): visitors, sources, countries, engaged
  time, time per section, scroll depth, three funnels, a click heatmap over the
  live page and each visit step by step. No IP, name or email is kept; the
  visitor id is a random string. *Load sample data* previews it with demo rows.
- **Content** (`/admin/content`): every phrase in three languages, every list
  (projects, areas, articles, home page slides, FAQ…) and the contact details.
  The lists are described once in `core/cms/collections.ts`, and the forms are
  built from that, so a new field is one line there.
- **Media** (`/admin/media`): every photo, replaced everywhere at once, and uploads.
- **Google and sharing** (`/admin/seo`): title, description and photo per page.
- **Enquiries** (`/admin/enquiries`): messages from the contact form and the villa
  editor, with the visitor's drawing one click away.
- **Settings** (`/admin/settings`): backup, and starting over.

**Editing on the page.** "Edit on the site" (or "Edit this page" on the site, once
signed in) outlines every text and photo. Click one, change it in three
languages, then save, discard, undo or reset to default. No template needs a
note for this: while editing, `I18nService` ends each phrase with an invisible
mark (`core/cms/marks.ts`) that `EditModeService` reads back from the page.

**How changes reach the site.** Only differences are stored, in one document
(`CmsDocument`). `CmsService` lays it over the shipped content at start-up, so an
untouched phrase keeps following `en.json`.

| | Live site (Cloudflare) | This computer (`localhost`) |
| --- | --- | --- |
| Content | D1 table `content`; the last 100 saves in `content_history` | This browser |
| Statistics | D1 table `events` | This browser's own visits |
| Photos | R2 bucket, served from `/photos/…` | This browser |
| Enquiries | D1 table `enquiries`, and emailed by the `apex-mailer` Worker | This browser, no email |
| Sign-in | `ADMIN_PASSWORD`, checked by the server; 12-hour cookie, 5 wrong tries per 15 minutes | `ADMIN_PASSWORD` in `.env` |

If two people save at once, the second is told to reload instead of overwriting
the first. An admin path has to be under `/admin`; `core/site/hosts.ts`,
`src/index.html` and `public/_redirects` rely on that.

## Demo on GitHub Pages

Every push to `main` publishes a demo at `https://samisen.github.io/apex-developments/`
(`.github/workflows/demo.yml`; once, choose Settings → Pages → Source: GitHub
Actions). It has no server: what is changed or sent there stays in that visitor's
browser, and **no enquiry reaches the team**. Its codes are the repository secrets
`SITE_PASSWORD` and `ADMIN_PASSWORD`; without them it uses the ones in
`scripts/gate-key.mjs`. To build it here: `npm run build:demo`.

## Cloudflare

Nothing is connected yet. The API is in `functions/` with shared code in
`server/`, the database in `migrations/`, the mailer in `workers/mailer/`. Once:

1. **Domain.** The code expects `apexdevelopments.id`, and `admin.apexdevelopments.id`
   for the panel. For another domain change `core/site/hosts.ts`,
   `src/index.html`, `public/_headers` and `workers/mailer/`; the build stops if
   the first three do not agree.
2. **Pages project** from the GitHub repository: build command `npm run build`,
   output `dist/apex-developments/browser`, production branch `main`.
3. **D1 database** `apex`: run the files in `migrations/` in its console, in
   order. Bind it to the project as `DB`.
4. **R2 bucket** for photos, bound as `PHOTOS`.
5. **Secrets** (Settings → Variables and secrets): `SITE_PASSWORD`, the access
   code, needed by the build; `ADMIN_PASSWORD`, for the panel.
6. **Both domains** added to the Pages project as custom domains.
7. **Email**: put the team's address in `workers/mailer/wrangler.jsonc`, verify it
   under Email Routing → Destination addresses, deploy the Worker (see its
   `index.ts`) and bind it to the project as the service binding `MAILER`.
   Without it enquiries are still saved in the panel.
8. **After the first publish**, the variable `APEX_CONTENT` = `live`, so builds
   carry the team's saved changes, and a deploy hook for `main` saved as the
   secret `DEPLOY_HOOK`, so a save refreshes what search engines read.

Later database changes run on the live database **before** the code that needs
them is published.

## Search engines

The build writes every public page as finished HTML, in English
(`app.routes.server.ts`); French and Turkish are put in by the browser at the same
addresses. `core/site/pages.ts` has the automatic texts, and a new page needs an
entry there. `scripts/finish-build.mjs` then writes `404.html`, `sitemap.xml`,
`robots.txt` and the security policy, and stops the build if a page has no title,
description, address or heading. Code that needs a browser (window, scrolling,
storage) must be guarded with `isPlatformBrowser`.

**Launching.** Until `APEX_LAUNCHED` in `angular.json` is `"true"`, visitors need the
access code and search engines are asked not to list anything. To try the open
site: `npx ng build --define APEX_LAUNCHED=true && node scripts/finish-build.mjs`.

## Rebranding

`core/brand.ts` is the single source of truth for the name, wordmark, contact
details, address, hours and every CTA label. The team can change the name and
contact details in the panel, under Content → Brand & contact.

## Theming

Two compiled Ant Design themes ship as separate, non-injected bundles
(`src/themes/light.less`, `src/themes/dark.less`). `index.html` loads both and
toggles them through the `media` attribute — not `link.disabled`, which Safari
does not honour reliably; when both stylesheets stay active every Ant Design
component is styled twice and the page looks broken.

`ThemeService` switches at runtime, mirrors the choice onto `<html data-theme>`,
persists it, and follows the OS preference until the visitor chooses. Custom CSS
reads design tokens from `src/styles.css`, redefined under `html[data-theme='dark']`.

## Structure

```
src/app/
  core/      brand + yield claim, site copy, projects and areas, catalog service,
             the yield model, Bali's geometry, the villa configurator's domain
  layout/    header and footer
  shared/    project card, page hero, CTA band, video player, Bali map,
             comparison chart, WhatsApp button, reveal-on-scroll directive
  pages/     one lazily-loaded standalone component per route
  themes/    the two Ant Design Less theme entry points
public/media provided villa photography and video, plus generated poster frames
```

### Still to do before launch

- New access code and admin password (see Running it).
- The office phone number is a placeholder, and the footer says "Demonstration
  site" (`footer.legal` in `public/i18n/`).
- The images in `public/img/` are from Wikimedia Commons; replace them or credit
  their photographers.
- A privacy page, and a consent notice if advertising pixels are ever added.
- `supabase/schema.sql` is from the earlier plan and nothing uses it.

## Media

Villa photography and video in `public/media/` were supplied by the client and
show one real property (used as the Sungai House case study). Videos are
click-to-play and download nothing until the visitor asks (`preload="none"`);
poster frames were generated from the first frame of each clip. Area and
secondary imagery in `public/img/` is from Wikimedia Commons and should be
replaced before any real use.
