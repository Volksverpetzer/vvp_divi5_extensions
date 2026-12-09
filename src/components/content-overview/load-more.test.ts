import { beforeAll, describe, expect, it } from "vitest";

// Markup as RenderCallbackTrait.php emits it for desktop=4, phone=2 with six
// items: items 2–3 are hidden on phone only, 4–5 everywhere.
const markup = `
<div class="vvp-co__wrapper">
  <div class="vvp-co__feed-grid">
    <div class="vvp-co__feed-item" data-co-kind="article"></div>
    <div class="vvp-co__feed-item" data-co-kind="article"></div>
    <div class="vvp-co__feed-item vvp-co--hide-phone" data-co-kind="article"></div>
    <div class="vvp-co__feed-item vvp-co--hide-phone" data-co-kind="article"></div>
    <div class="vvp-co__feed-item" data-co-kind="article" hidden></div>
    <div class="vvp-co__feed-item" data-co-kind="article" hidden></div>
  </div>
  <button type="button" class="vvp-co__load-more-btn" data-co-load-more
    data-co-batch-size="4" data-co-batch-size-tablet="4" data-co-batch-size-phone="2">Mehr laden</button>
</div>`;

const items = () =>
  Array.from(document.querySelectorAll<HTMLElement>(".vvp-co__feed-item"));
const button = () =>
  document.querySelector<HTMLButtonElement>(".vvp-co__load-more-btn")!;

describe("Mehr laden on phone", () => {
  beforeAll(async () => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 375,
    });
    document.body.innerHTML = markup;
    await import("./frontend");
  });

  it("reveals the phone batch size per click", () => {
    button().click();
    expect(items().map((el) => el.hidden)).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
    ]);
    expect(items().some((el) => el.className.includes("vvp-co--hide-"))).toBe(
      false,
    );
    expect(button().hidden).toBe(false);

    button().click();
    expect(items().every((el) => !el.hidden)).toBe(true);
    expect(button().hidden).toBe(true);
  });
});

describe("Mehr laden after a resize", () => {
  it("tops up to the new breakpoint's count without hiding revealed items", async () => {
    const setWidth = (value: number) =>
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        value,
      });
    // desktop=2, phone=5: items 2–4 start hidden on desktop only, 5 everywhere.
    setWidth(1280);
    document.body.innerHTML = `
<div class="vvp-co__wrapper">
  <div class="vvp-co__feed-grid">
    <div class="vvp-co__feed-item" data-co-kind="article"></div>
    <div class="vvp-co__feed-item" data-co-kind="article"></div>
    <div class="vvp-co__feed-item vvp-co--hide-desktop vvp-co--hide-tablet" data-co-kind="article"></div>
    <div class="vvp-co__feed-item vvp-co--hide-desktop vvp-co--hide-tablet" data-co-kind="article"></div>
    <div class="vvp-co__feed-item vvp-co--hide-desktop vvp-co--hide-tablet" data-co-kind="article"></div>
    <div class="vvp-co__feed-item" data-co-kind="article" hidden></div>
    <div class="vvp-co__feed-item" data-co-kind="article" hidden></div>
  </div>
  <button type="button" class="vvp-co__load-more-btn" data-co-load-more
    data-co-batch-size="2" data-co-batch-size-tablet="2" data-co-batch-size-phone="5">Mehr laden</button>
</div>`;
    // Let the MutationObserver in frontend.tsx initialise the new button.
    await new Promise((resolve) => setTimeout(resolve, 0));

    button().click(); // desktop: 2 → 4 visible
    expect(items().filter((el) => !el.hidden)).toHaveLength(4);

    setWidth(375);
    window.dispatchEvent(new Event("resize")); // phone: at least 5
    expect(items().filter((el) => !el.hidden)).toHaveLength(5);

    setWidth(1280);
    window.dispatchEvent(new Event("resize")); // back to desktop: keep 5
    expect(items().filter((el) => !el.hidden)).toHaveLength(5);
    expect(button().hidden).toBe(false);
  });
});
