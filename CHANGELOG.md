# Changelog

All notable changes to the Volksverpetzer DIVI 5 extensions are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Artikelkarte, Trending Beiträge and Trending Liste: „Letzte 3 Tage“ for „Zeitraum“ and „Veröffentlicht innerhalb“.

### Removed

- WordPress Popular Posts fallback for the most-read ranking (Artikelkarte „Meistgelesen“, Trending Beiträge, Trending Liste). The ranking comes from Plausible only. While Plausible is unavailable (an outage, or the account over its quota as on 14–16 December 2026), the last good ranking is shown instead and Plausible is retried every 5 minutes; only without one is the ranking empty (the Artikelkarte then shows the newest article). WordPress Popular Posts can be deactivated and deleted once this is live.

## [1.9.0] - 2026-12-14

### Added

- Artikelkarte: „Beitrag“ setting. „Meistgelesen“ shows the most-read article (Plausible, WordPress Popular Posts as fallback) instead of the Loop's or page's post, with „Zeitraum“ (how long views are counted, default 7 days) and „Veröffentlicht innerhalb“ (only articles published in the last 24 hours, 7 or 30 days, or any; default 7 days). Without ranking data it shows the newest article. For the front page: the hero shows the most-read article of the week. The Inhaltsübersicht feed („Das Neueste“) leaves out the hero's article only when the hero shows the Loop's or page's post (the newest article); a „Meistgelesen“ hero's article, its fallback included, stays in the feed.
- Clicks on the hero Artikelkarte are tracked in Plausible as „Hero Click“ instead of „Feed Click“, with a `mode` property: `most-read`, `newest-fallback` (most-read without ranking data) or `context` (the Loop's or page's post). „Feed Click“ now counts only the feed's cards.
- Trending Beiträge and Trending Liste: „Veröffentlicht innerhalb“ (default „Beliebig“) and „Ersten Artikel überspringen“ (default off). The most-read Artikelkarte and both modules read one shared ranking, cached for an hour, so with the hero's „Zeitraum“ and „Veröffentlicht innerhalb“ the skipped article is always the one the hero shows.
- Trending Liste: „Überschrift“ (default „Trending“) and „Überschrift anzeigen“ (off for existing modules, on for new ones), styled like the Divi text module that sat above the list on the front page (14px, semibold, uppercase, grey, in the same 38px line box with no margin below), so that module can be removed.

### Changed

