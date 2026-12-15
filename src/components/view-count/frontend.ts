import {
  formatCount,
  parseCount,
  parseMinViews,
  shouldShow,
  statsUrl,
} from "./view-count";

/**
 * Fills one server-rendered pill with the page's Plausible count and reveals
 * it. On a failed request, an empty count or one under the minimum, the pill
 * stays hidden.
 */
export const initViewCount = async (el: HTMLElement): Promise<void> => {
  const url = statsUrl(
    el.dataset.statsUrl ?? "",
    el.dataset.path || window.location.pathname,
  );
  const value = el.querySelector<HTMLElement>(".vvp-view-count__value");
  if (!url || !value) return;

  let count: number | null = null;
  try {
    const response = await fetch(url);
    if (response.ok) count = parseCount(await response.json());
  } catch {
    return;
  }

  if (!shouldShow(count, parseMinViews(el.dataset.minViews))) return;
  value.textContent = formatCount(count as number);
  el.hidden = false;
  // Click to hide, like the old counter; it covers part of the image.
  el.addEventListener("click", () => {
    el.hidden = true;
  });
};

const initAll = () => {
  document
    .querySelectorAll<HTMLElement>(
      ".vvp-view-count:not([data-view-count-initialized])",
    )
    .forEach((el) => {
      el.setAttribute("data-view-count-initialized", "true");
      void initViewCount(el);
    });
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAll);
} else {
  initAll();
}

document.addEventListener("et_pb_reinit_modules", initAll);
