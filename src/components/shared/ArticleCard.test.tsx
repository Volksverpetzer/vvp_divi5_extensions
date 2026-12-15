import * as React from "react";
import { act } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { ArticleCard, isSplitCard, unwrapImageLinks } from "./ArticleCard";

const render = (props: Partial<React.ComponentProps<typeof ArticleCard>>) =>
  renderToStaticMarkup(
    <ArticleCard title="Titel" link="/article/" date="01.10.2026" {...props} />,
  );

describe("ArticleCard link target", () => {
  it("opens internal links in the same tab", () => {
    const html = render({ link: "/article/" });
    expect(html).not.toContain("target=");
    expect(html).not.toContain("rel=");
  });

  it("opens external links in a new tab", () => {
    const html = render({ link: "https://pruefpunkt.org/article/" });
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
  });

  it("lets an explicit external prop win over the derived value", () => {
    expect(render({ link: "/article/", external: true })).toContain(
      'target="_blank"',
    );
    expect(
      render({ link: "https://pruefpunkt.org/", external: false }),
    ).not.toContain("target=");
  });
});

describe("ArticleCard card structure", () => {
  it("is an article whose title link is the card link", () => {
    const html = render({ title: "Titel", link: "/article/" });
    expect(html).toMatch(/^<article class="vvp-co__feed-card /);
    expect(html).toContain(
      '<h3 class="vvp-co__feed-title"><a href="/article/" class="vvp-co__feed-link">Titel</a></h3>',
    );
    // The only link: its accessible name is just the title.
    expect(html.match(/<a /g)).toHaveLength(1);
  });

  it("names the link of an untitled post", () => {
    expect(render({ title: "" })).toContain(
      '<a href="/article/" class="vvp-co__feed-link" aria-label="Artikel öffnen"></a>',
    );
    expect(render({ title: "Titel" })).not.toContain("aria-label");
  });

  it("never nests links or buttons in a link", () => {
    const container = document.createElement("div");
    container.innerHTML = render({
      image_url: "https://example.org/image.jpg",
      image_credit: { source: "dpa" },
      category: "Analyse",
      category_link: "/category/analyse/",
    });
    expect(container.querySelectorAll("a a, a button")).toHaveLength(0);
    expect(
      container.querySelectorAll("[role=button], [role=link]"),
    ).toHaveLength(0);
  });
});

describe("ArticleCard category link", () => {
  const category = (category_link: string) => {
    const container = document.createElement("div");
    container.innerHTML = render({ category: "Analyse", category_link });
    return container.querySelector(".vvp-co__category")!;
  };

  it("links internal categories in the same tab", () => {
    const link = category("/category/analyse/");
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe("/category/analyse/");
    expect(link.hasAttribute("target")).toBe(false);
  });

  it("opens external category links in a new tab", () => {
    const link = category("https://pruefpunkt.org/category/x/");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("lets PHP's category_external win over the derived value", () => {
    const container = document.createElement("div");
    container.innerHTML = render({
      category: "Analyse",
      category_link: "https://volksverpetzer.de/category/analyse/",
      category_external: false,
    });
    expect(
      container.querySelector(".vvp-co__category")!.hasAttribute("target"),
    ).toBe(false);
  });

  it("never links javascript: URLs", () => {
    const label = category("javascript:alert(1)");
    expect(label.tagName).toBe("SPAN");
    expect(label.hasAttribute("href")).toBe(false);
    expect(label.classList.contains("vvp-co__category--btn")).toBe(false);
  });
});

describe("ArticleCard hero variant", () => {
  const props = {
    title: "Titel",
    link: "/article/",
    date: "01.10.2026",
    image_url: "https://example.org/image.jpg",
  };

  it("renders feed cards with a lazy image and an h3", () => {
    const html = renderToStaticMarkup(<ArticleCard {...props} />);
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain("fetchpriority");
    expect(html).toContain("<h3 ");
    expect(html).not.toContain("vvp-co__feed-card--hero");
  });

  it("renders the hero with an eager, high-priority image and an h2", () => {
    const html = renderToStaticMarkup(<ArticleCard {...props} hero />);
    // HTML attribute names are case-insensitive; React serialises
    // fetchPriority with its camelCase name, PHP writes lowercase.
    const img = html.match(/<img[^>]*>/)![0].toLowerCase();
    expect(img).toContain('loading="eager"');
    expect(img).toContain('fetchpriority="high"');
    expect(html).toContain("<h2 ");
    expect(html).toContain("vvp-co__feed-card--hero");
  });

  it("shows the image credit on the hero only (ISC's show-source)", () => {
    const hero = renderToStaticMarkup(<ArticleCard {...props} hero />);
    expect(hero).toMatch(/<article [^>]*class="[^"]*\bshow-source\b/);
    const feed = renderToStaticMarkup(<ArticleCard {...props} />);
    expect(feed).not.toContain("show-source");
  });
});

describe("ArticleCard byline", () => {
  const props = {
    title: "Titel",
    link: "/article/",
    date: "01.10.2026",
    excerpt: "Auszug",
    author: "Anna und Ben",
    category: "Analyse",
    reading_time: 4,
  };

  const meta =
    '<span class="vvp-ui-badge vvp-ui-badge--primary vvp-ui-badge--size-md vvp-co__category">Analyse</span><span class="vvp-co__feed-footer-meta"><span class="vvp-ui-meta-text vvp-co__feed-date">01.10.2026</span><span class="vvp-co__feed-footer-sep" aria-hidden="true">|</span><span class="vvp-ui-meta-text vvp-co__feed-reading-time">';
  const authors =
    '<span class="vvp-co__feed-byline-author">von Anna und Ben</span>';

  it("stacks feed cards as title, authors, excerpt, meta footer", () => {
    const html = renderToStaticMarkup(<ArticleCard {...props} />);
    expect(html).toContain(
      `</h3><div class="vvp-co__feed-byline">${authors}</div><p class="vvp-co__feed-excerpt">Auszug</p><div class="vvp-co__feed-footer">${meta}`,
    );
    expect(html).toMatch(/4 Min\.<\/span><\/span><\/div><\/div><\/article>$/);
  });

  it("stacks the hero like feed cards: title, authors, excerpt, meta footer", () => {
    const html = renderToStaticMarkup(<ArticleCard {...props} hero />);
    expect(html).toContain(
      `</h2><div class="vvp-co__feed-byline">${authors}</div><p class="vvp-co__feed-excerpt">Auszug</p><div class="vvp-co__feed-footer">${meta}`,
    );
  });

  it("leaves out the feed card's byline when there are no authors", () => {
    const html = renderToStaticMarkup(
      <ArticleCard {...props} author={undefined} />,
    );
    expect(html).not.toContain("vvp-co__feed-byline");
    expect(html).toContain(`<div class="vvp-co__feed-footer">${meta}`);
  });

  it("renders a linked category as a badge link", () => {
    const html = renderToStaticMarkup(
      <ArticleCard {...props} category_link="/category/analyse/" />,
    );
    expect(html).toContain(
      '<a class="vvp-ui-badge vvp-ui-badge--primary vvp-ui-badge--size-md vvp-co__category vvp-co__category--btn" href="/category/analyse/">Analyse</a>',
    );
  });

  it("leaves out the separator when there is no reading time", () => {
    const html = renderToStaticMarkup(
      <ArticleCard {...props} reading_time={0} />,
    );
    expect(html).not.toContain("vvp-co__feed-footer-sep");
    expect(html).toContain(
      '<span class="vvp-co__feed-footer-meta"><span class="vvp-ui-meta-text vvp-co__feed-date">01.10.2026</span></span>',
    );
  });

  it("puts the Prüfpunkt badge left and its category before the date", () => {
    const html = renderToStaticMarkup(
      <ArticleCard
        {...props}
        source="pruefpunkt"
        category_link="https://pruefpunkt.org/category/analyse/"
      />,
    );
    expect(html).toContain(
      '<div class="vvp-co__feed-footer"><span class="vvp-ui-badge vvp-ui-badge--pruefpunkt vvp-ui-badge--size-md">Prüfpunkt</span><span class="vvp-co__feed-footer-meta"><a class="vvp-co__category vvp-co__category--btn" href="https://pruefpunkt.org/category/analyse/" target="_blank" rel="noopener noreferrer">Analyse</a><span class="vvp-co__feed-footer-sep" aria-hidden="true">|</span><span class="vvp-ui-meta-text vvp-co__feed-date">01.10.2026</span>',
    );
    expect(html).not.toContain("vvp-ui-badge--primary");
  });
});

describe("ArticleCard hydration with rewritten image markup", () => {
  const props = {
    title: "Titel",
    link: "/article/",
    date: "01.10.2026",
    image_url: "https://example.org/image.jpg",
    hero: true,
  };

  it("keeps an image credit added after server rendering", async () => {
    // What Image Source Control does to the server-rendered <img>.
    const serverHtml = renderToStaticMarkup(<ArticleCard {...props} />).replace(
      /(<img[^>]*>)/,
      '<span class="isc-source">$1<span class="isc-source-text">© dpa</span></span>',
    );
    const mount = document.createElement("div");
    mount.innerHTML = serverHtml;
    document.body.appendChild(mount);

    const imageHtml = mount.querySelector(
      ":scope > article > .vvp-co__feed-image-wrap",
    )!.innerHTML;
    const errors: unknown[] = [];
    await act(async () => {
      hydrateRoot(mount, <ArticleCard {...props} imageHtml={imageHtml} />, {
        onRecoverableError: (e) => errors.push(e),
      });
    });

    expect(errors).toEqual([]);
    expect(mount.querySelector(".isc-source-text")?.textContent).toBe("© dpa");
    mount.remove();
  });

  it("doesn't warn when Image Source Control restyles the credit during hydration", async () => {
    const serverHtml = renderToStaticMarkup(<ArticleCard {...props} />).replace(
      /(<img[^>]*>)/,
      '<span class="isc-source">$1<span class="isc-source-text">© dpa</span></span>',
    );
    const mount = document.createElement("div");
    mount.innerHTML = serverHtml;
    document.body.appendChild(mount);

    const imageHtml = mount.querySelector(
      ":scope > article > .vvp-co__feed-image-wrap",
    )!.innerHTML;
    // ISC's captions.min.js positions each credit with inline styles
    // (100 ms after DOMContentLoaded, on load, on resize and from a
    // MutationObserver), so it can land between this snapshot and React's
    // asynchronous hydration.
    mount
      .querySelector<HTMLElement>(".isc-source-text")!
      .setAttribute("style", "position: absolute; opacity: 0.7;");

    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      await act(async () => {
        hydrateRoot(mount, <ArticleCard {...props} imageHtml={imageHtml} />);
      });
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
    // React doesn't touch the markup: ISC's styles stay.
    expect(
      mount.querySelector<HTMLElement>(".isc-source-text")?.style.position,
    ).toBe("absolute");
    mount.remove();
  });

  it("doesn't treat an intact card as split", () => {
    const mount = document.createElement("div");
    mount.innerHTML = renderToStaticMarkup(<ArticleCard {...props} />);
    expect(isSplitCard(mount)).toBe(false);
  });

  it("restores a card the parser split at a linked credit", async () => {
    // Page HTML cached from before the card was an <article>: a card link
    // around everything, which the HTML parser (parse5, per the spec) split
    // at a credit linking to its source: the card link ends before the
    // image wrapper, a copy of it wraps the image, and the credit link
    // moved out of the credit.
    const feedProps = { ...props, hero: false };
    const mount = document.createElement("div");
    mount.innerHTML =
      '<a href="/article/" class="vvp-co__feed-card vvp-co__feed-card--article"></a>' +
      '<div class="vvp-co__feed-image-wrap"><a href="/article/" class="vvp-co__feed-card vvp-co__feed-card--article"><span class="isc-source"><img src="https://example.org/image.jpg" alt="Titel" class="vvp-co__feed-image"><span class="isc-source-text">© </span></span></a><a href="https://example.org/source">dpa</a></div>' +
      '<div class="vvp-co__feed-body"><h3 class="vvp-co__feed-title">Titel</h3></div>';
    document.body.appendChild(mount);
    expect(isSplitCard(mount)).toBe(true);

    const wrap = mount.querySelector(".vvp-co__feed-image-wrap")!;
    unwrapImageLinks(wrap);
    expect(wrap.querySelector("a")).toBeNull();
    expect(wrap.querySelector(".isc-source-text")?.textContent).toBe("© dpa");

    // The split markup can't hydrate, so frontend.tsx renders it on the
    // client instead, as here.
    const imageHtml = wrap.innerHTML;
    mount.replaceChildren();
    await act(async () => {
      createRoot(mount).render(
        <ArticleCard {...feedProps} imageHtml={imageHtml} />,
      );
    });

    const card = mount.querySelector(":scope > article")!;
    expect(mount.children).toHaveLength(1);
    expect(card.querySelector(".vvp-co__feed-title")?.textContent).toBe(
      "Titel",
    );
    expect(card.querySelector(".isc-source-text")?.textContent).toBe("© dpa");
    expect(card.querySelectorAll("a")).toHaveLength(1);
    mount.remove();
  });

  it("doesn't hydrate cached link-root cards, with or without an image", () => {
    const mount = document.createElement("div");
    mount.innerHTML =
      '<a href="/article/" class="vvp-co__feed-card vvp-co__feed-card--article"><div class="vvp-co__feed-body"><h3 class="vvp-co__feed-title">Titel</h3></div></a>';
    expect(isSplitCard(mount)).toBe(true);
  });

  it("hydrates an intact card without an image", () => {
    const mount = document.createElement("div");
    mount.innerHTML = renderToStaticMarkup(
      <ArticleCard {...props} hero={false} image_url={undefined} />,
    );
    expect(isSplitCard(mount)).toBe(false);
  });

  it("leaves unlinked image markup as it is", () => {
    const wrap = document.createElement("div");
    wrap.innerHTML =
      '<span class="isc-source"><img src="i.jpg"><span class="isc-source-text">© dpa</span></span>';
    const before = wrap.innerHTML;
    unwrapImageLinks(wrap);
    expect(wrap.innerHTML).toBe(before);
  });
});

describe("ArticleCard image credit badge", () => {
  const props = {
    title: "Titel",
    link: "/article/",
    date: "01.10.2026",
    image_url: "https://example.org/image.jpg",
    image_credit: {
      source: "dpa / Max Muster",
      source_url: "https://example.org/source",
      licence: "CC BY 2.0",
    },
  };

  // CardRenderTrait.php's $credit_html (with INFO_ICON_SVG), verbatim.
  const PHP_BADGE =
    '<span class="vvp-co__credit"><button type="button" class="vvp-co__credit-btn" aria-label="Bildquelle anzeigen" aria-expanded="false">' +
    '<svg aria-hidden="true" focusable="false" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' +
    '<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>' +
    "</button></span>";

  it("renders the same closed badge as PHP, right after the image", () => {
    const html = renderToStaticMarkup(<ArticleCard {...props} />);
    expect(html).toContain(`</div>${PHP_BADGE}<div class="vvp-co__feed-body">`);
  });

  it("is left out on the hero and without a credit or image", () => {
    expect(renderToStaticMarkup(<ArticleCard {...props} hero />)).not.toContain(
      "vvp-co__credit",
    );
    expect(
      renderToStaticMarkup(<ArticleCard {...props} image_credit={undefined} />),
    ).not.toContain("vvp-co__credit");
    expect(
      renderToStaticMarkup(<ArticleCard {...props} image_url={undefined} />),
    ).not.toContain("vvp-co__credit");
  });

  const mountCard = (
    cardProps: React.ComponentProps<typeof ArticleCard> = props,
  ) => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(<ArticleCard {...cardProps} />));
    const button = container.querySelector<HTMLElement>(".vvp-co__credit-btn")!;
    const cleanup = () => {
      act(() => root.unmount());
      container.remove();
    };
    return { container, button, cleanup };
  };

  const click = (el: Element) => {
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    act(() => {
      el.dispatchEvent(event);
    });
    return event;
  };

  afterEach(() => vi.restoreAllMocks());

  it("opens the credit, outside the card link", () => {
    const { container, button, cleanup } = mountCard();
    expect(button.closest("a")).toBeNull();
    click(button);

    expect(button.getAttribute("aria-expanded")).toBe("true");
    const popover = container.querySelector(".vvp-co__credit-popover")!;
    expect(button.getAttribute("aria-controls")).toBe(popover.id);
    expect(popover.textContent).toContain("dpa / Max Muster");
    expect(popover.textContent).toContain("CC BY 2.0");
    expect(popover.closest("a")).toBeNull();
    cleanup();
  });

  it("gives popovers in separately hydrated cards distinct ids", () => {
    const first = mountCard();
    const second = mountCard();
    click(first.button);
    click(second.button);
    const firstId = first.button.getAttribute("aria-controls");
    expect(firstId).toBeTruthy();
    expect(second.button.getAttribute("aria-controls")).not.toBe(firstId);
    first.cleanup();
    second.cleanup();
  });

  it("closes on a second click, Escape and clicks elsewhere", () => {
    const { container, button, cleanup } = mountCard();
    const isOpen = () => !!container.querySelector(".vvp-co__credit-popover");

    click(button);
    click(button);
    expect(isOpen()).toBe(false);

    click(button);
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(isOpen()).toBe(false);

    click(button);
    act(() => {
      document.body.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
    });
    expect(isOpen()).toBe(false);
    cleanup();
  });

  it("links the source in a new tab, only for http(s) URLs", () => {
    const { container, button, cleanup } = mountCard();
    click(button);
    const link = container.querySelector(".vvp-co__credit-link")!;
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe("https://example.org/source");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    cleanup();

    const unsafe = mountCard({
      ...props,
      image_credit: { source: "dpa", source_url: "javascript:alert(1)" },
    });
    click(unsafe.button);
    expect(unsafe.container.querySelector(".vvp-co__credit-link")).toBeNull();
    unsafe.cleanup();
  });
});

