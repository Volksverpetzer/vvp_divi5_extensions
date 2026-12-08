import { afterEach, describe, expect, it, vi } from "vitest";

import { trackEvent, trackPageview } from "./plausible";

describe("plausible helpers", () => {
  afterEach(() => {
    delete window.plausible;
  });

  it("adds source website to every event", () => {
    const plausible = vi.fn();
    window.plausible = plausible;
    trackEvent("Podcast Play");
    expect(plausible).toHaveBeenCalledWith("Podcast Play", {
      props: { source: "website" },
    });
  });

  it("keeps the caller's props and never lets them override source", () => {
    const plausible = vi.fn();
    window.plausible = plausible;
    trackEvent("search", { search_query: "animals", source: "other" });
    expect(plausible).toHaveBeenCalledWith("search", {
      props: { search_query: "animals", source: "website" },
    });
  });

  it("adds source website to virtual pageviews", () => {
    const plausible = vi.fn();
    window.plausible = plausible;
    trackPageview("https://volksverpetzer.de/insta/ABC");
    expect(plausible).toHaveBeenCalledWith("pageview", {
      u: "https://volksverpetzer.de/insta/ABC",
      props: { source: "website" },
    });
  });

  it("does nothing without the Plausible script", () => {
    expect(() => trackEvent("Steady")).not.toThrow();
  });
});
