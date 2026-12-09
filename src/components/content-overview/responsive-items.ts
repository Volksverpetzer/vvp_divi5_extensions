/**
 * Per-breakpoint "Anzahl der Einträge" (itemsToShow) handling, shared by the
 * Visual Builder preview (edit.tsx), the frontend "Mehr laden" script
 * (frontend.tsx) and mirrored server-side in RenderCallbackTrait.php.
 *
 * The rendered HTML is identical for every device (it is page-cached), so the
 * per-breakpoint initial count is applied with CSS: an item past a
 * breakpoint's count gets a `vvp-co--hide-<breakpoint>` class, and style.css
 * hides that class inside the matching media query. Items past the largest
 * count carry the `hidden` attribute instead and are hidden everywhere.
 *
 * Breakpoints follow Divi 5's defaults (phone ≤ 767px, tablet ≤ 980px). Keep
 * PHONE_MAX / TABLET_MAX in sync with the media queries in style.css.
 */

export const BREAKPOINTS = ["desktop", "tablet", "phone"] as const;
export type Breakpoint = (typeof BREAKPOINTS)[number];
export type ItemsToShowByBreakpoint = Record<Breakpoint, number>;

export const DEFAULT_ITEMS_TO_SHOW = 24;
export const MAX_ITEMS_TO_SHOW = 60;
export const PHONE_MAX = 767;
export const TABLET_MAX = 980;

export const hideClass = (breakpoint: Breakpoint): string =>
  `vvp-co--hide-${breakpoint}`;

const parseCount = (raw: unknown): number | null => {
  const n = parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, MAX_ITEMS_TO_SHOW) : null;
};

/**
 * Resolve itemsToShow for each breakpoint from the module's responsive attr
 * (`{ desktop: { value }, tablet: { value }, phone: { value } }`). An empty or
 * invalid value inherits from the next-larger breakpoint, as Divi does.
 */
export const resolveItemsToShow = (
  innerContent: Partial<Record<string, { value?: unknown }>> | undefined,
): ItemsToShowByBreakpoint => {
  const desktop =
    parseCount(innerContent?.desktop?.value) ?? DEFAULT_ITEMS_TO_SHOW;
  const tablet = parseCount(innerContent?.tablet?.value) ?? desktop;
  const phone = parseCount(innerContent?.phone?.value) ?? tablet;
  return { desktop, tablet, phone };
};

export const maxItemsToShow = (counts: ItemsToShowByBreakpoint): number =>
  Math.max(counts.desktop, counts.tablet, counts.phone);

/**
 * Initial visibility of the non-pinned item at `rank` (0-based, newest
 * first): `hiddenEverywhere` → render with the `hidden` attribute;
 * otherwise `hideOn` lists the breakpoints whose count it exceeds.
 */
export const visibilityForRank = (
  rank: number,
  counts: ItemsToShowByBreakpoint,
): { hiddenEverywhere: boolean; hideOn: Breakpoint[] } => {
  if (rank >= maxItemsToShow(counts)) {
    return { hiddenEverywhere: true, hideOn: [] };
  }
  return {
    hiddenEverywhere: false,
    hideOn: BREAKPOINTS.filter((bp) => rank >= counts[bp]),
  };
};

/** The Divi breakpoint the given viewport width falls into. */
export const breakpointForWidth = (width: number): Breakpoint => {
  if (width <= PHONE_MAX) return "phone";
  if (width <= TABLET_MAX) return "tablet";
  return "desktop";
};
