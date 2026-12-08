declare global {
  interface Window {
    plausible?: (
      event: string,
      options?: { props?: Record<string, string>; u?: string },
    ) => void;
  }
}

/**
 * Which project sent an event, so events that the app, crowdfunding and
 * the other sites send under the same name can be split in Plausible (see
 * the Plausible event naming convention). Set here rather than in the
 * site's plausible.init(): volksverpetzer.de runs a second init snippet
 * that replaces the WordPress plugin's init options.
 */
const SOURCE = "website";

export const trackEvent = (
  event: string,
  props?: Record<string, string>,
): void => {
  try {
    if (typeof window.plausible === "function") {
      window.plausible(event, { props: { ...props, source: SOURCE } });
    }
  } catch (_) {}
};

/** Record a pageview for a virtual URL (e.g. one per Instagram post). */
export const trackPageview = (url: string): void => {
  try {
    if (typeof window.plausible === "function") {
      window.plausible("pageview", { u: url, props: { source: SOURCE } });
    }
  } catch (_) {}
};
