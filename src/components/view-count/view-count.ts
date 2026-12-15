/** The app server's Plausible proxy; the page path and a "/" follow. */
export const DEFAULT_STATS_URL = "https://volksverpetzer-app.de/proxy/stats";

/**
 * The stats proxy URL for a page path: `<base>/<path>/`. The proxy's route
 * needs the trailing slash. Null for the front page or an empty path, which
 * have no article to count, and for a base that isn't http(s).
 */
export const statsUrl = (base: string, path: string): string | null => {
  const root = (base.trim() || DEFAULT_STATS_URL).replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(root)) return null;
  const trimmed = path.trim().replace(/^\/+|\/+$/g, "");
  if (!trimmed) return null;
  return `${root}/${trimmed}/`;
};

/** The pageviews from a stats response, or null if it has none. */
export const parseCount = (data: unknown): number | null => {
  const value = (data as { pageviews?: unknown } | null)?.pageviews;
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : null;
};

/** Divi text fields store strings; anything not a whole number means 0. */
export const parseMinViews = (raw: unknown): number => {
  const n = Number.parseInt(String(raw ?? "").trim(), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Shown only when there are views and at least `minViews` of them. */
export const shouldShow = (count: number | null, minViews: number): boolean =>
  count !== null && count > 0 && count >= minViews;

/** German thousands separator, like the old counter: 4812 -> "4.812". */
export const formatCount = (count: number): string =>
  count.toLocaleString("de-DE");
