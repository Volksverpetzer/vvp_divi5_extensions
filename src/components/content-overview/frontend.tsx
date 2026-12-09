/**
 * HYDRATION GUARDRAIL — read before editing the hydrated components below.
 *
 * ArticleCard, PodcastBanner and YouTubeBanner are mounted with `hydrateRoot`
 * over static HTML that PHP emits in CardRenderTrait.php. React then requires
 * its output to byte-match that PHP markup; any divergence throws a hydration
 * mismatch (e.g. minified React error #418) and the subtree is re-rendered.
 *
 * When changing a hydrated component, mirror the change in CardRenderTrait.php
 * and avoid the two patterns that silently break the match:
 *   1. Adjacent dynamic text — `{a} {b}` or `text {expr}` render as separate
 *      text nodes that React separates with a `<!-- -->` marker PHP can't
 *      reproduce. Collapse into one node: `{`${a} ${b}`}`.
 *   2. Inline `style={{…}}` — React serialises styles differently from a
 *      hand-written PHP string (`margin-right:4px` vs `margin-right: 4px;`).
 *      Use a CSS class instead.
 *
 * The image wrapper is exempt: its server markup is passed back in verbatim
 * (`imageHtml`), since other plugins may rewrite the <img> after PHP renders it.
 *
 * Components mounted with `createRoot` (InstagramSlideshow, trending, etc.) are
 * exempt — they re-render from scratch and never hydrate PHP markup.
 */
import * as React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { InstagramSlideshow } from "./InstagramSlideshow";
import { PodcastBanner } from "./PodcastBanner";
import { YouTubeBanner, type YouTubeBannerProps } from "./YouTubeBanner";
import { trackEvent } from "../../utils/plausible";
import { BREAKPOINTS, breakpointForWidth, hideClass } from "./responsive-items";
import {
  ArticleCard,
  type ArticleCardProps,
  isSplitCard,
  unwrapImageLinks,
} from "../shared/ArticleCard";

const initArticleCards = () => {
  const mounts = document.querySelectorAll(
    '.vvp-co-article-mount:not([data-article-initialized="true"])',
  );
  mounts.forEach((mount) => {
    mount.setAttribute("data-article-initialized", "true");
    const rawProps = mount.getAttribute("data-article-props");
    if (rawProps) {
      try {
        const props: ArticleCardProps = JSON.parse(rawProps);
        // Reuse the server's image markup as-is: plugins like Image Source
        // Control wrap the <img> with its credit after PHP renders it, and
        // re-rendering the bare <img> would fail hydration and drop the credit.
        // Not `:scope > a > …`: a split card (see unwrapImageLinks) has the
        // wrapper outside the card link.
        const imageWrap = mount.querySelector(".vvp-co__feed-image-wrap");
        const split = isSplitCard(mount);
        if (imageWrap) unwrapImageLinks(imageWrap);
        const imageHtml = imageWrap?.innerHTML;
        const card = <ArticleCard {...props} imageHtml={imageHtml} />;
        if (split) {
          mount.replaceChildren();
          createRoot(mount).render(card);
        } else {
          hydrateRoot(mount, card);
        }
      } catch (e) {
        console.error("Failed to parse article card props", e);
      }
    }
  });
};

const initInstagramSlideshows = () => {
  const mounts = document.querySelectorAll(
    '.vvp-co-ig-mount:not([data-ig-initialized="true"])',
  );
  mounts.forEach((mount) => {
    mount.setAttribute("data-ig-initialized", "true");
    const rawProps = mount.getAttribute("data-ig-props");
    if (rawProps) {
      try {
        const props = JSON.parse(rawProps);
        createRoot(mount).render(<InstagramSlideshow {...props} />);
      } catch (e) {
        console.error("Failed to parse Instagram slideshow props", e);
      }
    }
  });
};

const initPodcastBanners = () => {
  const mounts = document.querySelectorAll(
    '.vvp-co-podcast-mount:not([data-podcast-initialized="true"])',
  );
  mounts.forEach((mount) => {
    mount.setAttribute("data-podcast-initialized", "true");
    const rawProps = mount.getAttribute("data-podcast-props");
    if (rawProps) {
      try {
        const props = JSON.parse(rawProps);
        hydrateRoot(mount, <PodcastBanner {...props} />);
      } catch (e) {
        console.error("Failed to parse podcast banner props", e);
      }
    }
  });
};

const initYouTubeBanners = () => {
  const mounts = document.querySelectorAll(
    '.vvp-co-yt-banner-mount:not([data-yt-banner-initialized="true"])',
  );
  mounts.forEach((mount) => {
    mount.setAttribute("data-yt-banner-initialized", "true");
    const rawProps = mount.getAttribute("data-yt-banner-props");
    if (rawProps) {
      try {
        const props: YouTubeBannerProps = JSON.parse(rawProps);
        hydrateRoot(mount, <YouTubeBanner {...props} />);
      } catch (e) {
        console.error("Failed to parse YouTube banner props", e);
      }
    }
  });
};

const LS_KEY = "vvp_co_articles_only";

const applyArticlesFilter = (grid: Element, checked: boolean) => {
  grid.classList.toggle("vvp-co__feed-grid--articles-only", checked);
};

