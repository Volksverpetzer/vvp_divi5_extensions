import * as React from "react";
import { toHttpUrl } from "../../utils/links";

/**
 * An image's Image Source Control credit, as CardRenderTrait.php's
 * get_post_image_credit() passes it (same fields as vvp_app's ImageCredit).
 */
export interface ImageCredit {
  source: string;
  source_url?: string;
  licence?: string;
}

/**
 * Lucide's "info" icon, as in vvp_app's ImageCreditBadge. Byte-matches
 * INFO_ICON_SVG in CardRenderTrait.php (hydration guardrail).
 */
const InfoIcon: React.FC = () => (
  <svg
    aria-hidden="true"
    focusable="false"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
  >
    <circle cx="12" cy="12" r="10"></circle>
    <path d="M12 16v-4"></path>
    <path d="M12 8h.01"></path>
  </svg>
);

// Popover ids, unique across the page. Not React's useId(): every card
// hydrates through its own hydrateRoot() (content-overview frontend.tsx),
// and useId() is scoped per root, so two cards' popovers could share an id
// (see PodcastBanner.tsx). The id never appears in the server markup — only
// on the opened popover — so this can't cause a hydration mismatch.
let nextPopoverId = 0;

// Gap kept between the popover and the card's edges, and between the
// popover and the badge (px; the latter matches ArticleCard.css).
const POPOVER_INSET = 8;
const POPOVER_GAP = 4;

/**
 * Small "i" badge over the top-right corner of an article card's image —
 * the web counterpart of vvp_app's ImageCreditBadge (which sits bottom-right;
 * on the web that clashes with our featured images' white logo bar). Clicking it opens a
 * popover with the image credit (source, licence, source link).
 *
 * The card is no link itself (its title link is stretched over it by CSS),
 * so the badge is a real <button> and the source a real link, both laid
 * over that stretched link. The popover only renders once opened, so the
 * server markup (CardRenderTrait.php) is just the closed badge.
 */
export const ImageCreditBadge: React.FC<{ credit: ImageCredit }> = ({
  credit,
}) => {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLSpanElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const popoverRef = React.useRef<HTMLSpanElement>(null);
  const [popoverId] = React.useState(() => `vvp-co-credit-${++nextPopoverId}`);

  // The card clips its overflow (its width is capped by CSS: the badge row
  // spans the card). The popover opens downwards from the badge, over the
  // image and, if need be, the card's text; its height is capped at the room
  // left there, and longer credits scroll.
  React.useLayoutEffect(() => {
    const popover = popoverRef.current;
    const button = buttonRef.current;
    const card = rootRef.current?.closest(".vvp-co__feed-card");
    if (!open || !popover || !button || !card) return;
    const room =
      card.getBoundingClientRect().bottom -
      POPOVER_INSET -
      button.getBoundingClientRect().bottom -
      POPOVER_GAP;
    if (room > 0) popover.style.maxHeight = `${room}px`;
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Only ever link http(s): the URL is free-form admin input that can come
  // from remote REST data.
  const sourceUrl = credit.source_url ? toHttpUrl(credit.source_url) : null;

  return (
    <span ref={rootRef} className="vvp-co__credit">
      <button
        ref={buttonRef}
        type="button"
        className="vvp-co__credit-btn"
        aria-label="Bildquelle anzeigen"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <InfoIcon />
      </button>
      {open && (
        <span
          ref={popoverRef}
          id={popoverId}
          className="vvp-co__credit-popover"
          role="dialog"
          aria-label="Bildquelle"
        >
          <span className="vvp-co__credit-title">Bildquelle</span>
          <span className="vvp-co__credit-source">{credit.source}</span>
          {credit.licence && (
            <span className="vvp-co__credit-licence">{credit.licence}</span>
          )}
          {sourceUrl && (
            <a
              className="vvp-co__credit-link"
              href={sourceUrl.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {sourceUrl.href}
            </a>
          )}
        </span>
      )}
    </span>
  );
};
