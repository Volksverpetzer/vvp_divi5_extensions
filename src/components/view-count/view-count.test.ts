import {
  DEFAULT_STATS_URL,
  formatCount,
  parseCount,
  parseMinViews,
  shouldShow,
  statsUrl,
} from "./view-count";
import { initViewCount } from "./frontend";

describe("statsUrl", () => {
  it("joins base and path with the trailing slash the proxy needs", () => {
    expect(statsUrl("", "/aktuelles/slug/")).toBe(
      `${DEFAULT_STATS_URL}/aktuelles/slug/`,
    );
    expect(statsUrl("https://example.org/stats/", "aktuelles/slug")).toBe(
      "https://example.org/stats/aktuelles/slug/",
    );
  });

  it("has no URL for the front page or a non-http base", () => {
    expect(statsUrl("", "/")).toBeNull();
    expect(statsUrl("", "")).toBeNull();
    expect(statsUrl("javascript:alert(1)", "/a/")).toBeNull();
  });
});

describe("parseCount / parseMinViews / shouldShow / formatCount", () => {
  it("reads only finite, non-negative pageviews", () => {
    expect(parseCount({ pageviews: 4812 })).toBe(4812);
    expect(parseCount({ pageviews: 0 })).toBe(0);
    expect(parseCount({ pageviews: -1 })).toBeNull();
    expect(parseCount({ pageviews: "12" })).toBeNull();
    expect(parseCount(null)).toBeNull();
  });

  it("treats anything but a positive whole number as no minimum", () => {
    expect(parseMinViews("1000")).toBe(1000);
    expect(parseMinViews("")).toBe(0);
    expect(parseMinViews("abc")).toBe(0);
    expect(parseMinViews(undefined)).toBe(0);
  });

  it("shows only counts above zero that reach the minimum", () => {
    expect(shouldShow(4812, 0)).toBe(true);
    expect(shouldShow(0, 0)).toBe(false);
    expect(shouldShow(null, 0)).toBe(false);
    expect(shouldShow(999, 1000)).toBe(false);
    expect(shouldShow(1000, 1000)).toBe(true);
  });

  it("formats with the German thousands separator", () => {
    expect(formatCount(4812)).toBe("4.812");
    expect(formatCount(1234567)).toBe("1.234.567");
  });
});

describe("initViewCount", () => {
  const pill = (attrs: Record<string, string> = {}) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "vvp-view-count";
    el.hidden = true;
    el.dataset.path = "/aktuelles/slug/";
    Object.assign(el.dataset, attrs);
    el.innerHTML =
      '<span class="vvp-view-count__label">Aufrufe: </span><span class="vvp-view-count__value"></span><span class="vvp-view-count__label">, ausblenden</span>';
    return el;
  };
  const respond = (body: unknown, ok = true) =>
    vi.fn().mockResolvedValue({ ok, json: async () => body });

  afterEach(() => vi.unstubAllGlobals());

  it("fills in and reveals the count", async () => {
    const fetchMock = respond({ pageviews: 4812 });
    vi.stubGlobal("fetch", fetchMock);
    const el = pill();
    await initViewCount(el);
    expect(fetchMock).toHaveBeenCalledWith(
      `${DEFAULT_STATS_URL}/aktuelles/slug/`,
    );
    expect(el.hidden).toBe(false);
    expect(el.textContent).toBe("Aufrufe: 4.812, ausblenden");
  });

  it("hides again on click (Enter and Space click a button too)", async () => {
    vi.stubGlobal("fetch", respond({ pageviews: 4812 }));
    const el = pill();
    await initViewCount(el);
    expect(el.hidden).toBe(false);
    el.click();
    expect(el.hidden).toBe(true);
  });

  it("stays hidden under the minimum, on errors and on zero views", async () => {
    vi.stubGlobal("fetch", respond({ pageviews: 50 }));
    const under = pill({ minViews: "100" });
    await initViewCount(under);
    expect(under.hidden).toBe(true);

    vi.stubGlobal("fetch", respond({}, false));
    const failed = pill();
    await initViewCount(failed);
    expect(failed.hidden).toBe(true);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const offline = pill();
    await initViewCount(offline);
    expect(offline.hidden).toBe(true);

    vi.stubGlobal("fetch", respond({ pageviews: 0 }));
    const zero = pill();
    await initViewCount(zero);
    expect(zero.hidden).toBe(true);
  });
});