- Every Plausible event from the Divi modules now carries `source: "website"` (Plausible event naming convention), so events the app, crowdfunding, the audio player and the website send under the same name can be told apart. Add `source` under Site settings → Custom properties in Plausible to break down by it.
- Faktencheck-Suche: the Plausible `search` event now sends `search_query` (formerly `query`), plus `search_source: "website"` and `search_type: "ai"`, matching the Plausible WordPress plugin's `WP Search Queries` event. The app still sends `query` until its next release, so a breakdown by search term needs both properties for now.
- `@volksverpetzer/ui-web` 1.1.1: every badge colour reaches 4.5:1 contrast in both brands and colour schemes. The article cards' category badge uses the dark-mode text colour in dark mode, and clickable category badges get an AA-safe hover and focus (light: a 12% tint plus an underline; dark: 25% toward black).
- Link teilen: more settings. „Überschrift (optional)“ (formerly „Titel“): left empty, no heading is shown (it used to fall back to „Teile die Aktion!“; new modules still start with that text). „Button-Text (optional)“: the copy button's label, default „Link kopieren“; a label ending in „kopieren“ keeps its first words and only that word turns into „kopiert!“ after a click, any other label crossfades into „Kopiert!“. „Link anzeigen“ (default on; off hides the link shown as text, the buttons and QR code still use it), „QR-Code anzeigen“ (default on) and „Hintergrundbox anzeigen“ (default on; off removes the box's background colour, padding and rounded corners). The „QR-Beschriftung“ setting is gone; the label is always „Scan mit dem Handy“.
- `@volksverpetzer/design-tokens` 1.2.0 and `@volksverpetzer/ui-web` 1.1.0 (from 1.1.0 / 1.0.1): `--vvp-font-family` is now `'Source Sans 3', 'Source Sans Pro', system-ui, sans-serif`, the house font's current name, which Divi uses since 5.20.1. The plugin still bundles no font files; the theme declares the self-hosted files under both names (vvp_wp_theme #50).
- Dev dependencies: Storybook 11 (from 10.6), `@divi/module` 1.0.16, `@divi/module-library` 1.0.17, `@divi/types` 1.0.15 (1.0.15 needs two more type stubs in `src/vendor-types.d.ts`: LangChain's `ToolCall` and the Google Maps API's globals), `@wordpress/hooks` 5.3, `@wordpress/i18n` 7.3, Prettier 3.10.3, ESLint 10.17, Vite 8.4.3, PostCSS 8.5.35, pnpm 12.29. Storybook 11 reads component docs on the server and no longer installs the docgen plugin, which removes `glob` 13 (Dependabot alert #49) and the `minimatch` override. No change to the shipped plugin.

### Fixed

- Inhaltsübersicht: „Anzahl der Einträge“ now respects the tablet and phone values, for the first items shown and for each „Mehr laden“ batch; empty values inherit from the next-larger breakpoint, as in Divi. Before, phones got the desktop count (24 items in one long column). The HTML is the same for every device, so the count is applied with CSS for Divi's default breakpoints (phone ≤ 767px, tablet ≤ 980px), and „Mehr laden“ only shows where items are hidden.
- Spenden (campaign donate): returning from Stripe Checkout after a SEPA Direct Debit donation shows the thank-you instead of an error. The debit takes days to clear, so the session wasn't paid yet; a donor had retried and ended up with two subscriptions. Needs vvp_crowdfunding#149 (`pending` from `/api/finalize-session`).
- Article cards on the front page no longer throw React hydration errors when Image Source Control links an image's credit. On the front page ISC adds its credits to the assembled page after `the_content`, so the existing unwrap on `the_content` missed them and the credit link ended up nested in the card link, which the browser splits. The credit links inside a card's image are now also removed from the whole page's output (an output buffer started on `wp`); the credit text stays. A card that still arrives split is rendered on the client instead of hydrated, so it no longer logs a hydration error.
- Article cards no longer log "A tree hydrated but some attributes of the server rendered HTML didn't match" for their image. Image Source Control's `captions.min.js` restyles each credit (after `DOMContentLoaded`, on load and resize), which can land between the card's `imageHtml` snapshot and React's asynchronous hydration. The image wrapper now has `suppressHydrationWarning`; React never rewrote that markup, so only the warning goes (visible in the development React build that prerelease deploys).

## [1.8.0] - 2026-12-03

### Added

- Link teilen (`vvp/share-link`): new module for any page. Settings: „Titel“ (default „Teile die Aktion!“), „Text“, „Link (optional)“ (empty means the current page; a path like `/weihnachten/` is completed to the full address; only http(s) links are used) and „QR-Beschriftung“ (default „Scan mit dem Handy“). On desktop it shows a QR code of the link, so the page can be opened on a phone, with its label, the title, the text, the link itself and a „Link kopieren“ button. After a click the button fades into plain text „Link kopiert!“ for 2 seconds (its background fades away and only the second word crossfades, „Link“ stays in place), then fades back; screen readers hear „Link kopiert!“, and copy errors are still shown below the buttons. „Teilen“ is only shown where the browser supports the share sheet. On phones and tablets (touch devices) there is no QR code, and „Teilen“ opens the system share sheet as the main button. The QR code is generated in the browser (uqr library), so no third-party service sees the page. Plausible events `Link Shared` (`method: native-share`, `url`) and `Link Copied` (`location: share`, `url`), with the same names and props as the crowdfunding app's share buttons, so both count towards the same goals; no events in the Visual Builder or Storybook. The events only show in Plausible once they are set up as goals for volksverpetzer.de.
- Spenden-Formular: A/B test of the Stripe button's label. New settings „Button-Text (optional)“ (default „Mit Karte/SEPA spenden“, variant A), „A/B-Test: Name (optional)“ and „A/B-Test: Button-Text Variante B“. With a name and a variant B label set, each page view shows A or B at random (50/50), picked in the browser since the page HTML is cached; nothing is stored on the device (no cookie, no localStorage). After a Stripe payment that leaves the page, the return URL carries the variant, so the events after the return count for the variant the checkout started under. Every Plausible event of the form then carries `experiment` (the test's name) and `variant` (A/B), so goals can be broken down by variant; `experiment` and `variant` must be added as custom properties in Plausible once. The PayPal buttons can't be tested (drawn by PayPal's SDK). The Visual Builder preview shows variant A. The variant picking is a shared helper (`src/utils/experiment.ts`) for tests in other modules. See the README („Spenden-Formular: A/B-Test des Button-Texts“).
- Spenden-Formular sends Plausible events, named like the crowdfunding app's (crowdfunding.volksverpetzer.de), so /weihnachten and the crowdfunding site can be compared with the same goals: `Donation Option Selected` (`amount`, `type` preset/custom), `Checkout Button Viewed`, `Checkout Attempted`, `Checkout Embedded Mounted`, `Checkout Failed` (`reason`), `Checkout Error` (`message`), `DonateConversion` (`amount`) and `Steady` (`amount`); the last two have the same names as the app's events, which go to the same Plausible site. Every event carries `campaign` and `interval` (once/month); checkout and success events also `provider` (stripe/paypal). No events in the Visual Builder or Storybook. The events only show in Plausible once they are set up as goals for volksverpetzer.de.
- Spendenfortschritt: new setting „Überschrift (optional)“, shown above the bar. Placeholders fill in the bar's numbers and update with it (polling and after a donation on the page): `{gesammelt}` (raised so far), `{ziel}` (goal), `{fehlt}` (left to the goal) and `{prozent}` (share of the goal), e.g. „Schon {gesammelt} von {ziel} gesammelt!“ → „Schon 7.340 € von 20.000 € gesammelt!“. Text in `<small>…</small>` is shown smaller, grey and not bold, like the bar's „von 20.000 €“, e.g. „Monatlich: {gesammelt} <small>von {ziel}</small>“; only this tag is recognised, other HTML is still shown as text. With a headline set, the bar's own „7.340 € von 20.000 €“ line is hidden, since the placeholders show the amounts; without one it stays. Screen readers still get the amounts from the bar.

