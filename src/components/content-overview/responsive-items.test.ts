import { describe, expect, it } from "vitest";
import {
  breakpointForWidth,
  maxItemsToShow,
  resolveItemsToShow,
  visibilityForRank,
} from "./responsive-items";

describe("resolveItemsToShow", () => {
  it("defaults to 24 everywhere when unset", () => {
    expect(resolveItemsToShow(undefined)).toEqual({
      desktop: 24,
      tablet: 24,
      phone: 24,
    });
  });

  it("inherits from the next-larger breakpoint", () => {
    expect(resolveItemsToShow({ desktop: { value: "18" } })).toEqual({
      desktop: 18,
      tablet: 18,
      phone: 18,
    });
    expect(
      resolveItemsToShow({ desktop: { value: "18" }, tablet: { value: "9" } }),
    ).toEqual({ desktop: 18, tablet: 9, phone: 9 });
  });

  it("ignores invalid values and clamps to 60", () => {
    expect(
      resolveItemsToShow({
        desktop: { value: "100" },
        tablet: { value: "abc" },
        phone: { value: "0" },
      }),
    ).toEqual({ desktop: 60, tablet: 60, phone: 60 });
  });
});

describe("visibilityForRank", () => {
  const counts = { desktop: 24, tablet: 12, phone: 6 };

  it("shows items within every breakpoint's count", () => {
    expect(visibilityForRank(5, counts)).toEqual({
      hiddenEverywhere: false,
      hideOn: [],
    });
  });

  it("hides items only on breakpoints whose count they exceed", () => {
    expect(visibilityForRank(6, counts).hideOn).toEqual(["phone"]);
    expect(visibilityForRank(12, counts).hideOn).toEqual(["tablet", "phone"]);
  });

  it("hides items past the largest count everywhere", () => {
    expect(maxItemsToShow(counts)).toBe(24);
    expect(visibilityForRank(24, counts)).toEqual({
      hiddenEverywhere: true,
      hideOn: [],
    });
  });

  it("handles a phone count larger than desktop", () => {
    expect(
      visibilityForRank(10, { desktop: 6, tablet: 6, phone: 12 }).hideOn,
    ).toEqual(["desktop", "tablet"]);
  });
});

describe("breakpointForWidth", () => {
  it("uses Divi's default breakpoints", () => {
    expect(breakpointForWidth(375)).toBe("phone");
    expect(breakpointForWidth(767)).toBe("phone");
    expect(breakpointForWidth(768)).toBe("tablet");
    expect(breakpointForWidth(980)).toBe("tablet");
    expect(breakpointForWidth(981)).toBe("desktop");
  });
});
