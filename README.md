# VVPs Divi5 Extensions for WordPress

A WordPress plugin that adds custom modules to the **DIVI 5 Visual Builder** for Volksverpetzer. The following modules are included:

| Module                | DIVI slug               | Description                                                                   |
| --------------------- | ----------------------- | ----------------------------------------------------------------------------- |
| **Faktencheck Suche** | `vvp/fact-check-search` | Interactive search bar for the fact-check archive                             |
| **Inhaltsübersicht**  | `vvp/content-overview`  | Mixed feed of articles, Instagram posts, YouTube videos, and podcast episodes |
| **Autorenprofil**     | `vvp/author-profile`    | Displays the current post author(s) with avatar, name link, and bio           |
| **Trending Beiträge** | `vvp/trending-items`    | Card grid of trending articles with thumbnails, configurable time range       |
| **Trending Liste**    | `vvp/trending-list`     | Compact list of trending article titles and authors, configurable time range  |
| **Audio-Player**      | `vvp/audio-embed`       | Embeds the vvp_wp_audio_converter player for the current article              |
| **Artikelkarte**      | `vvp/article-card`      | The ContentOverview feed card for the current post, for use inside Divi Loops |

---

## Table of Contents

1. [Modules](#modules)
2. [Project Structure](#project-structure)
3. [Prerequisites](#prerequisites)
4. [Local Development](#local-development)
5. [Build](#build)
6. [Deployment](#deployment)
7. [Plugin Configuration (in DIVI)](#plugin-configuration-in-divi)
8. [API Contract](#api-contract)
9. [Adapting This for a New DIVI 5 Module](#adapting-this-for-a-new-divi-5-module)
10. [Troubleshooting](#troubleshooting)

---

## Modules

### Faktencheck Suche (`vvp/fact-check-search`)

Renders a persistent blue search bar on the front end. Clicking it opens a full-screen overlay with:

- A text/URL input field with example queries
- Automatic URL detection: pastes a URL → content is imported via the Import API before searching
- Results list with color-coded relevance scores (green ≥ 70%, yellow ≥ 40%, red < 40%)
- Keyboard shortcut: Esc to close

**Architecture:**

- PHP server-renders the mount point (`modules/FactCheckSearch/FactCheckSearchTrait/RenderCallbackTrait.php`)
- React app (`src/components/fact-check-search/App.tsx`) is mounted by `scripts/fact-check-frontend.js`
- DIVI Visual Builder preview: `src/components/fact-check-search/edit.tsx`

### Inhaltsübersicht (`vvp/content-overview`)

Renders a mixed content feed fetched server-side from external APIs (RSS, Instagram Graph API, YouTube). The feed contains:

- A hero article + sidebar of recent articles (PHP-rendered)
- An Instagram slideshow carousel (`src/components/content-overview/InstagramSlideshow.tsx`)
- A podcast episode banner with inline audio player (`src/components/content-overview/PodcastBanner.tsx`)
- YouTube video cards (PHP-rendered)

**Architecture:**

- PHP fetches all data and renders the article/video sections (`modules/ContentOverview/ContentOverviewTrait/RenderCallbackTrait.php`)
- React components for Instagram and Podcast are mounted by `scripts/content-overview-frontend.js`
- DIVI Visual Builder preview: `src/components/content-overview/edit.tsx` (skeleton + example cards)

### Autorenprofil (`vvp/author-profile`)

Renders the current post author(s) with optional avatar, bio, and a link to the author page. Author data is read from **PublishPress Authors** (if available) and falls back to WordPress core.

**Settings (DIVI):**

- Profilbild anzeigen (toggle)
- Biografie anzeigen (toggle)
- Link zur Autorenseite (toggle)
- Layout: vertical / horizontal
- Bildbreite (px) (avatar size)
- Name/Bio font controls (DIVI font fields)

**Architecture:**

- PHP server-renders the mount point and injects author data + settings via `data-*` attributes (`modules/AuthorProfile/AuthorProfileTrait/RenderCallbackTrait.php`)
- React app (`src/components/author-profile/App.tsx`) is mounted by `scripts/author-profile-frontend.js`
- DIVI Visual Builder preview: `src/components/author-profile/edit.tsx` (placeholder author data)

### Trending Beiträge (`vvp/trending-items`)

Renders a card grid of the most-read articles within a configurable time range, with optional thumbnails.

**Settings (DIVI):**

- Zeitraum (`range`): time window for trending data (e.g. `last7days`)
- Veröffentlicht innerhalb (`maxAge`, default `any`): only articles published within the last 24 hours, 7 or 30 days
- Ersten Artikel überspringen (`skipFirst`, default off): leaves out the ranking's first article — with the hero Artikelkarte's Zeitraum and Veröffentlicht innerhalb, exactly the one a „Meistgelesen“ hero shows, since both read the same cached ranking (`TrendingSource::get_ranking()`).
- Vorschaubild anzeigen (`showThumbnail`): toggle thumbnail display

**Architecture:**

- PHP fetches the trending post IDs (cached) and server-renders the cards via `ContentOverview::render_article_card()` (`modules/TrendingItems/TrendingItemsTrait/RenderCallbackTrait.php`) — the same cards as the feed, hydrated by `scripts/content-overview-frontend.js`
- DIVI Visual Builder preview: `src/components/trending-items/edit.tsx` renders `App.tsx` (the client-side mirror of the server list) with placeholder article cards

### Trending Liste (`vvp/trending-list`)

Renders a compact numbered list of trending article titles and authors within a configurable time range.

**Settings (DIVI):**

- Zeitraum (`range`): time window for trending data (e.g. `last7days`)
- Veröffentlicht innerhalb (`maxAge`, default `any`): only articles published within the last 24 hours, 7 or 30 days
- Ersten Artikel überspringen (`skipFirst`, default off): leaves out the ranking's first article — with the hero Artikelkarte's Zeitraum and Veröffentlicht innerhalb, exactly the one a „Meistgelesen“ hero shows, since both read the same cached ranking (`TrendingSource::get_ranking()`).
- Überschrift (`headline`, default „Trending“) and Überschrift anzeigen (`showHeadline`; off unless set, on in new modules): an `<h2>` above the list, styled and spaced like the front page's former Divi text heading (14px, semibold, uppercase, `#737373`, in a 38px line box directly above the list)

**Architecture:**

- PHP fetches trending data and server-renders the module (`modules/TrendingList/TrendingListTrait/RenderCallbackTrait.php`)
- React app (`src/components/trending-list/App.tsx`) is mounted by `scripts/trending-list-frontend.js`
- DIVI Visual Builder preview: `src/components/trending-list/edit.tsx` (placeholder list items)

### Audio-Player (`vvp/audio-embed`)

Embeds the [vvp_wp_audio_converter](https://github.com/Volksverpetzer/vvp_wp_audio_converter) player for the current article in an iframe, sized to its actual content instead of a fixed height. Replaces the hand-written Code module previously used in the article Theme Builder template, which hardcoded `<iframe height="100">` with no way to collapse itself when an article has no audio yet.

**Settings (DIVI):**

- Audio-Basis-URL (`audioBaseUrl`): base URL of the vvp_wp_audio_converter deployment, e.g. `https://audio.volksverpetzer-app.de/audio/`. Leave empty for the default.
- Fehlerkarte anzeigen (`showErrorCard`): off by default, so an article with no audio yet stays fully invisible (no gap). Turn on to show visitors a visible "Audio nicht verfügbar" card instead of nothing — appends `?showError=1` to the embed URL, which vvp_wp_audio_converter's `AudioPage` reads per-request (see that repo's `components/audio-not-found.tsx`).
- Width/max-width: standard DIVI sizing controls (Design tab) — no custom width setting.

**Architecture:**

- PHP resolves the current article's slug and server-renders a mount point + a real `<noscript>` fallback link (`modules/AudioEmbed/AudioEmbedTrait/RenderCallbackTrait.php`). Uses `get_queried_object_id()`, not `get_the_ID()`/`get_post()` — inside a Theme Builder template those resolve to the template's own post, not the actual article being viewed (same issue documented on `RelatedItems::current_post_id()`).
- React app (`src/components/audio-embed/App.tsx`) is mounted by `scripts/audio-embed-frontend.js`. It renders the iframe at height `0` and listens for a `postMessage` of `{ type: "vvp-audio-embed-resize", height }` from vvp_wp_audio_converter's `EmbedHeightReporter` component, validating both `event.source` (against the iframe's own `contentWindow`) and `event.origin` before trusting it — the page can carry other third-party iframes, and the embedded iframe could in principle navigate elsewhere.
- `audioBaseUrl` and `slug` are resolved into the iframe `src` via the `URL` API (`new URL(slug, audioBaseUrl)`, checking `.protocol`) rather than string concatenation — both round-trip through DOM `data-*` attributes before reaching React, so both are treated as untrusted.
- DIVI Visual Builder preview: `src/components/audio-embed/edit.tsx` renders a static mockup (`App.tsx`'s `preview` prop) instead of a live iframe — no real article slug exists while editing a shared Theme Builder template, and a fake slug would just resolve to vvp_wp_audio_converter's silent "not yet available" state, leaving the module looking completely empty in the builder.

### Artikelkarte (`vvp/article-card`)

Renders the current post as the same article card the Inhaltsübersicht feed uses (image, title, Yoast description, co-authors, category, date, reading time). It is meant to sit inside a **Divi 5 Loop**: enable Loop on a row/column, pick query type **"Current Page"** on an archive template (author, category, tag, search), and place one Artikelkarte inside — Divi repeats it per post and the main query handles filtering (e.g. PublishPress co-authors on author archives) and `/page/N/` pagination.

**Settings (DIVI):**

- Als Aufmacher (Hero) anzeigen (`hero`, toggle, off by default): lead-story layout for the front page — larger title as `<h2>` and text, framed like the regular cards but without hover effect, right-aligned meta data footer, unclamped excerpt, `large` image size loaded eagerly with `fetchpriority="high"` (the hero image is usually the LCP element; feed cards keep `loading="lazy"`). Only the first hero card rendered on a page gets this layout; any further ones render as normal cards.
- Beitrag (`source`, default `context`): `context` shows the Loop's or page's post (below); `mostRead` shows the most-read article via `TrendingSource`, ranked over Zeitraum (`range`, default `last7days`) among articles published within Veröffentlicht innerhalb (`maxAge`, default `last7days`). It takes the first article of the cached ranking that Trending Beiträge and Trending Liste share (`TrendingSource::get_ranking()`); without ranking data the card shows the newest article. Don't put a `mostRead` card in a Loop — every iteration would show the same article.

Clicks on the hero send the Plausible event „Hero Click“ (not „Feed Click“) with a `mode` property: `most-read`, `newest-fallback` or `context`. Add „Hero Click“ as a custom event goal in Plausible, and `mode` as a custom property, to see it in the dashboard.

**Front-page hero, most-read:** one Artikelkarte outside a Loop with Beitrag „Meistgelesen“ and the hero toggle on. A „Meistgelesen“ hero (its newest-article fallback included) stays in the Inhaltsübersicht feed, so „Das Neueste“ lists every new article; only a hero showing the Loop's or page's post is left out of the feed. To start Trending after the hero's article, turn on „Ersten Artikel überspringen“ in Trending Beiträge / Trending Liste and give them the hero's „Zeitraum“ and „Veröffentlicht innerhalb“.

**Front-page hero setup (newest article):** a Loop with query type **"Post Types" → Post**, **1 post per page**, newest first, containing one Artikelkarte with the hero toggle on. The hero card registers the post it rendered (`ContentOverview::$rendered_hero_id`), and the Inhaltsübersicht feed further down excludes exactly that post — so the feed stays duplicate-free whatever the Loop shows (e.g. a sticky post). This relies on the hero rendering before the feed, i.e. sitting above it on the page; otherwise the feed falls back to excluding the newest published post.

**Architecture:**

- PHP renders the card via `ContentOverview::render_article_card()` (`modules/ContentOverview/ContentOverview.php`), so the WP_Post mapping and card markup are shared with the feed, not duplicated. Outputs nothing for anything other than a published `post`.
- The emitted `.vvp-co-article-mount` is hydrated by `scripts/content-overview-frontend.js` (enqueued on every page) — the same hydration guardrail as the feed applies (see `CardRenderTrait.php`).
- DIVI Visual Builder preview: `src/components/article-card/edit.tsx` renders a placeholder article; the builder doesn't resolve loop posts for third-party modules.

---

## Project Structure

```
.
├── .github/workflows/
│   ├── ci.yml                     # Lint, type-check, and test on every push
│   ├── deploy-gh-pages.yml        # Publishes Vite preview to GitHub Pages
│   ├── deploy-prerelease.yml      # CI/CD: prerelease branch → staging (SSH/rsync)
│   └── deploy-prod.yml            # CI/CD: main branch → production (SSH/rsync)
├── modules/                       # PHP backend
│   ├── autoload.php               # PSR-4 class loader
│   ├── CronManager.php            # WordPress cron job registration
│   ├── Modules.php                # DIVI module registration
│   ├── FactCheckSearch/
│   │   ├── FactCheckSearch.php
│   │   └── FactCheckSearchTrait/
│   │       ├── RenderCallbackTrait.php    # Server-side HTML (mount point only)
│   │       ├── ModuleClassnamesTrait.php
│   │       ├── ModuleStylesTrait.php
│   │       └── ModuleScriptDataTrait.php
│   ├── ContentOverview/
│   │   ├── ContentOverview.php
│   │   └── ContentOverviewTrait/
│   │       ├── RenderCallbackTrait.php    # Server-side HTML (full feed render)
│   │       ├── ModuleClassnamesTrait.php
│   │       ├── ModuleStylesTrait.php
│   │       └── ModuleScriptDataTrait.php
│   ├── AuthorProfile/
│   │   ├── AuthorProfile.php
│   │   └── AuthorProfileTrait/
│   │       ├── RenderCallbackTrait.php    # Server-side HTML (mount point + author data)
│   │       ├── ModuleClassnamesTrait.php
│   │       ├── ModuleStylesTrait.php
│   │       └── ModuleScriptDataTrait.php
│   ├── Trending/
│   │   └── TrendingSource.php         # Most-read ranking via Plausible
│   ├── TrendingItems/
│   │   ├── TrendingItems.php
│   │   └── TrendingItemsTrait/
│   │       ├── RenderCallbackTrait.php
│   │       ├── ModuleClassnamesTrait.php
│   │       ├── ModuleStylesTrait.php
│   │       └── ModuleScriptDataTrait.php
│   └── TrendingList/
│       ├── TrendingList.php
│       └── TrendingListTrait/
│           ├── RenderCallbackTrait.php
│           ├── ModuleClassnamesTrait.php
│           ├── ModuleStylesTrait.php
│           └── ModuleScriptDataTrait.php
├── modules-json/                  # Auto-generated — do not edit
│   ├── fact-check-search/module.json
│   ├── content-overview/module.json
│   ├── author-profile/module.json
│   ├── trending-items/module.json
│   └── trending-list/module.json
├── scripts/                       # Compiled JS (Vite output)
│   ├── bundle.js                  # DIVI Visual Builder module
│   ├── fact-check-frontend.js     # Mounts FactCheckSearchApp
│   ├── content-overview-frontend.js  # Hydrates article cards; mounts InstagramSlideshow + PodcastBanner
│   ├── author-profile-frontend.js # Mounts AuthorProfileApp
│   └── trending-list-frontend.js  # Mounts TrendingListApp
├── styles/                        # Compiled CSS (Vite output)
│   └── main.css
├── src/                           # TypeScript/React source
│   ├── index.ts                   # Registers all modules with DIVI
│   ├── module-icons.ts            # Icon registration
│   ├── components/
│   │   ├── shared/
│   │   │   └── ArticleCard.tsx    # Shared article card component
│   │   ├── fact-check-search/
│   │   │   ├── module.json        # DIVI attribute schema
│   │   │   ├── App.tsx            # Standalone React search UI
│   │   │   ├── edit.tsx           # DIVI VB preview component
│   │   │   ├── frontend.tsx       # Vite entry: mounts App.tsx
│   │   │   ├── index.ts
│   │   │   ├── icons.tsx          # Inline SVG icons
│   │   │   ├── types.ts
│   │   │   ├── constants.ts       # Default API URLs
│   │   │   ├── placeholder-content.ts
│   │   │   ├── styles.tsx
│   │   │   ├── module-classnames.ts
│   │   │   ├── module-script-data.tsx
│   │   │   ├── style.css         # Frontend styles
│   │   │   └── module.css        # VB editor styles
│   │   ├── content-overview/
│   │   │   ├── module.json
│   │   │   ├── edit.tsx           # DIVI VB preview (skeleton + example cards)
│   │   │   ├── frontend.tsx       # Vite entry: mounts IG + Podcast
│   │   │   ├── index.ts
│   │   │   ├── ArticleCard.tsx
│   │   │   ├── InstagramSlideshow.tsx  # Carousel with fullscreen overlay
│   │   │   ├── PodcastBanner.tsx       # Audio player banner
│   │   │   ├── YouTubeBanner.tsx
│   │   │   ├── types.ts
│   │   │   ├── placeholder-content.ts
│   │   │   ├── styles.tsx
│   │   │   ├── module-classnames.ts
│   │   │   ├── module-script-data.tsx
│   │   │   ├── style.css
│   │   │   └── module.css
│   │   ├── author-profile/
│   │   │   ├── module.json        # DIVI attribute schema
│   │   │   ├── App.tsx            # Standalone React author UI
│   │   │   ├── edit.tsx           # DIVI VB preview component
│   │   │   ├── frontend.tsx       # Vite entry: mounts App.tsx
│   │   │   ├── index.ts
│   │   │   ├── types.ts
│   │   │   ├── placeholder-content.ts
│   │   │   ├── styles.tsx
│   │   │   ├── module-classnames.ts
│   │   │   ├── module-script-data.tsx
│   │   │   ├── style.css         # Frontend styles
│   │   │   └── module.css        # VB editor styles
│   │   ├── trending-items/
│   │   │   ├── module.json
│   │   │   ├── App.tsx           # VB/Storybook mirror of the server-rendered list
│   │   │   ├── edit.tsx
│   │   │   ├── index.ts
│   │   │   ├── types.ts
│   │   │   ├── placeholder-content.ts
│   │   │   ├── styles.tsx
│   │   │   ├── module-classnames.ts
│   │   │   ├── module-script-data.tsx
│   │   │   ├── style.css
│   │   │   └── module.css
│   │   └── trending-list/
│   │       ├── module.json
│   │       ├── App.tsx
│   │       ├── edit.tsx
│   │       ├── frontend.tsx
│   │       ├── index.ts
│   │       ├── types.ts
│   │       ├── placeholder-content.ts
│   │       ├── styles.tsx
│   │       ├── module-classnames.ts
│   │       ├── module-script-data.tsx
│   │       ├── style.css
│   │       └── module.css
│   └── icons/
│       ├── fact-check-search/index.tsx
│       ├── content-overview/index.tsx
│       ├── author-profile/index.tsx
│       ├── trending-items/index.tsx
│       └── trending-list/index.tsx
├── preview/                       # Vite component preview (no WordPress needed)
│   ├── index.html
│   └── main.tsx                   # Renders all standalone React components
├── build.mjs                      # Vite build script (VB bundle + frontend bundles)
├── vite.config.ts                 # Vite config for pnpm preview (port 8899)
├── vvp-divi5-extensions.php       # WordPress plugin entry point
├── dev-preview.php                # PHP preview server (all modules, no WP needed)
├── composer.json
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.json
├── vitest.config.ts
├── eslint.config.mjs
├── cspell.config.json
├── lint-staged.config.ts
└── zip.mjs                        # ZIP packaging
```

---

## Prerequisites

| Tool      | Minimum version                    |
| --------- | ---------------------------------- |
| Node.js   | 22.x                               |
| pnpm      | 11.x                               |
| PHP       | 7.4+                               |
| Composer  | 2.x                                |
| WordPress | 6.x with DIVI 5 active             |
| zip       | any (pre-installed on macOS/Linux) |

---

## Local Development

### 1. Install PHP dependencies

```bash
composer install
```

Sets up the PSR-4 autoloader for `VVP\Divi5\`.

### 2. Install Node dependencies

```bash
pnpm install --frozen-lockfile
```

### 3. Start the dev server

```bash
pnpm start
```

Watches `src/` and recompiles `scripts/bundle.js`, `scripts/fact-check-frontend.js`, `scripts/content-overview-frontend.js`, `scripts/author-profile-frontend.js`, `scripts/trending-list-frontend.js`, and `styles/main.css` on every save.

### 4. Vite component preview (no WordPress needed)

```bash
pnpm preview
```

Starts a Vite dev server at **http://localhost:8899** that renders:

- **FactCheckSearch** — fully interactive (live API calls to the configured endpoints)
- **AuthorProfile** — standalone preview with sample author data + layout variants
- **InstagramSlideshow** — carousel with fullscreen overlay, sample placeholder images
- **PodcastBanner** — audio player banner
- **TrendingItems** — card grid with placeholder articles
- **TrendingList** — compact list with placeholder items

This is the fast iteration loop for the standalone React components. Vite provides HMR — edits to component files and SCSS files reflect instantly without a full reload.

### 5. PHP preview server (all modules, no WordPress needed)

```bash
php -S localhost:8787 dev-preview.php
```

Renders the full `ContentOverview` HTML output as PHP would on the front end, including live API calls for articles, Instagram, YouTube, and podcast data. Cache is stored in `/tmp/vvp_co_preview_*.cache` and can be flushed via `?flush=1`.

### 6. Symlink into WordPress

```bash
ln -s /path/to/vvp_divi5_extensions /path/to/wordpress/wp-content/plugins/vvp-divi5-extensions
```

Then activate the plugin in the WordPress admin.

---

## Build

```bash
pnpm build
```

Vite in production mode outputs:

| File                                   | Description                                                 |
| -------------------------------------- | ----------------------------------------------------------- |
| `scripts/bundle.js`                    | DIVI Visual Builder module (externals: React, DIVI globals) |
| `scripts/fact-check-frontend.js`       | FactCheckSearch frontend bundle (standalone)                |
| `scripts/content-overview-frontend.js` | ContentOverview frontend bundle (standalone)                |
| `scripts/author-profile-frontend.js`   | AuthorProfile frontend bundle (standalone)                  |
| `scripts/trending-list-frontend.js`    | TrendingList frontend bundle (standalone)                   |
| `styles/main.css`                      | All component CSS                                           |
| `modules-json/*/module.json`           | Copied module schemas                                       |

To produce a distributable ZIP:

```bash
pnpm zip
```

---

## Deployment

Deployment is automated via GitHub Actions and SSH/rsync. Push to the relevant branch.

### Required GitHub secrets

| Secret                   | Description                                                  |
| ------------------------ | ------------------------------------------------------------ |
| `SSH_DEPLOY_KEY`         | Private SSH key for the deploy user                          |
| `SSH_HOST_KEY`           | Host key entry for `known_hosts`                             |
| `SSH_USER`               | SSH username on the target server                            |
| `SSH_HOST`               | Target server hostname                                       |
| `VVP_CACHE_CLEAR_SECRET` | Shared secret for the post-deploy et-cache clear (see below) |

Both `prerelease` and `main` deploy to the same WordPress install (only the plugin subdirectory differs — `-dev` vs `-prod`), so all of the above are shared between the two workflows.

`VVP_CACHE_CLEAR_SECRET` also requires a matching server-side constant, since it authenticates a call _into_ WordPress rather than _onto_ the server: add `define( 'VVP_ET_CACHE_CLEAR_SECRET', '<same value>' );` to `wp-config.php` on the target server. Set the server-side constant **before** adding this GitHub secret — the deploy workflow can only skip its cache-clear step gracefully when its own secret is unset, not when the server-side half is still missing, so setting the server up first avoids a window where the step fails.

### Branch → environment

| Branch       | Target path                                         |
| ------------ | --------------------------------------------------- |
| `prerelease` | `.../wp-content/plugins/vvp-divi5-extensions-dev/`  |
| `main`       | `.../wp-content/plugins/vvp-divi5-extensions-prod/` |

Each workflow: checks out → installs pnpm deps → builds → mirrors to the server via rsync (excluding `node_modules`, `src/`, dev configs). The `prerelease` workflow patches the plugin display name to append `(Beta)` and appends the commit SHA to the version number.

### Manual deployment

```bash
pnpm build

rsync -av \
  --exclude='node_modules' \
  --exclude='src' \
  --exclude='preview' \
  --exclude='.github' \
  --exclude='reference' \
  --exclude='vite.config.ts' \
  --exclude='build.mjs' \
  --exclude='zip.mjs' \
  ./ user@host:/path/to/wp-content/plugins/vvp-divi5-extensions/
```

---

## Plugin Configuration (in DIVI)

### Faktencheck Suche

| Setting        | Default                                               | Description                         |
| -------------- | ----------------------------------------------------- | ----------------------------------- |
| Such-API URL   | `https://ai.volksverpetzer-app.de/api/vector-search/` | POST endpoint for search queries    |
| Import-API URL | `https://ai.volksverpetzer-app.de/api/import-url/`    | GET endpoint for URL content import |

Values are injected by PHP as JSON into a `<script id="vvp-fact-check-search-config">` tag and consumed by the frontend bundle.

### Inhaltsübersicht

| Setting               | Default                                     | Description                                                                                                                                                                                                                                                                                                    |
| --------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inhaltstypen          | all (articles, Instagram, YouTube, podcast) | Which content types appear in the feed; empty selection means "show everything" (`contentTypes`).                                                                                                                                                                                                              |
| Anzahl der Einträge   | `24`                                        | Items visible on first load, and the "Load more" batch size (`itemsToShow`, clamped 1–60). Responsive: tablet/phone values (empty = inherit) apply at Divi's default breakpoints (≤ 980px / ≤ 767px) via CSS classes, since the HTML is the same for every device. Up to 2× the largest value is pre-rendered. |
| "Mehr laden" anzeigen | on                                          | Toggles the "Load more" button (`showLoadMore`). When off, no items beyond the largest `itemsToShow` are pre-rendered — only those, plus the always-pinned YouTube/podcast banners if present (at most 2 extra), are rendered, all visible.                                                                    |
| Überschrift           | _(empty)_                                   | Custom text for the section heading, replacing "Das Neueste" (`headline`). Falls back to "Das Neueste" when empty.                                                                                                                                                                                             |
| Überschrift anzeigen  | on                                          | Toggles the section heading (`showHeadline`). The "Nur Artikel" filter toggle, if shown, is unaffected and still renders in the header row.                                                                                                                                                                    |

The "Nur Artikel" filter toggle auto-hides when `Inhaltstypen` resolves to a single content type (e.g. a podcast-only page) — there is nothing to filter. "Load more" reveals pre-rendered, initially-hidden items client-side; no AJAX endpoint is involved. API endpoints, per-source fetch caps and cache TTLs are otherwise configured via `modules/ContentOverview/ContentOverviewTrait/RenderCallbackTrait.php` and `DataFetchTrait.php`.

The Visual Builder editor preview (`edit.tsx`) reflects these settings against representative mock data — filtered by `Inhaltstypen`, capped to `Anzahl der Einträge`, headline/filter-toggle/load-more shown or hidden to match — rather than showing a fixed static layout. It approximates the real feed's composition; it does not reproduce the live page's date-ranking, pinning, or capping algorithm exactly.

For locally-sourced articles, the feed card's author line reads all co-authors from **PublishPress Authors** (if available), falling back to the single WordPress core post author, and joins them the same German-style way as TrendingList (e.g. "A und B").

### Autorenprofil

The module reads the author(s) for the current context (PublishPress Authors if available) and renders the UI via `scripts/author-profile-frontend.js`. The DIVI settings control the visible parts (avatar/bio/link), layout, avatar size, and font styles.

### Trending Beiträge / Trending Liste

Both modules rank articles with `VVP\Divi5\Trending\TrendingSource` (`modules/Trending/TrendingSource.php`): unique visitors per page from the [Plausible Stats API](https://plausible.io/docs/stats-api) over a rolling window ending now (`last24hours`, `last7days`, `last30days`), mapped to published posts, optionally only those published after a cutoff (`maxAge`). When Plausible isn't configured, the request fails (e.g. HTTP 429 while the account is over its quota), or no result maps to a published post, the last good ranking for that pair is served instead (stored in the option `vvp_ranking_last_good_v1_<md5>`, not autoloaded; posts that are no longer published or have aged out of `maxAge` are dropped) and cached for 5 minutes, so Plausible is retried soon. Only without a last good ranking is it empty. The dev-preview simulates a refused query with `?plausible=429` (or `VVP_PREVIEW_PLAUSIBLE=429` on the CLI). Plausible errors are logged as `[vvp-divi5] Plausible trending query …`. The ranking (`TrendingSource::get_ranking()`, top 10 articles per Zeitraum / Veröffentlicht innerhalb pair) is cached for an hour and shared with the most-read Artikelkarte. The DIVI settings expose a time-range selector (`range`). TrendingItems additionally has a thumbnail toggle.

Plausible is configured in `wp-config.php`:

```php
define( 'VVP_PLAUSIBLE_TOKEN', '<Stats API key>' );    // required for Plausible ranking
define( 'VVP_PLAUSIBLE_SITE_ID', 'volksverpetzer.de' ); // optional, this is the default
```

TrendingList reads each article's author(s) from **PublishPress Authors** (if available) and falls back to the single WordPress core post author, so co-authored posts show all assigned authors (e.g. "von A und B").

---

### Spenden-Formular: A/B-Test des Button-Texts

The Stripe button's label („Mit Karte/SEPA spenden“) can be changed with „Button-Text (optional)“ and A/B-tested against a second label:

1. Set „A/B-Test: Name“ to a new, unique name per test (e.g. `button-xmas2026`); reusing a name mixes the results of two tests.
2. Set „A/B-Test: Button-Text Variante B“. Variant A is the regular label. The test only runs with both fields set and a Stripe button on the form; the PayPal buttons are drawn by PayPal's SDK and can't be tested.
3. In Plausible (site settings → Custom properties), add the properties `experiment` and `variant` once, so they show in the dashboard.

Each page view is assigned A or B at random (50/50) **in the browser**: the page HTML is cached, so a variant picked in PHP would be the same for everyone. Nothing is stored on the device (no cookie, no localStorage), so the test needs no consent; the unit of the test is the page view, and a returning visitor may see the other variant next time. Two forms with the same test name on one page always show the same variant. When a Stripe payment leaves the page (3D Secure, Klarna, …), the return URL carries the variant (`vvp_cd_ab=<name>:<A|B>`), so the page view after the return keeps it and its events (`DonateConversion`, `Checkout Failed`) count for the variant the checkout started under. They count for the test in the return URL even when another form on the page, with a different test or none, handles the return. The Visual Builder preview always shows variant A.

Every Plausible event of the form then carries `experiment` and `variant`. To read a test, filter by `experiment = <name>` and break the goals down by `variant`:

- **Main metric:** `Checkout Attempted` ÷ `Checkout Button Viewed` per variant (click-through on the Stripe button). Count Stripe only: `Checkout Attempted` with `provider = paypal` is a PayPal click, which isn't affected by the label.
- **Secondary:** `DonateConversion` per `Checkout Button Viewed`, and the sum of `amount`. Donations are much rarer than clicks, so these need far more traffic before a difference means anything.
- **Sample size:** at around 5 % click-through, telling 5 % from 6 % apart takes roughly 7,500 `Checkout Button Viewed` per variant. Decide on the run time beforehand and don't stop the test as soon as one variant looks ahead.

When the test is over, put the winning label into „Button-Text (optional)“ and clear both A/B-Test fields.

## API Contract

### Search endpoint (POST)

```
POST {searchApiUrl}
Content-Type: application/json

{ "query": "string" }
```

Response:

```json
{
  "results": [
    {
      "title": "Artikel-Titel",
      "excerpt": "Kurzbeschreibung...",
      "url": "https://example.com/artikel",
      "score": 0.82,
      "rerank_score": 0.91
    }
  ],
  "took": 120
}
```

`score` / `rerank_score`: float 0–1, rendered as percentage bar. `took`: milliseconds.

### Import endpoint (GET)

```
GET {importApiUrl}?url=<url-encoded-value>
```

Called when the user pastes a URL. Returns an object with a `snippet` field (extracted text) that is then passed to the search endpoint.

---

## Adapting This for a New DIVI 5 Module

This plugin is a production-ready scaffold. To add a new module:

### Step 1 — Create the PHP module

Copy `modules/FactCheckSearch/` to `modules/YourModule/`. Rename all files, class names, and namespace segments. Register it in `modules/Modules.php`.

`RenderCallbackTrait.php` controls the front-end HTML. Access attribute values via `$this->props['attributeKey']` and pass config to JS via `data-*` attributes on the wrapper element.

### Step 2 — Create the TypeScript component

Copy `src/components/fact-check-search/` to `src/components/your-module/`. Update:

| File           | What to change                                         |
| -------------- | ------------------------------------------------------ |
| `module.json`  | `slug`, `title`, `attrs` (settings schema)             |
| `types.ts`     | Attribute interface                                    |
| `constants.ts` | Default values                                         |
| `edit.tsx`     | DIVI VB preview React component (static, no API calls) |
| `frontend.tsx` | Vite entry: mounts your React app                      |
| `style.css`    | Component CSS                                          |

Available DIVI attribute components: `divi/text`, `divi/select`, `divi/toggle`, `divi/color-picker`.

### Step 3 — Register the module

**`src/index.ts`** — import and register with `addAction` / `registerModule`.

**`src/module-icons.ts`** — register the module icon.

### Step 4 — Add a build entry

In `build.mjs`, add a new Vite config entry for your frontend bundle (following the `fact-check-frontend` pattern).

### Step 5 — Enqueue in WordPress

In `vvp-divi5-extensions.php`, add `wp_enqueue_script` / `wp_enqueue_style` calls for your new frontend bundle.

### Step 6 — Add to the Vite preview

In `preview/main.tsx`, import your standalone React component and add a `<Section>` for it.

### Step 7 — Update CI/CD

Update the `deploy-prerelease.yml` workflow if any new build artifacts need to be copied to the deploy directory.

---

## Troubleshooting

**Module does not appear in the DIVI VB module list**

- DIVI 5 (not DIVI 4) must be active — the APIs are not backwards-compatible.
- Run `pnpm build` — `modules-json/` must exist with compiled `module.json` files.
- Check the PHP error log for namespace or autoloader errors.

**Styles not loading**

- Confirm `styles/main.css` was generated by the build.
- Check `wp_enqueue_style` paths in `vvp-divi5-extensions.php`.

**Front-end JS not running**

- Check the browser console for errors.
- Confirm the script is enqueued (Network tab).
- Verify the wrapper element has the expected `data-*` attributes in the page source.

**pnpm preview fails to start**

- Run `pnpm install` first — `vite` and `@vitejs/plugin-react` must be installed.
- Port 8899 must be free.

**PHP preview shows no data**

- `curl` extension must be available: `php -r "echo extension_loaded('curl') ? 'ok' : 'missing';"`.
- Clear the transient cache: visit `http://localhost:8787/?flush=1` in the browser, or run `php dev-preview.php --flush` from the CLI.

**ContentOverview feed is stale, empty, or not updating**

The `Inhaltsübersicht` module never fetches external APIs during a page render — renders only read cached data. A WP-Cron event (`vvp_warm_content_overview_cache`, every 25 min) refreshes that cache out-of-band. This decoupling fixed a production cache-stampede outage; see [PR #74](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/74) for the full background.

So if the feed stops updating, the cache warmer has stopped running. Glance at it occasionally:

```bash
wp cron event list --allow-root | grep vvp_warm_content_overview_cache
```

The "next run" should always be ≤25 minutes out. If it has drifted well past that, WP-Cron isn't firing. On production WP-Cron is driven by a **system cron** (`DISABLE_WP_CRON` is `true`), so verify the daemon and the job log:

```bash
systemctl is-active cron
tail /var/log/vvp-wp-cron.log
```

Manually warm the cache to recover immediately:

```bash
wp cron event run vvp_warm_content_overview_cache --allow-root
```

**CI deployment errors**

- Confirm all four SSH secrets (`SSH_DEPLOY_KEY`, `SSH_HOST_KEY`, `SSH_USER`, `SSH_HOST`) are set in GitHub repository settings.
- Check the rsync output in the Actions log for permission or connectivity issues.
