import * as React from "react";
import { Badge, MetaText } from "@volksverpetzer/ui-web";
import { trackEvent } from "../../utils/plausible";
import { isExternalUrl, toHttpUrl } from "../../utils/links";
import { ImageCreditBadge, type ImageCredit } from "./ImageCreditBadge";
import "./ArticleCard.css";

export interface ArticleCardProps {
  title: string;
  excerpt?: string;
  author?: string;
  reading_time?: number;
  link: string;
  date: string;
  image_url?: string;
  category?: string;
  category_link?: string;
  source?: "volksverpetzer" | "pruefpunkt";
  trackingContext?: "feed" | "trending" | "related" | "hero";
  /**
   * How the hero picked its article, sent with "Hero Click": "most-read",
   * "newest-fallback" (most-read without ranking data) or "context" (the
   * Loop's / page's post). Set by PHP only on the hero.
   */
  heroMode?: "most-read" | "newest-fallback" | "context";
  /**
   * Open the card in a new tab. Derived from `link` when omitted; PHP passes
   * it explicitly for hydrated cards so server and client markup can't
   * disagree.
   */
  external?: boolean;
  /** Same as `external`, for `category_link`. */
  category_external?: boolean;
  /**
   * Lead-story layout (e.g. the front-page hero): larger title as an <h2>
   * and an eagerly loaded, high-priority image, since it's typically the
   * page's LCP element. Mirrored in CardRenderTrait.php for hydration.
   */
  hero?: boolean;
  /**
   * The featured image's credit (Image Source Control), shown behind an
   * info badge on the image. PHP leaves it out on the hero, which shows
   * ISC's own credit overlay instead (`show-source`).
   */
  image_credit?: ImageCredit;
  /**
   * Inner HTML of the image wrapper, taken verbatim from the server-rendered
   * card at hydration time (content-overview frontend.tsx). Plugins such as
   * Image Source Control rewrite the page's <img> tags after our PHP renders
   * them (e.g. wrapping them with the image credit); rendering this markup
   * as-is keeps those additions and the hydration match. Client-only — never
   * part of the PHP props.
   */
  imageHtml?: string;
}

/**
 * Prepares the server-rendered image wrapper for `imageHtml`. Image Source
 * Control can link the image credit (`.isc-source-text a`), a link nested in
 * the card's link. The server removes those links
 * (includes/class-vvp-isc-card-credit-links.php); this covers markup that got
 * past it. There the parser has already split the card: it closed the card
 * link at the credit, re-opened it inside the image wrapper and moved the
 * credit link out of `.isc-source-text`. Undo that, so the wrapper holds just
 * the image and its credit, without links. Such a card can't hydrate (see
 * isSplitCard).
 */
export const unwrapImageLinks = (wrap: Element) => {
  wrap.querySelectorAll("a").forEach((a) => a.replaceWith(...a.childNodes));
  const source = wrap.querySelector(":scope > .isc-source");
  const text = source?.querySelector(".isc-source-text");
  while (source && text && source.nextSibling) text.append(source.nextSibling);
};

/**
 * Whether the server-rendered card in `mount` can't be hydrated: its root
 * isn't the <article> React renders, or the parser split it (see
 * unwrapImageLinks), so the image wrapper no longer sits directly in it.
 * Since the card is no longer one link, a credit link can't split it any
 * more; this catches page HTML cached before that change, where the card
 * was an <a> (with or without an image). frontend.tsx renders such a card
 * on the client instead of hydrating it, which would only fail with a
 * hydration error and re-render anyway.
 */
export const isSplitCard = (mount: Element) => {
  const card = mount.querySelector(":scope > article.vvp-co__feed-card");
  const wrap = mount.querySelector(".vvp-co__feed-image-wrap");
  return !card || (!!wrap && wrap.parentElement !== card);
};

const PruefpunktBadge: React.FC = () => (
  <Badge color="pruefpunkt" size="md">
    Prüfpunkt
  </Badge>
);

/** The card link's name for untitled posts (CardRenderTrait.php mirrors it). */
export const UNTITLED_LINK_LABEL = "Artikel öffnen";