const initArticlesToggle = (wrapper: Element) => {
  const toggle = wrapper.querySelector<HTMLInputElement>(
    ".vvp-co__toggle-input",
  );
  const track = wrapper.querySelector<HTMLElement>(".vvp-co__toggle-track");
  const grid = wrapper.querySelector<HTMLElement>(".vvp-co__feed-grid");
  if (!toggle || !track || !grid) return;

  const apply = (checked: boolean) => {
    toggle.checked = checked;
    track.classList.toggle("is-on", checked);
    applyArticlesFilter(grid, checked);
  };

  let stored = false;
  try {
    stored = localStorage.getItem(LS_KEY) === "true";
  } catch (_) {}
  apply(stored);

  toggle.addEventListener("change", () => {
    try {
      localStorage.setItem(LS_KEY, String(toggle.checked));
    } catch (_) {}
    if (toggle.checked) {
      trackEvent("Nur Artikel Filter", { action: "aktiviert" });
    }
    apply(toggle.checked);
  });
};

const initToggles = () => {
  document
    .querySelectorAll<HTMLElement>(
      ".vvp-co__wrapper:not([data-toggle-initialized])",
    )
    .forEach((wrapper) => {
      wrapper.setAttribute("data-toggle-initialized", "true");
      initArticlesToggle(wrapper);
    });
};

/**
 * The "Mehr laden" batch size for the current viewport. Older cached markup
 * only carries `data-co-batch-size` (desktop), so fall back to that.
 */
const batchSizeFor = (button: HTMLButtonElement): number => {
  const breakpoint = breakpointForWidth(window.innerWidth);
  const fallback = parseInt(button.dataset.coBatchSize || "", 10) || 12;
  if (breakpoint === "desktop") return fallback;
  const key =
    breakpoint === "tablet" ? "coBatchSizeTablet" : "coBatchSizePhone";
  return parseInt(button.dataset[key] || "", 10) || fallback;
};

/**
 * Turn the per-breakpoint initial state (vvp-co--hide-<breakpoint> classes,
 * applied by CSS media queries — see responsive-items.ts) into plain
 * `hidden` attributes for the current breakpoint, so revealing works the
 * same everywhere from here on.
 */
const materializeResponsiveHiding = (grid: HTMLElement) => {
  const current = hideClass(breakpointForWidth(window.innerWidth));
  const classes = BREAKPOINTS.map(hideClass);
  grid.querySelectorAll<HTMLElement>(".vvp-co__feed-item").forEach((item) => {
    if (item.classList.contains(current)) item.hidden = true;
    item.classList.remove(...classes);
  });
};

const initLoadMoreButton = (button: HTMLButtonElement) => {
  const wrapper = button.closest(".vvp-co__wrapper");
  const grid = wrapper?.querySelector<HTMLElement>(".vvp-co__feed-grid");
  if (!grid) return;

  // Before the first click, CSS handles every breakpoint. After it, the
  // hiding is plain `hidden` attributes for the breakpoint active at that
  // moment, so a resize/rotation to a breakpoint with a larger count would
  // leave too few items visible. Top up to the new breakpoint's count when
  // that happens — never hide what the visitor already revealed.
  let expanded = false;
  let lastBreakpoint = breakpointForWidth(window.innerWidth);
  window.addEventListener("resize", () => {
    const breakpoint = breakpointForWidth(window.innerWidth);
    if (!expanded || breakpoint === lastBreakpoint) return;
    lastBreakpoint = breakpoint;
    const items = Array.from(
      grid.querySelectorAll<HTMLElement>(".vvp-co__feed-item"),
    );
    let missing =
      batchSizeFor(button) - items.filter((item) => !item.hidden).length;
    for (const item of items) {
      if (missing <= 0) break;
      if (item.hidden) {
        item.hidden = false;
        missing--;
      }
    }
    if (!grid.querySelector(".vvp-co__feed-item[hidden]")) {
      button.hidden = true;
    }
  });

  button.addEventListener("click", () => {
    const batchSize = batchSizeFor(button);
    materializeResponsiveHiding(grid);
    button.classList.remove(...BREAKPOINTS.map(hideClass));
    expanded = true;
    lastBreakpoint = breakpointForWidth(window.innerWidth);

    // While "Nur Artikel" is active, non-article items stay CSS-hidden
    // (applyArticlesFilter) even after their `hidden` attribute is
    // removed — revealing a batch that happens to be all non-article
    // items would otherwise make the click look like it did nothing.
    // Keep revealing items until `batchSize` of them actually become
    // visible under the current filter, or nothing is left to reveal.
    const isFiltered = grid.classList.contains(
      "vvp-co__feed-grid--articles-only",
    );
    const hiddenItems = Array.from(
      grid.querySelectorAll<HTMLElement>(".vvp-co__feed-item[hidden]"),
    );

    let revealed = 0;
    let consumed = 0;
    while (consumed < hiddenItems.length && revealed < batchSize) {
      const item = hiddenItems[consumed];
      item.removeAttribute("hidden");
      consumed++;
      if (!isFiltered || item.dataset.coKind === "article") {
        revealed++;
      }
    }

    if (consumed >= hiddenItems.length) {
      button.hidden = true;
    }
  });
};

const initLoadMore = () => {
  document
    .querySelectorAll<HTMLButtonElement>(
      ".vvp-co__load-more-btn:not([data-load-more-initialized])",
    )
    .forEach((button) => {
      button.setAttribute("data-load-more-initialized", "true");
      initLoadMoreButton(button);
    });
};

const initAll = () => {
  initArticleCards();
  initInstagramSlideshows();
  initPodcastBanners();
  initYouTubeBanners();
  initToggles();
  initLoadMore();
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAll);
} else {
  initAll();
}

document.addEventListener("et_pb_reinit_modules", initAll);
document.addEventListener("ajaxComplete", initAll);

if (document.body && "MutationObserver" in window) {
  const observer = new MutationObserver(initAll);
  observer.observe(document.body, { childList: true, subtree: true });
}