### Changed

- Spenden-Formular: the amounts are the design system's PillGroup (`@volksverpetzer/ui-web`, `color="accent"`) instead of this plugin's own buttons: a radio group with arrow-key navigation, still in a 3-column grid, and reachable with Tab while no amount is selected (e.g. while typing a custom amount). The selected amount is filled solid pink with white text (as on crowdfunding.volksverpetzer.de and in the app's contact form); hover and focus are pink. The unselected amounts and the custom amount field have the design system's `borderControl` edge (`#6F94A6`, 3.25:1 on white). The custom amount field moved to its own full-width row below the amounts, also pill-shaped.
- Spenden-Formular, monthly mode: one Steady button instead of one per plan. The donor picks the amount in the presets above, then chooses „Mit Karte/SEPA spenden“ (the same label as in one-time mode) or „Mit Steady unterstützen“ right below it, without an „oder“ divider. The Steady button links to the plan whose amount matches the selected preset; for a custom amount or a preset without a plan it is disabled, with a hint listing the Steady amounts („Steady gibt es nur für 3, 8, 12, 20 oder 30 € im Monat.“). Without a Stripe key, the presets are shown without the custom amount field. The button looks like Volksverpetzer's "Unterstützen mit Steady" buttons: Steady coral (`#ff7264`), uppercase label in Steady's dark ink (`#291e38`, for WCAG AA contrast; white on the coral is only 2.68:1), the white Steady "S" mark with a dark divider, the same pill shape and width as the Stripe button. The ids of the custom amount field and the Steady hint are unique per form, so two donation modules on one page no longer share them.
- Spenden-Formular: a custom amount that isn't a whole number of euros („3,50“) is no longer rounded (to 4 €); the buttons are disabled and the form shows „Bitte einen ganzen Euro-Betrag eingeben, z. B. 35.“ „12,00“ still works. The PayPal buttons are greyed out and can't be clicked while the amount is invalid. The field opens the numeric keyboard. Focusing the custom amount field deselects the preset and disables the Steady button right away; leaving it empty selects the preset again.
- Spendenfortschritt: the progress bar track (background and border) is light pink `#F5E2EC` (the design system's `surfaceAccent` token, `--vvp-surface-accent`) instead of grey and light blue.
- Trending Beiträge and Trending Liste rank articles by unique visitors from Plausible instead of WordPress Popular Posts, over a rolling window ending now (the last 24 hours, 7 or 30 days). Needs `VVP_PLAUSIBLE_TOKEN` (a Plausible Stats API key) in `wp-config.php`; without it, or while Plausible is unavailable, both modules keep using WordPress Popular Posts.
- `@volksverpetzer/design-tokens` 1.1.0 and `@volksverpetzer/ui-web` 1.0.1 (from 0.11.0 / 0.17.0): components take `color` (and Button `variant` solid/tonal/outline) instead of a combined `variant`. The new tokens `surfaceAccent`, `accentText`, `borderAccent` and `borderControl` are mapped in `vvp-tokens.css`. Badge classes rendered by `CardRenderTrait.php` are unchanged.
- Bumped dependencies: `@stripe/stripe-js` 10.5.0, vite, eslint, cspell and transitive updates. The `@divi/*` packages stay at their current versions, because `@divi/types` 1.0.14 still breaks the type check.

### Fixed

- Instagram cards: clicks on „Auf Instagram ansehen“, links in the caption and the link shown for a broken image count as outbound link clicks in Plausible again. The fullscreen view stopped these clicks before they reached Plausible's listener. A video slide whose thumbnail failed to load no longer starts the video on hover, which replaced the link to Instagram before it could be clicked ([#284](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/284)).
- Link teilen: the QR code no longer moves down by a few pixels when „Link kopiert!“ appears. The message line below the buttons took the theme's line height (38 px on volksverpetzer.de) instead of the 21 px reserved for it, so the box grew and the vertically centred QR code moved.

## [1.7.0] - 2026-11-25

### Added

- Spenden-Formular: new setting „Spendenart“ (Einmalig / Monatlich). „Monatlich“ starts a monthly Stripe subscription through the crowdfunding app (only its first payment counts towards the campaign) and hides PayPal. New setting „Steady-Pläne“: one `Betrag=Plan-ID` per line; in monthly mode each plan is shown as a „<Betrag> € / Monat“ button linking to `https://steady.page/plans/<Plan-ID>` (e.g. the campaign's hidden plans). With only Steady plans and no Stripe key, the amount picker is hidden.
- Article cards (ContentOverview feed, Trending, Related, Artikelkarte — not the hero) show a small info icon in the top-right corner of the image (clear of the white logo bar along the bottom of our featured images) when it has an Image Source Control credit, like vvp_app's image credit badge. Clicking it opens a "Bildquelle" popover with the source, the licence and a link to the source URL (http(s) only), without following the card link; it closes on a second click, Escape or a click elsewhere. The hero keeps ISC's own credit overlay, moved to the image's top-right corner on these cards (article pages' hero images keep ISC's bottom-right position).
- Podcast banner on the start page: a custom player instead of the browser's own `<audio controls>`, which looked different in every browser. It matches the player on audio.volksverpetzer.de: a round play/pause button with a spinner while buffering, a progress slider for seeking, and elapsed/total time underneath ([#248](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/248)).

### Changed

- `@volksverpetzer/design-tokens` 0.11.0 and `@volksverpetzer/ui-web` 0.17.0: `styles/main.css`, which every page loads, now also contains ui-web's Callout styles (`vvp-ui-callout`) and the new `--vvp-warning` / `--vvp-success` colours, plus a `--vvp-link-text` alias (the Callout colours came with design-tokens 0.10.0; 0.11.0 only adds the region map colours, which these modules don't load). vvp_wp_patches uses the Callout classes for the old WPBakery message boxes in articles.
- Article card footer (ContentOverview feed, Trending, Related, Artikelkarte — hero and regular) is laid out like the Instagram and YouTube cards' footers: the category is a badge on the left that opens the category archive (Prüfpunkt articles show their Prüfpunkt badge there instead, and the category as linked plain text in front of the date), and date and reading time sit on the right, separated by a "|". The hero no longer right-aligns the whole footer. When the badges and the meta data don't fit one line, the meta data wraps to a second, right-aligned line.
- Instagram card footer: the Instagram badge stays on the left; date and the copy-link button sit right-aligned, separated by "|". The media type (Foto/Video/Karussell) is no longer shown — it's evident from the card itself.
- Podcast banner (ContentOverview) is as compact as the YouTube card: no extra padding around the artwork, the square artwork has the YouTube thumbnail's height, and the summary is clamped to 3 lines. Mobile is unchanged ([#247](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/247)).
- Instagram cards count an opened fullscreen view once per card in Plausible, like swipes and video plays, instead of on every reopen. Opening fullscreen by clicking the card body or footer now counts too. All Plausible calls (including the „Nur Artikel Filter“ toggle) go through the shared helpers in `src/utils/plausible.ts` ([#250](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/250)).
- Bumped dependencies: `@volksverpetzer/ui-web` 0.16 (then 0.17, see above), `@wordpress/hooks` and `@wordpress/i18n`, storybook, vite and transitive updates. The `@divi/*` packages stay at their current versions, because `@divi/types` 1.0.14 breaks the type check. `uuid` is forced to 11.1.1 or later (GHSA-w5hq-g745-h8pq, via `@wordpress/blocks`). The open tinymce and showdown alerts come from the Divi packages and have no fix that can be applied here ([#247](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/247), [#261](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/261), [#267](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/267)).

### Fixed

- Spenden-Formular: the "oder über Steady" heading above the Steady plans and the "oder" between the Stripe and PayPal buttons use the dark text color. They were set in the light blue surface color and hard to read.
- Dropdown settings in the Visual Builder can be changed again: "Spendenart" (Einmalig/Monatlich) in Campaign Donate, "Icon" and "Darstellung" in CTA Box, "Layout" in Author Profile, and "Zeitraum" in Trending Items and Trending List. Their options were defined as a list, the format of Divi's checkbox fields, but Divi's select field expects them keyed by value, so clicking an entry didn't set it.
- Spenden-Formular: the API base URL help text names the right example domain (`crowdfunding.volksverpetzer.de`, not `crowdfund.`).
- Campaign Progress stretches to the full width of its column. In a Divi 5 column with centered alignment the bar shrank to the width of the "0 € von 20.000 €" line.
- Artikelkarte fills the height of its column, so in a Loop grid (e.g. category archives) shorter cards no longer stop above the cell's bottom and all footers line up.
- Related items ("Passende Artikel dazu"): a failed fetch from the recommendation API no longer empties the section. The last good list is kept for 30 days and shown while the API is unavailable, the failure reason (timeout, HTTP status, unexpected body, no results matching a published post) is written to the PHP error log as `[VVP RelatedItems] post <id>: …`, and editors, who always see the uncached origin render, no longer get an empty result cached for 5 minutes.
- Spenden-Formular: after a PayPal payment the donor sees the thank-you screen whenever PayPal has captured the money, even if the crowdfunding app couldn't record it right away (its PayPal webhook records it later). Previously the form showed „PayPal-Zahlung fehlgeschlagen.“ and the donor might pay twice. Works with old and new crowdfunding deployments ([#260](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/260), [vvp_crowdfunding#109](https://github.com/Volksverpetzer/vvp_crowdfunding/pull/109)).

## [1.6.0] - 2026-11-04

### Added

- Artikelkarte (`vvp/article-card`): new module that renders the current post as the ContentOverview feed card. Placed inside a Divi 5 Loop (query type "Current Page"), it replaces the Divi Blog module on archive templates such as author pages, keeping the main query's filtering and pagination. Outside a Loop on a single-post Theme Builder template it falls back to the post being viewed.
- Artikelkarte: "Als Aufmacher (Hero) anzeigen" toggle for the front-page lead story — larger title (as `<h2>`) and text, roomier padding, framed like the regular cards but without their hover effect, the meta data footer right-aligned, an unclamped excerpt, a larger image size, and the image loads eagerly with `fetchpriority="high"` instead of lazily, since the hero image is typically the page's largest (LCP) element. Only the first hero card on a page gets the hero layout. The hero always shows its image credit (Image Source Control): the card carries the `show-source` class that the site's ISC CSS requires, instead of relying on a CSS class in the module settings.

### Changed

- Article cards (ContentOverview, TrendingItems, RelatedItems, Artikelkarte) and TrendingList entries open internal links, including category links, in the same tab; only external links (e.g. Prüfpunkt articles) still open a new tab.
- All article cards (ContentOverview feed, Trending, Related, Artikelkarte) show their authors on a line under the title ("von …", a little further below the title, like the Divi Blog module's post meta) instead of appended to the excerpt. The rest of the meta data (Prüfpunkt badge, category, date, reading time) sits in a footer at the bottom of the card, laid out like the Instagram card's footer — right-aligned on the hero.
- Trending and Related render their cards on the server through the same code as the feed and the Artikelkarte (`ContentOverview::render_article_card()`), hydrated by `content-overview-frontend.js`. Their cards now show the same excerpt (the Yoast meta description), authors (PublishPress co-authors included) and image credits as the feed, and no longer leave an empty box until JavaScript has loaded. They cache only the post IDs, so edits to a post show up right away, and their caches from earlier versions are invalidated once on update. `trending-items-frontend.js` and `related-items-frontend.js` are gone.
- Article card images come with `srcset`/`sizes`, so browsers load a size that fits the card instead of always the 768px (feed) or 1024px (hero) version.
- ContentOverview excludes the post the hero Artikelkarte actually rendered, instead of assuming the hero is the newest published post, so a hero Loop showing e.g. a sticky post no longer duplicates it in the feed and hides the newest article. The newest-post assumption remains the fallback for the legacy Divi Blog hero.
- Module icons in the Visual Builder use the Volksverpetzer accent colour (`--vvp-color-accent`, default `#DB2685`) instead of Divi's teal, so our modules stand out in the module inserter.
- Campaign Donate loads Stripe.js from the `endive` release train (`@stripe/stripe-js` 10), matching the crowdfunding backend's switch to Stripe API `2026-10-28.endive` ([vvp_crowdfunding#89](https://github.com/Volksverpetzer/vvp_crowdfunding/pull/89)).
- Bumped dependencies, including `@wordpress/hooks` 5.1, `@wordpress/i18n` 7.1, `@stripe/stripe-js` 10.2.1, `@volksverpetzer/ui-web` 0.15, the `@divi/*` packages, `vitest` 5.1, and `happy-dom` 21 (dev-only, fixes a Dependabot security alert) ([#223](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/223), [#237](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/237)).

### Removed

- The unused YouTube variant of the article card (`type: "youtube"`): YouTube videos in the feed render as the YouTube banner.

### Fixed

- Instagram cards stayed on their grey loading placeholder forever when the media proxy hung without answering. A slide image that hasn't loaded after 8 seconds now shows the "Bild nicht verfügbar — auf Instagram ansehen" fallback, and is still swapped in if it arrives later. Each slide image is also requested only once, instead of again on every state change while still pending.
- Image credits (Image Source Control) on article cards disappeared after the page loaded: the plugin wraps our `<img>` with the credit, which made React's hydration fail and re-render the bare image. The cards now keep the server's image markup as-is when hydrating.
- Article cards whose image credit links to its source (Image Source Control's "Image Source URL", or a licence URL) were split by the browser: the credit link sat inside the card's link, which HTML doesn't allow, so the title, excerpt and footer fell out of the card link. Links inside a card's image are now unwrapped after Image Source Control adds the credit (`the_content`, priority 30), keeping the credit text; cards that still arrive split are repaired before hydrating.
- Artikelkarte rendered nothing inside a Divi 5 Loop: Divi doesn't switch the global post while rendering a Loop, so the card now reads the current Loop item's post ID from the `__loop_post_id` attribute Divi stamps on each Loop item.
- Module icons in the Visual Builder's module inserter now match Divi's own icons: redrawn as filled shapes on Divi's 16×16 grid, so they are no longer white, cropped or oversized.

## [1.5.0] - 2026-10-08

### Added

- TrendingItems: optional section heading ("Überschrift" text, default "Trending", and "Überschrift anzeigen" toggle, off by default), styled like the ContentOverview heading, with a Lucide arrow-up-right icon next to it.
- ContentOverview: "Überschrift" setting for custom heading text (replacing "Das Neueste"), and "Überschrift anzeigen" to hide the heading entirely.
- ContentOverview: the Visual Builder editor preview now reflects the module's own settings (content types, item count, load-more, headline) against representative mock data, instead of always showing the same fixed layout.

### Changed

- Bumped dependencies (`@storybook/react-vite`, `storybook`, `vitest`, `@vitest/coverage-v8`, `cspell`, `pnpm`, `@volksverpetzer/ui-web`); `eslint`, `typescript`, and the `@divi/*` packages were left as-is (the latter's latest patch ships broken type declarations).
- Migrated hardcoded CSS spacing and color values across ContentOverview, ArticleCard, and several other modules onto the shared `@volksverpetzer/design-tokens` custom properties, so they track brand/theme changes instead of drifting independently.
- Date/reading-time/author meta text now renders via `@volksverpetzer/ui-web`'s new `MetaText` component instead of a plain styled `<span>`, so it looks the same everywhere that role appears.
- Storybook: `ArticleCard` and `InstagramSlideshow` stories no longer force a 360px max-width, so they render at the same full-grid-cell width they actually have in production.

### Fixed

- ContentOverview: the Podcast card's artwork was squeezed into a small column on mobile instead of spanning the card, unlike every other full-width feed card. Below 700px it now stacks the artwork as a full-width 16:9 image above the title/summary, matching the Instagram card's layout.
- ContentOverview: the Podcast card's artwork was capped at a fixed 190px regardless of how wide its column grew, leaving a visible gap of empty padding next to the image on wider viewports (e.g. ~1000px). It now scales to fill its column.
- ContentOverview: the Podcast card's mobile layout fix above had a gap at 640–699px wide, where a pre-existing desktop rule re-centered the content instead of leaving it stretched full-width. That rule now only applies at ≥700px, matching the mobile breakpoint.

## [1.4.0] - 2026-09-29

### Added

- **Audio-Player** (`vvp/audio-embed`) Divi 5 module, replacing the hand-written Code module (`<iframe height="100">`) previously used in the article Theme Builder template. Sizes itself to the actual vvp_wp_audio_converter player height via `postMessage`, so an article with no audio yet leaves no visible gap instead of a fixed empty box.
- Audio-Player: static placeholder mockup in the Visual Builder instead of a live iframe against a fake slug, which used to leave the module looking completely empty while editing.
- Audio-Player: "Fehlerkarte anzeigen" setting — opt individual embeds into a visible "Audio nicht verfügbar" card for visitors when an article has no audio yet, instead of the default silent collapse (requires [vvp_wp_audio_converter#44](https://github.com/Volksverpetzer/vvp_wp_audio_converter/pull/44)).
- `VVP_Divi_Cache_Prewarm`: pre-warms Divi's per-post et-cache (dynamic CSS) right after a post is published or edited, instead of leaving that first, more expensive compile to whichever visitor's request happens to hit it first. Fires one non-blocking internal request to the post's permalink from a short-delayed `wp_schedule_single_event()`, so a save-time Bunny edge cache purge has time to propagate before the warm request lands.
- ContentOverview: "Anzahl der Einträge" setting controls how many items show initially (and the "Load more" batch size, default 24); a "Mehr laden" button reveals more pre-rendered items client-side. Podcast episodes beyond the latest one now render as their own feed items instead of only ever showing one, and the "Nur Artikel" filter toggle auto-hides when the module is configured to show just a single content type (e.g. a podcast-only page).
- ContentOverview: "\"Mehr laden\" anzeigen" setting to toggle the "Load more" button off entirely, e.g. for a page that only ever wants a fixed-size feed.

### Fixed

- Author Profile, Campaign Donate, Campaign Progress, ContentOverview, Fact Check Search, Related Items, and Trending Items were all silently ignoring their Design-tab decoration settings (Sizing, Spacing, Border, Background, etc.) — the same bug already fixed for CTA Box in [#171](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/171), which had never been applied to the other modules. `ModuleStylesTrait::module_styles()` and the Visual Builder `styles.tsx` now actually render those styles for all of them.

## [1.3.0] - 2026-09-07

### Added

- **CTA Box** Divi 5 module ([#167](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/167)), with a follow-up fix for decoration styles (max-width, spacing, border, etc.) being ignored ([#171](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/171)).
- ContentOverview: content-type filter, plus a fix for Prüfpunkt badge styling ([#168](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/168)).
- Trending Liste now shows co-authors via PublishPress Authors ([#150](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/150)).

### Changed

- Adopted the shared Volksverpetzer design system across components — CampaignProgress's ProgressBar, badge category colors, Card/Alert, InputButton for fact-check search — with several `design-tokens`/`ui-web` bumps along the way ([#147](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/147), [#148](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/148), [#149](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/149), [#160](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/160), [#162](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/162), [#166](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/166), [#170](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/170)).
- ContentOverview's YouTube feed cards now stretch full width ([#159](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/159)).
- Bumped dependencies and upgraded the build toolchain to Node 24 ([#145](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/145)).

### Fixed

- Fixed multi-author display in TrendingList and ContentOverview ([#157](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/157)).
- Fixed a duplicate React key in the TrendingList "Three Entries" story ([#163](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/163)).
- Fixed the Instagram carousel getting stuck on an infinite loading shimmer ([#165](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/165)).
- Fixed ui-web components silently ignoring brand color tokens ([#169](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/169)).

## [1.2.0] - 2026-08-04

### Added

- Campaign Donate and Campaign Progress: Stripe redirect-based payments (3D Secure, Klarna, Sofort, Bancontact, giropay) no longer leave the WP page, button/preset layout and styling were polished, the default preset selection and thank-you text were adjusted, and the Divi-configured goal now always takes precedence over the campaign API's goal.

### Changed

- Removed the editor-only config-hint/notice boxes from all modules ([#131](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/131)).
- Replaced the 944-line hand-rolled component preview page with Storybook, with a full-width, responsive preview during the transition ([#126](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/126), [#127](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/127)).
- Simplified the article card footer per design feedback ([#120](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/120)).

### Fixed

- Fixed a `build.mjs` race where parallel bundle builds could corrupt `styles/main.css` by writing to the same output path ([#121](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/121)).

## [1.1.0] - 2026-07-28

First release with a maintained changelog; entries cover everything since v1.0.6.

### Added

- **Campaign Progress** and **Campaign Donate** Divi 5 modules ([#104](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/104)).
- **Related Items** module ("Passend dazu") ([#102](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/102)).
- PayPal option in Campaign Donate ([#108](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/108)).

### Changed

- ContentOverview now filters the YouTube feed to regular videos by duration instead of relying only on a Shorts probe ([#109](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/109)).
- Campaign Progress preview fills to 50% with a simplified hint, and the donate button was moved out of Campaign Progress into Campaign Donate; both live-update in the builder ([#107](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/107), [#108](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/108)).
- Colocated the ArticleCard styles in `shared/ArticleCard.scss` ([#99](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/99)).
- Updated build dependencies (eslint, postcss, sass) ([#101](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/101)).
- Related Items now resolves the current post via `get_queried_object_id()` instead of `get_the_ID()`, fixing lookups under the Divi Theme Builder ([#114](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/114)).
- Related Items falls back to the Yoast meta description when a post's excerpt is empty ([#115](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/115)).
- Bumped further build dependencies.

### Fixed

- Field values were read from the wrong `attrs` path and always fell back to the empty/placeholder default ([#105](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/105)).
- The same `attrs.<name>.innerContent` path bug in the pre-existing modules ([#106](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/106)).
- Related Items now purges a post's own cache on publish/update ([#103](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/103)).
- Related Items caches empty/failed fetch results for 5 minutes instead of 6 hours, so a transient upstream failure no longer sticks around all day ([#111](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/111)).
- Related Items' cache key is now versioned (`CACHE_VERSION`), so a code change that affects what gets cached can invalidate every existing entry immediately on deploy instead of waiting out the TTL or relying on a manual post re-save ([#116](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/116)).
- Trending List and Trending Items now cache an empty result (WPP inactive/misconfigured, or a range with no matching posts) for 5 minutes instead of the full 1-hour TTL — the same failure mode fixed for Related Items in #111.
- Whitespace fix in Campaign Progress.

### Infrastructure

- Both deploy workflows now purge the Bunny CDN cache for this plugin's assets after each deploy. Bunny previously ignored the `?ver=` cache-buster and served the plugin's JS/CSS for up to 30 days regardless of how many times it was redeployed ([#117](https://github.com/Volksverpetzer/vvp_divi5_extensions/pull/117)).

[Unreleased]: https://github.com/Volksverpetzer/vvp_divi5_extensions/compare/v1.9.0...HEAD
[1.9.0]: https://github.com/Volksverpetzer/vvp_divi5_extensions/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/Volksverpetzer/vvp_divi5_extensions/compare/v1.7.0...v1.8.0
[1.7.0]: https://github.com/Volksverpetzer/vvp_divi5_extensions/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/Volksverpetzer/vvp_divi5_extensions/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/Volksverpetzer/vvp_divi5_extensions/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/Volksverpetzer/vvp_divi5_extensions/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/Volksverpetzer/vvp_divi5_extensions/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/Volksverpetzer/vvp_divi5_extensions/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/Volksverpetzer/vvp_divi5_extensions/compare/v1.0.6...v1.1.0