export const ArticleCard: React.FC<ArticleCardProps> = ({
  title,
  excerpt,
  author,
  reading_time,
  link,
  date,
  image_url,
  category,
  category_link,
  category_external,
  source = "volksverpetzer",
  trackingContext = "feed",
  heroMode = "context",
  external,
  hero = false,
  image_credit,
  imageHtml,
}) => {
  const opensNewTab = external ?? isExternalUrl(link);
  // `show-source`: the site's Image Source Control CSS hides image credits
  // unless an ancestor has this class (set per module in Divi elsewhere);
  // the lead story always shows its credit, like the Divi Blog hero did.
  // Mirrored in CardRenderTrait.php.
  const cardClass = `vvp-co__feed-card vvp-co__feed-card--article${hero ? " vvp-co__feed-card--hero show-source" : ""}`;
  const TitleTag = hero ? "h2" : "h3";

  const handleClick = () => {
    if (trackingContext === "hero") {
      trackEvent("Hero Click", { mode: heroMode });
    } else if (trackingContext === "trending") {
      trackEvent("Trending Click");
    } else if (trackingContext === "related") {
      trackEvent("Related Click");
    } else {
      trackEvent("Feed Click");
      if (source === "pruefpunkt") trackEvent("Pruefpunkt Click");
    }
  };

  // Under the title: the authors ("von …"). The rest of the meta data sits
  // in the footer at the bottom of the card, laid out like the Instagram and
  // YouTube cards' footers: a badge on the left (the category, linking to
  // its archive; on Prüfpunkt articles the Prüfpunkt badge instead, with the
  // category moved in front of the date as plain text), date and reading
  // time on the right,
  // separated by a "|". Same on the hero. Mirrored in CardRenderTrait.php.
  const authorItem = author && (
    <span className="vvp-co__feed-byline-author">{`von ${author}`}</span>
  );
  const isPruefpunkt = source === "pruefpunkt";
  // A badge on regular cards; plain text (like the Instagram card's media
  // category) in the right-hand meta on Prüfpunkt cards. With an archive
  // link it's a real <a> (the card itself is no link, see the title), laid
  // over the card's stretched title link by CSS. Only ever http(s):
  // category_link can come from remote REST data. The badge link carries
  // ui-web's Badge classes itself, in Badge's order, since <Badge> renders
  // a span.
  const categoryUrl = category_link ? toHttpUrl(category_link) : null;
  const categoryOpensNewTab =
    !!categoryUrl && (category_external ?? isExternalUrl(categoryUrl.href));
  const badgeClass = isPruefpunkt
    ? ""
    : "vvp-ui-badge vvp-ui-badge--primary vvp-ui-badge--size-md ";
  const categoryItem =
    category &&
    (categoryUrl ? (
      <a
        className={`${badgeClass}vvp-co__category vvp-co__category--btn`}
        href={category_link}
        target={categoryOpensNewTab ? "_blank" : undefined}
        rel={categoryOpensNewTab ? "noopener noreferrer" : undefined}
      >
        {category}
      </a>
    ) : isPruefpunkt ? (
      <span className="vvp-co__category">{category}</span>
    ) : (
      <Badge color="primary" size="md" className="vvp-co__category">
        {category}
      </Badge>
    ));
  const metaItems = (
    <>
      {isPruefpunkt && <PruefpunktBadge />}
      {!isPruefpunkt && categoryItem}
      <span className="vvp-co__feed-footer-meta">
        {isPruefpunkt && categoryItem && (
          <>
            {categoryItem}
            <span className="vvp-co__feed-footer-sep" aria-hidden="true">
              |
            </span>
          </>
        )}
        <MetaText className="vvp-co__feed-date">{date}</MetaText>
        {!!reading_time && (
          <>
            <span className="vvp-co__feed-footer-sep" aria-hidden="true">
              |
            </span>
            <MetaText className="vvp-co__feed-reading-time">
              <svg
                aria-hidden="true"
                focusable="false"
                data-icon="clock"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                role="img"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                ></path>
              </svg>
              {`${reading_time} Min.`}
            </MetaText>
          </>
        )}
      </span>
    </>
  );

  // The card is an <article>, not one big link: the title's link is
  // stretched over the whole card by CSS (`.vvp-co__feed-link::after`), so
  // the card stays clickable everywhere, while the category link and the
  // credit button inside it can be real links and buttons (HTML allows no
  // links or buttons inside a link). The link's accessible name is then
  // just the title, not the image credit and meta data along with it.
  return (
    <article className={cardClass}>
      {image_url &&
        (imageHtml !== undefined ? (
          // The markup belongs to the server and Image Source Control, whose
          // captions.min.js keeps restyling the credit (after
          // DOMContentLoaded, on load and resize), possibly between the
          // `imageHtml` snapshot and this hydration. React never rewrites it
          // on hydration anyway; this only silences the dev-build warning.
          <div
            className="vvp-co__feed-image-wrap"
            dangerouslySetInnerHTML={{ __html: imageHtml }}
            suppressHydrationWarning
          />
        ) : (
          <div className="vvp-co__feed-image-wrap">
            <img
              src={image_url}
              alt={title}
              className="vvp-co__feed-image"
              loading={hero ? "eager" : "lazy"}
              fetchPriority={hero ? "high" : undefined}
              decoding="async"
            />
          </div>
        ))}
      {image_url && image_credit && !hero && (
        <ImageCreditBadge credit={image_credit} />
      )}
      <div className="vvp-co__feed-body">
        <TitleTag className="vvp-co__feed-title">
          <a
            href={link}
            className="vvp-co__feed-link"
            target={opensNewTab ? "_blank" : undefined}
            rel={opensNewTab ? "noopener noreferrer" : undefined}
            // WordPress allows untitled posts; the link still needs a name.
            aria-label={title ? undefined : UNTITLED_LINK_LABEL}
            onClick={handleClick}
          >
            {title}
          </a>
        </TitleTag>
        {authorItem && <div className="vvp-co__feed-byline">{authorItem}</div>}
        {excerpt && <p className="vvp-co__feed-excerpt">{excerpt}</p>}
        <div className="vvp-co__feed-footer">{metaItems}</div>
      </div>
    </article>
  );
};
