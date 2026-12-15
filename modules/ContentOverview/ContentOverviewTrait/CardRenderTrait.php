<?php
/**
 * HTML card rendering helpers for each content kind.
 *
 * HYDRATION GUARDRAIL: the markup emitted by render_featured_card,
 * render_podcast_banner and render_youtube_banner is hydrated by React in
 * src/components/content-overview/frontend.tsx, so it must byte-match the
 * corresponding component output. Keep the two sides in sync and avoid inline
 * `style` attributes (React serialises styles differently — e.g.
 * `margin-right:4px` vs `margin-right: 4px;`); use a CSS class instead. See the
 * guardrail comment in frontend.tsx for the full rules.
 *
 * @package VVP\Divi5\ContentOverview
 * @since 1.0.0
 */

namespace VVP\Divi5\ContentOverview\ContentOverviewTrait;

trait CardRenderTrait
{
    /**
     * Default `sizes` for the card image's srcset: one column of the feed
     * grid (content-overview/style.css: full width below 700px, half up to
     * 1023px, roughly a third of the content width above), or the single
     * wide column of the hero. Modules with other grids pass their own —
     * see render_featured_card()'s $image_sizes.
     */
    private const CARD_IMAGE_SIZES = '(max-width: 699px) 100vw, (max-width: 1023px) 50vw, 400px';
    private const HERO_IMAGE_SIZES = '(max-width: 767px) 100vw, 750px';

    /**
     * Lucide's "info" icon (as in vvp_app's ImageCreditBadge), byte-matching
     * `InfoIcon` in ArticleCard.tsx.
     */
    private const INFO_ICON_SVG = '<svg aria-hidden="true" focusable="false" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
        . '<circle cx="12" cy="12" r="10"></circle>'
        . '<path d="M12 16v-4"></path>'
        . '<path d="M12 8h.01"></path>'
        . '</svg>';