describe("ArticleCard click tracking", () => {
  const clickCard = (
    props: Partial<React.ComponentProps<typeof ArticleCard>>,
  ) => {
    const plausible = vi.fn();
    window.plausible = plausible;
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
      root.render(
        <ArticleCard
          title="Titel"
          link="/article/"
          date="01.10.2026"
          {...props}
        />,
      );
    });
    const link = container.querySelector("a.vvp-co__feed-link")!;
    // Keep happy-dom from navigating.
    link.addEventListener("click", (e) => e.preventDefault());
    act(() => {
      link.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    act(() => root.unmount());
    container.remove();
    delete window.plausible;
    return plausible.mock.calls.map(([event, options]) => [
      event,
      options?.props,
    ]);
  };

  it("sends Feed Click for feed cards", () => {
    expect(clickCard({})).toEqual([["Feed Click", { source: "website" }]]);
  });

  it("sends Hero Click with the hero's mode", () => {
    expect(
      clickCard({ hero: true, trackingContext: "hero", heroMode: "most-read" }),
    ).toEqual([["Hero Click", { mode: "most-read", source: "website" }]]);
  });

  it("defaults the hero's mode to context", () => {
    expect(clickCard({ hero: true, trackingContext: "hero" })).toEqual([
      ["Hero Click", { mode: "context", source: "website" }],
    ]);
  });
});