    /**
     * Render an article card: the feed's cards, and through
     * ContentOverview::render_article_card() also the Artikelkarte, Trending
     * and Related cards. Emits a React mount point hydrated by
     * content-overview-frontend.js.
     *
     * @param array  $post             WP post array.
     * @param bool   $hero             Lead-story layout (see ArticleCard.tsx's
     *                                 `hero` prop): larger title as <h2>,
     *                                 larger image that loads eagerly with
     *                                 high fetch priority.
     * @param string $tracking_context Which Plausible click event the card
     *                                 sends (ArticleCard.tsx's
     *                                 `trackingContext`).
     * @param string $image_sizes      `sizes` for the image's srcset, matching
     *                                 the grid the card sits in; '' for the
     *                                 feed (or hero) default.
     * @param string $hero_mode        How the hero picked its post, sent with
     *                                 its "Hero Click" (ArticleCard.tsx's
     *                                 `heroMode`); only used on the hero.
     *
     * @return string HTML.
     */
    private static function render_featured_card($post, bool $hero = false, string $tracking_context = 'feed', string $image_sizes = '', string $hero_mode = 'context')
    {
        $props = [
            'title'         => html_entity_decode(wp_strip_all_tags($post['title']['rendered'] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            // esc_url_raw() drops non-web schemes (javascript:, data:) before
            // these reach the hydration props, where the static HTML's
            // esc_url() no longer protects them.
            'link'          => esc_url_raw($post['link'] ?? ''),
            'date'          => self::format_date($post['date'] ?? ''),
            // Fallback for browsers without srcset support; the hero renders
            // at ~750 CSS px, too wide for medium_large (768w) on
            // high-density screens.
            'image_url'     => self::get_post_image($post, $hero ? 'large' : 'medium_large'),
            'excerpt'       => $post['yoast_head_json']['description'] ?? '',
            'author'        => self::format_authors($post['_embedded']['author'] ?? []),
            'reading_time'  => (int) ($post['reading_time'] ?? 0),
            'category'      => self::get_post_category($post),
            'category_link' => esc_url_raw(self::get_post_category_link($post)),
            'source'        => $post['_vvp_source'] ?? 'volksverpetzer',
        ];
        $props['external'] = self::is_external_url($props['link']);
        // Only http(s) (or relative) category links become links, as in
        // ArticleCard.tsx (toHttpUrl): esc_url_raw() also lets mailto:, ftp:
        // etc. through, which React would render as a plain label.
        if ($props['category_link'] && !self::is_web_url($props['category_link'])) {
            $props['category_link'] = '';
        }
        if ($props['category_link']) {
            $props['category_external'] = self::is_external_url($props['category_link']);
        }
        // Only set when they differ from ArticleCard.tsx's defaults, so feed
        // cards' hydration props stay lean.
        if ($hero) {
            $props['hero'] = true;
            if ('context' !== $hero_mode) {
                $props['heroMode'] = $hero_mode;
            }
        }
        if ('feed' !== $tracking_context) {
            $props['trackingContext'] = $tracking_context;
        }
        // The hero shows Image Source Control's own credit overlay
        // (`show-source` below); the other cards get the info badge instead.
        $image_credit = $props['image_url'] && !$hero ? self::get_post_image_credit($post) : null;
        if ($image_credit) {
            $props['image_credit'] = $image_credit;
        }

        // Not part of the props: the client keeps the server's image markup
        // as-is when hydrating (`imageHtml`), so only PHP needs the srcset.
        $srcset = $props['image_url'] ? self::get_post_image_srcset($post) : '';
        if ('' === $image_sizes) {
            $image_sizes = $hero ? self::HERO_IMAGE_SIZES : self::CARD_IMAGE_SIZES;
        }

        $image_html = $props['image_url']
            ? '<div class="vvp-co__feed-image-wrap">'
            .   '<img src="' . esc_url($props['image_url']) . '"'
            .   ($srcset ? ' srcset="' . esc_attr($srcset) . '" sizes="' . esc_attr($image_sizes) . '"' : '')
            .   ' alt="' . esc_attr($props['title']) . '" class="vvp-co__feed-image"'
            .   ($hero ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"')
            .   ' decoding="async">'
            . '</div>'
            : '';

        // Class names must byte-match ui-web's <Badge variant="pruefpunkt" size="md">
        // (see ArticleCard.tsx's PruefpunktBadge) — the hydration guardrail above
        // requires it, and it's also what actually carries the badge's styling
        // (Badge.css), unlike the old vvp-co__badge classes which were never styled.
        $is_pruefpunkt = $props['source'] === 'pruefpunkt';
        $source_badge  = $is_pruefpunkt
            ? '<span class="vvp-ui-badge vvp-ui-badge--pruefpunkt vvp-ui-badge--size-md">Prüfpunkt</span>'
            : '';

        // The category: a ui-web <Badge variant="primary" size="md"> on the
        // left of regular cards; on Prüfpunkt cards (whose left side holds the
        // Prüfpunkt badge) plain text in front of the date, followed by a
        // separator. With an archive link it's a real <a> (the card itself
        // is no link, see $static_html), external ones in a new tab.
        // Mirrors `categoryItem` in ArticleCard.tsx.
        $category_html = '';
        if ($props['category']) {
            $category_class = ($is_pruefpunkt ? '' : 'vvp-ui-badge vvp-ui-badge--primary vvp-ui-badge--size-md ')
                . 'vvp-co__category';
            if ($props['category_link']) {
                $category_html = '<a class="' . $category_class . ' vvp-co__category--btn"'
                    . ' href="' . esc_url($props['category_link']) . '"'
                    . ($props['category_external'] ? ' target="_blank" rel="noopener noreferrer"' : '')
                    . '>' . esc_html($props['category']) . '</a>';
            } else {
                $category_html = '<span class="' . $category_class . '">' . esc_html($props['category']) . '</span>';
            }
        }
        $badge_category_html = $is_pruefpunkt ? '' : $category_html;
        $meta_category_html  = $is_pruefpunkt && $category_html
            ? $category_html . '<span class="vvp-co__feed-footer-sep" aria-hidden="true">|</span>'
            : '';

        $clock_svg = '<svg aria-hidden="true" focusable="false" data-icon="clock" width="14" height="14" fill="none" stroke="currentColor" role="img" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
            . '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>'
            . '</svg>';
        $reading_time_html = $props['reading_time']
            ? '<span class="vvp-co__feed-footer-sep" aria-hidden="true">|</span>'
            . '<span class="vvp-ui-meta-text vvp-co__feed-reading-time">' . $clock_svg . (int) $props['reading_time'] . ' Min.</span>'
            : '';

        // Under the title: the authors ("von …"). The rest of the meta data
        // sits in the footer at the bottom of the card, laid out like the
        // Instagram and YouTube cards' footers: a badge on the left, the
        // ("|"-separated) meta data on the right. Mirrors
        // `authorItem`/`metaItems` in ArticleCard.tsx.
        $byline_html = $props['author']
            ? '<div class="vvp-co__feed-byline"><span class="vvp-co__feed-byline-author">von ' . esc_html($props['author']) . '</span></div>'
            : '';
        $footer_html = '<div class="vvp-co__feed-footer">'
            . $source_badge
            . $badge_category_html
            . '<span class="vvp-co__feed-footer-meta">'
            .   $meta_category_html
            .   '<span class="vvp-ui-meta-text vvp-co__feed-date">' . esc_html($props['date']) . '</span>'
            .   $reading_time_html
            . '</span>'
            . '</div>';

        $excerpt_html = $props['excerpt']
            ? '<p class="vvp-co__feed-excerpt">' . esc_html($props['excerpt']) . '</p>'
            : '';

        // Only external links (e.g. Prüfpunkt articles) open a new tab;
        // attribute order must match ArticleCard.tsx for hydration.
        $target_attrs = $props['external'] ? ' target="_blank" rel="noopener noreferrer"' : '';

        // `show-source` makes Image Source Control show the hero's image
        // credit, which the site's ISC CSS hides outside such an element.
        // Mirrors `cardClass` in ArticleCard.tsx.
        $card_class = 'vvp-co__feed-card vvp-co__feed-card--article' . ($hero ? ' vvp-co__feed-card--hero show-source' : '');
        $title_tag  = $hero ? 'h2' : 'h3';

        // The image credit badge (ImageCreditBadge.tsx): sits right after the
        // image wrapper and is laid over the image's top-right corner by CSS.
        // Its popover only exists once opened, on the client.
        $credit_html = $image_credit
            ? '<span class="vvp-co__credit">'
            .   '<button type="button" class="vvp-co__credit-btn" aria-label="Bildquelle anzeigen" aria-expanded="false">'
            .     self::INFO_ICON_SVG
            .   '</button>'
            . '</span>'
            : '';

        // The card is an <article>, not one big link: the title's link is
        // stretched over the whole card by CSS, so the category link and the
        // credit button can be real links and buttons, and the link's name
        // is just the title. Mirrors ArticleCard.tsx.
        $static_html = '<article class="' . $card_class . '">'
            . $image_html
            . $credit_html
            . '<div class="vvp-co__feed-body">'
            .   '<' . $title_tag . ' class="vvp-co__feed-title">'
            // WordPress allows untitled posts; the link still needs a name
            // (UNTITLED_LINK_LABEL in ArticleCard.tsx).
            .     '<a href="' . esc_url($props['link']) . '" class="vvp-co__feed-link"' . $target_attrs
            .     ('' === $props['title'] ? ' aria-label="Artikel öffnen"' : '')
            .     '>' . esc_html($props['title']) . '</a>'
            .   '</' . $title_tag . '>'
            .   $byline_html
            .   $excerpt_html
            .   $footer_html
            . '</div>'
            . '</article>';

        return '<div class="vvp-co-article-mount" data-article-props="'
            . esc_attr(wp_json_encode($props))
            . '">' . $static_html . '</div>';
    }

    /**
     * Whether a URL is http(s) or relative — what toHttpUrl() in
     * src/utils/links.ts accepts.
     *
     * @param string $url URL to check.
     */
    private static function is_web_url(string $url): bool
    {
        $scheme = wp_parse_url($url, PHP_URL_SCHEME);
        return !$scheme || in_array(strtolower($scheme), ['http', 'https'], true);
    }

    /**
     * Whether a URL points to another host than this site — mirrors
     * isExternalUrl() in src/utils/links.ts. Relative URLs are internal, and
     * "www." is ignored so www/non-www variants of our domain stay internal
     * (same normalization as RelatedItems::normalize_host()).
     *
     * @param string $url URL to check.
     */
    private static function is_external_url(string $url): bool
    {
        $host = wp_parse_url($url, PHP_URL_HOST);
        if (!$host) {
            return false;
        }

        $normalize = static fn (string $h): string => preg_replace('/^www\./i', '', strtolower($h));

        return $normalize($host) !== $normalize((string) wp_parse_url(home_url(), PHP_URL_HOST));
    }

    /**
     * Joins the `name` field of each _embedded.author entry into a
     * German-style list ("A", "A und B", "A, B und C") for display in the
     * card byline. Handles both locally-sourced posts (one entry per
     * PublishPress co-author, see DataFetchTrait::get_author_names) and
     * posts fetched from a remote WP REST source, which may embed more
     * than one author entry too.
     *
     * @param array $embedded_authors List of ['name' => string, ...] entries.
     */
    private static function format_authors(array $embedded_authors): string
    {
        $names = array_values(array_filter(
            array_map(
                static fn ($author) => (string) ($author['name'] ?? ''),
                $embedded_authors
            ),
            static fn (string $name) => $name !== ''
        ));

        if (empty($names)) {
            return '';
        }
        if (count($names) === 1) {
            return $names[0];
        }

        $last = array_pop($names);
        return implode(', ', $names) . ' und ' . $last;
    }

    /**
     * Render an Instagram card for the feed grid.
     *
     * CAROUSEL_ALBUM posts render all child images as individual slides.
     * Single IMAGE/VIDEO posts render as a one-slide item.
     * The React InstagramSlideshow component is mounted client-side via
     * content-overview-frontend.js reading the data-ig-props attribute.
     *
     * @param array $post Instagram post data from the proxy API.
     *
     * @return string HTML mount point.
     */
    private static function render_insta_card($post)
    {
        $media_type = $post['media_type'] ?? '';
        // Fall back to the originating account's profile when a post has no
        // permalink — both feeds share this renderer since the Prüfpunkt feed
        // was added.
        $account    = 'pruefpunkt' === ($post['_vvp_ig_account'] ?? '') ? 'pruefpunkt' : 'volksverpetzer';
        $permalink  = esc_url($post['permalink'] ?? 'https://www.instagram.com/' . $account . '/');
        $caption    = $post['caption'] ?? '';
        $date       = esc_html(self::format_date($post['timestamp'] ?? ''));

        $slides = [];

        if ('CAROUSEL_ALBUM' === $media_type && !empty($post['children']['data'])) {
            foreach ($post['children']['data'] as $child) {
                $thumb = $child['media_url'] ?? '';
                if ($thumb) {
                    $slides[] = ['thumb' => $thumb, 'video' => ''];
                }
            }
        }

        if (empty($slides)) {
            if ('VIDEO' === $media_type) {
                $video = $post['media_url'] ?? '';
                $thumb = $post['thumbnail_url'] ?? '';
                if ($video) {
                    $slides[] = ['thumb' => $thumb, 'video' => $video];
                }
            } else {
                $thumb = $post['media_url'] ?? '';
                if ($thumb) {
                    $slides[] = ['thumb' => $thumb, 'video' => ''];
                }
            }
        }

        if (empty($slides)) {
            return '';
        }

        $is_carousel = count($slides) > 1;

        // Extract the shortcode from e.g. https://www.instagram.com/p/ABC123/
        // or https://www.instagram.com/reel/ABC123/ — Reels and IGTV posts use
        // their own path segment instead of /p/.
        $post_id = '';
        if (preg_match('#/(?:p|reel|tv)/([^/?\\#]+)#', $permalink, $m)) {
            $post_id = $m[1];
        }

        $props = [
            'permalink'     => $permalink,
            'postId'        => $post_id,
            'caption'       => $caption,
            'date'          => $date,
            'badgeLabel'    => 'Instagram',
            'slides'        => $slides,
            'isCarousel'    => $is_carousel,
        ];

        return '<div class="vvp-co-ig-mount" data-ig-props="' . esc_attr(json_encode($props)) . '"></div>';
    }

    /**
     * Render the full-width YouTube banner mount point.
     *
     * The React YouTubeBanner component is mounted client-side via
     * content-overview-frontend.js reading the data-yt-banner-props attribute.
     *
     * @param array $video Normalised YouTube video data.
     *
     * @return string HTML mount point.
     */
    private static function render_youtube_banner($video)
    {
        $props = [
            'videoId'      => $video['id'] ?? '',
            'title'        => $video['title'] ?? '',
            'description'  => self::truncate($video['description'] ?? '', 200),
            'date'         => self::format_date($video['publishedAt'] ?? ''),
            'thumbnailUrl' => $video['thumbnailUrl'] ?? '',
        ];

        $encoded  = htmlspecialchars(json_encode($props, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), ENT_QUOTES, 'UTF-8');
        $yt_url   = $props['videoId'] ? esc_url('https://youtube.com/watch?v=' . $props['videoId']) : '#';
        $yt_title = esc_html($props['title']);
        $yt_desc  = esc_html($props['description']);
        $yt_date  = esc_html($props['date']);

        $yt_youtube_icon = '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="10" viewBox="0 0 461 461" fill="currentColor" aria-hidden="true">'
            . '<path d="M365.257 67.393H95.744C42.866 67.393 0 110.259 0 163.137v134.728c0 52.878 42.866 95.744 95.744 95.744h269.513c52.878 0 95.744-42.866 95.744-95.744V163.137c0-52.878-42.866-95.744-95.744-95.744zm-64.751 169.663l-126.06 60.123c-3.359 1.602-7.239-.847-7.239-4.568V168.607c0-3.774 3.982-6.22 7.348-4.514l126.06 63.943c3.748 1.899 3.683 7.274-.109 9.02z"/>'
            . '</svg>';
        $yt_play_icon = '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 24 24" fill="white">'
            . '<path d="M8 5v14l11-7z"/>'
            . '</svg>';

        $static_html = '<div class="vvp-co__yt-banner">'
            .   '<div class="vvp-co__yt-banner-inner">'
            .     '<div class="vvp-co__yt-banner-thumb-wrap">'
            .       '<button type="button" class="vvp-co__yt-banner-thumb-btn" aria-label="' . esc_attr($props['title']) . ' abspielen">'
            .         ($props['thumbnailUrl'] ? '<img src="' . esc_url($props['thumbnailUrl']) . '" alt="' . esc_attr($props['title']) . '" class="vvp-co__yt-banner-thumb" loading="lazy" decoding="async">' : '')
            .         '<div class="vvp-co__yt-banner-play" aria-hidden="true">' . $yt_play_icon . '</div>'
            .       '</button>'
            .     '</div>'
            .     '<div class="vvp-co__yt-banner-content">'
            .       '<div class="vvp-co__yt-banner-label">'
            .         '<span class="vvp-ui-badge vvp-ui-badge--error vvp-ui-badge--size-md"><span class="vvp-ui-badge__icon" aria-hidden="true">' . $yt_youtube_icon . '</span>YouTube</span>'
            .       '</div>'
            .       '<a href="' . $yt_url . '" class="vvp-co__yt-banner-title" target="_blank" rel="noopener noreferrer">' . $yt_title . '</a>'
            .       ($yt_desc ? '<p class="vvp-co__yt-banner-description">' . $yt_desc . '</p>' : '')
            .       '<div class="vvp-co__yt-banner-footer">'
            .         '<span class="vvp-ui-meta-text vvp-co__yt-banner-date">' . $yt_date . '</span>'
            .       '</div>'
            .     '</div>'
            .   '</div>'
            . '</div>';

        return '<div class="vvp-co-yt-banner-mount" data-yt-banner-props="' . $encoded . '">' . $static_html . '</div>';
    }

    /**
     * Render the full-width podcast banner mount point.
     *
     * The React PodcastBanner component is mounted client-side via
     * content-overview-frontend.js reading the data-podcast-props attribute.
     *
     * @param array  $episode       Podcast episode data.
     * @param string $channel_image Channel artwork URL.
     *
     * @return string HTML mount point.
     */
    private static function render_podcast_banner($episode, $channel_image)
    {
        $props = [
            'title'      => $episode['title'] ?? '',
            'link'       => $episode['link'] ?? '#',
            'enclosure'  => $episode['enclosure'] ?? '',
            'date'       => self::format_date($episode['pubDate'] ?? ''),
            'duration'   => $episode['duration'] ?? '',
            'summary'    => self::truncate($episode['summary'] ?? '', 180),
            'artworkUrl' => !empty($episode['image']) ? $episode['image'] : $channel_image,
        ];

        $encoded     = htmlspecialchars(json_encode($props, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), ENT_QUOTES, 'UTF-8');
        $pod_title   = esc_html($props['title']);
        $pod_link    = esc_url($props['link']);
        $pod_date    = esc_html($props['date']);
        $pod_summary = esc_html($props['summary']);

        $podcast_icon = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
            . '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/>'
            . '<path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>'
            . '</svg>';
        $pod_play_icon = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'
            . '<path d="M8 5v14l11-7z"/>'
            . '</svg>';

        $static_html = '<div class="vvp-co__podcast-banner">'
            .   '<div class="vvp-co__podcast-inner">'
            .     ($props['artworkUrl']
                    ? '<div class="vvp-co__podcast-artwork-wrap"><img src="' . esc_url($props['artworkUrl']) . '" alt="Podcast" class="vvp-co__podcast-artwork" loading="lazy" decoding="async"></div>'
                    : '')
            .     '<div class="vvp-co__podcast-content">'
            .       '<div class="vvp-co__podcast-label">'
            .         '<span class="vvp-ui-badge vvp-ui-badge--pruefpunkt vvp-ui-badge--size-md"><span class="vvp-ui-badge__icon" aria-hidden="true">' . $podcast_icon . '</span>Podcast</span>'
            .       '</div>'
            .       '<a href="' . $pod_link . '" class="vvp-co__podcast-title" target="_blank" rel="noopener noreferrer">' . $pod_title . '</a>'
            .       ($props['summary'] ? '<p class="vvp-co__podcast-summary">' . $pod_summary . '</p>' : '')
            .       '<div class="vvp-co__podcast-footer">'
            .         '<span class="vvp-ui-meta-text vvp-co__podcast-date">' . $pod_date . '</span>'
            .         ($props['enclosure']
                        ? '<button type="button" class="vvp-co__podcast-listen-btn">' . $pod_play_icon . 'Anhören</button>'
                        : '')
            .       '</div>'
            .     '</div>'
            .   '</div>'
            . '</div>';

        return '<div class="vvp-co-podcast-mount" data-podcast-props="' . $encoded . '">' . $static_html . '</div>';
    }
}
