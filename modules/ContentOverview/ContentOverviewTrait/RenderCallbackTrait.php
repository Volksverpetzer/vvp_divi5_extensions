<?php
/**
 * ContentOverview::render_callback() — orchestrates data fetching, grouping, and rendering.
 *
 * @package VVP\Divi5\ContentOverview
 * @since 1.0.0
 */

namespace VVP\Divi5\ContentOverview\ContentOverviewTrait;

if (!defined('ABSPATH')) {
    die('Direct access forbidden.');
}

use ET\Builder\Packages\Module\Module;
use ET\Builder\FrontEnd\BlockParser\BlockParserStore;
use ET\Builder\Packages\Module\Options\Element\ElementComponents;
use VVP\Divi5\ContentOverview\ContentOverview;

require_once __DIR__ . '/DataFetchTrait.php';
require_once __DIR__ . '/FeedGroupTrait.php';
require_once __DIR__ . '/CardRenderTrait.php';

trait RenderCallbackTrait
{
    use DataFetchTrait;
    use FeedGroupTrait;
    use CardRenderTrait;

    // -------------------------------------------------------------------------
    // Main render callback
    // -------------------------------------------------------------------------

    /**
     * ContentOverview render callback for server-side rendering.
     *
     * @since 1.0.0
     *
     * @param array          $attrs    Block attributes saved by Visual Builder.
     * @param string         $content  Block content.
     * @param WP_Block       $block    Parsed block object being rendered.
     * @param ModuleElements $elements ModuleElements instance.
     *
     * @return string HTML rendered output.
     */
    public static function render_callback($attrs, $content, $block, $elements)
    {
        if (class_exists('\ET\Builder\FrontEnd\Assets\DynamicAssetsUtils')) {
            \ET\Builder\FrontEnd\Assets\DynamicAssetsUtils::enqueue_slider_script();
            \ET\Builder\FrontEnd\Assets\DynamicAssetsUtils::enqueue_video_overlay_script();
        }

        $parent       = BlockParserStore::get_parent($block->parsed_block['id'], $block->parsed_block['storeInstance']);
        $parent_attrs = $parent->attrs ?? [];

        $html = self::build_overview_html($attrs);

        return Module::render([
            'orderIndex'          => $block->parsed_block['orderIndex'],
            'storeInstance'       => $block->parsed_block['storeInstance'],
            'attrs'               => $attrs,
            'elements'            => $elements,
            'id'                  => $block->parsed_block['id'],
            'name'                => $block->block_type->name,
            'moduleCategory'      => $block->block_type->category,
            'classnamesFunction'  => [ContentOverview::class, 'module_classnames'],
            'stylesComponent'     => [ContentOverview::class, 'module_styles'],
            'scriptDataComponent' => [ContentOverview::class, 'module_script_data'],
            'parentAttrs'         => $parent_attrs,
            'parentId'            => $parent->id ?? '',
            'parentName'          => $parent->blockName ?? '',
            'children'            => [
                ElementComponents::component([
                    'attrs'         => $attrs['module']['decoration'] ?? [],
                    'id'            => $block->parsed_block['id'],
                    'orderIndex'    => $block->parsed_block['orderIndex'],
                    'storeInstance' => $block->parsed_block['storeInstance'],
                ]),
                $html,
            ],
        ]);
    }

    // -------------------------------------------------------------------------
    // Data assembly
    // -------------------------------------------------------------------------

    /**
     * Fetch all data sources and assemble the complete overview HTML.
     *
     * @param array $attrs Block attributes saved by Visual Builder.
     *
     * @return string HTML markup.
     */
    private static function build_overview_html($attrs = [])
    {
        // "contentTypes" is declared with attrName "contentTypes.innerContent" in
        // module.json, so it's stored under attrs.contentTypes.innerContent.<bp>.value.
        // An empty/missing selection means "show everything" (backward compatible
        // with modules saved before this setting existed).
        $selected_types = $attrs['contentTypes']['innerContent']['desktop']['value'] ?? [];
        if (!is_array($selected_types) || empty($selected_types)) {
            $selected_types = ['articles-volksverpetzer', 'articles-pruefpunkt', 'instagram', 'youtube', 'podcast'];
        }
        $show_vvp_articles = in_array('articles-volksverpetzer', $selected_types, true);
        $show_pp_articles  = in_array('articles-pruefpunkt', $selected_types, true);
        $show_instagram    = in_array('instagram', $selected_types, true);
        $show_youtube      = in_array('youtube', $selected_types, true);
        $show_podcast      = in_array('podcast', $selected_types, true);

        // The filter toggle only makes sense when the feed actually mixes
        // article and non-article content — hide it when the editor narrowed
        // the selection down to only article sources, only non-article
        // sources, or a single content type (e.g. a podcast-only page).
        $has_articles     = $show_vvp_articles || $show_pp_articles;
        $has_non_articles = $show_instagram || $show_youtube || $show_podcast;
        $show_filter_toggle = $has_articles && $has_non_articles;

        // "headline" lets editors replace "Das Neueste"; "showHeadline"
        // hides it entirely (e.g. when the surrounding page already has its
        // own section heading above the module).
        $headline_text  = trim($attrs['headline']['innerContent']['desktop']['value'] ?? '');
        $show_headline  = ($attrs['showHeadline']['innerContent']['desktop']['value'] ?? 'on') !== 'off';
        if ('' === $headline_text) {
            $headline_text = 'Das Neueste';
        }

        // "itemsToShow" is the number of items visible on first load and the
        // batch size "Load more" reveals at a time. It is responsive: tablet
        // and phone values (inheriting from the next-larger breakpoint when
        // empty) are applied client-side via CSS classes, since the HTML is
        // the same for every device — see render_overview() and
        // src/components/content-overview/responsive-items.ts.
        //
        // $render_cap bounds how many items are fetched/pre-rendered in
        // total (hidden until revealed) so a large upstream feed (e.g. dozens
        // of podcast episodes) can't bloat the page. Kept tight (2x the
        // largest breakpoint count, capped at 60) since every
        // pre-rendered-but-hidden item still costs a full HTML+JSON payload
        // on every page view — one "Load more" batch's worth of headroom is
        // enough; a visitor who wants more can click again.
        $items_to_show = self::resolve_items_to_show($attrs['itemsToShow']['innerContent'] ?? []);
        $max_to_show   = max($items_to_show);

        // "showLoadMore" toggles the "Mehr laden" button. When off, there is
        // no reason to fetch/render anything past what's shown — cap the
        // render budget at exactly the largest itemsToShow instead of
        // leaving headroom for a button that won't exist.
        $show_load_more = ($attrs['showLoadMore']['innerContent']['desktop']['value'] ?? 'on') !== 'off';
        $render_cap     = $show_load_more ? min($max_to_show * 2, self::MAX_ITEMS_TO_SHOW) : $max_to_show;

        // 1. Fetch -----------------------------------------------------------

        $vp_posts = $show_vvp_articles ? self::fetch_volksverpetzer_articles() : [];
        $pp_posts = $show_pp_articles ? self::fetch_pruefpunkt_articles() : [];

        $insta_posts    = $show_instagram ? self::fetch_insta_feed('volksverpetzer') : [];
        $insta_pp_posts = $show_instagram ? self::fetch_insta_feed('pruefpunkt') : [];

        // Merge both accounts' Instagram posts. Dedupe by post ID: the proxy may
        // serve the same posts for both accounts (e.g. while the Prüfpunkt token
        // is misconfigured), which would otherwise duplicate every card.
        $insta_posts = array_merge($insta_posts, $insta_pp_posts);
        $seen_ig_ids = [];
        $insta_posts = array_values(array_filter($insta_posts, function ($post) use (&$seen_ig_ids) {
            $id = $post['id'] ?? null;
            if ($id === null || isset($seen_ig_ids[$id])) {
                return false;
            }
            $seen_ig_ids[$id] = true;
            return true;
        }));
        usort($insta_posts, function ($a, $b) {
            return (int) strtotime($b['timestamp'] ?? '') - (int) strtotime($a['timestamp'] ?? '');
        });

        $yt_videos = $show_youtube ? self::fetch_yt_feed() : [];

        $podcast_xml   = $show_podcast ? self::fetch_podcast_xml() : '';
        $podcast_data  = $show_podcast ? self::parse_podcast_feed($podcast_xml) : [];
        $podcast_items = $podcast_data['items'] ?? [];
        $channel_image = $podcast_data['channel_image'] ?? '';

        // 2. Sort articles, skip hero ----------------------------------------

        $all_articles = array_merge($vp_posts, $pp_posts);
        $seen_ids     = [];
        $all_articles = array_values(array_filter($all_articles, function ($post) use (&$seen_ids) {
            $id = $post['id'] ?? null;
            if ($id === null) {
                return false;
            }
            // Key includes the source: post IDs are only unique per site, so a
            // Prüfpunkt post must never be dropped for sharing an ID with a VVP post.
            $key = ($post['_vvp_source'] ?? 'volksverpetzer') . ':' . $id;
            if (isset($seen_ids[$key])) {
                return false;
            }
            $seen_ids[$key] = true;
            return true;
        }));
        usort($all_articles, function ($a, $b) {
            return (int) strtotime($b['date'] ?? '') - (int) strtotime($a['date'] ?? '');
        });
        $remaining = self::exclude_hero_post($all_articles);

        // 3. Build typed feed items ------------------------------------------

        $article_items = [];
        foreach ($remaining as $post) {
            $dt = self::parse_datetime($post['date'] ?? '');
            if ($dt) {
                $article_items[] = ['kind' => 'article', 'date' => $dt, 'data' => $post];
            }
        }

        $insta_items  = [];
        $insta_added  = 0;
        foreach ($insta_posts as $post) {
            $dt = self::parse_datetime($post['timestamp'] ?? '');
            if ($dt) {
                $insta_items[] = ['kind' => 'insta', 'date' => $dt, 'data' => $post];
                if (++$insta_added >= $render_cap) {
                    break;
                }
            }
        }

        $yt_items = [];
        $yt_added = 0;
        foreach ($yt_videos as $video) {
            $snippet  = $video['snippet'] ?? [];
            $pub_date = $snippet['publishedAt'] ?? '';
            $dt       = self::parse_datetime($pub_date);
            if (!$dt) {
                continue;
            }
            if (self::is_youtube_short_video($video)) {
                continue;
            }

            $thumbs    = $snippet['thumbnails'] ?? [];
            $thumb_url = $thumbs['maxres']['url']
                ?? $thumbs['standard']['url']
                ?? $thumbs['high']['url']
                ?? $thumbs['medium']['url']
                ?? $thumbs['default']['url']
                ?? '';

            $yt_items[] = ['kind' => 'youtube', 'date' => $dt, 'data' => [
                'id'           => $video['id'] ?? '',
                'title'        => $snippet['title'] ?? '',
                'description'  => $snippet['description'] ?? '',
                'publishedAt'  => $pub_date,
                'thumbnailUrl' => $thumb_url,
            ]];

            if (++$yt_added >= $render_cap) {
                break;
            }
        }

        // Every podcast episode becomes its own full-width banner card (not
        // just the latest one). An episode with a missing or unparseable
        // pubDate still gets shown (falling back to the same epoch
        // placeholder the single-episode code used before), sorted to the
        // end, rather than silently disappearing. Not capped here — the
        // whole feed is already fully parsed in memory by
        // parse_podcast_feed(), so truncating this list before picking the
        // pinned latest episode below could exclude the true latest episode
        // if the feed isn't strictly newest-first. Capped further down,
        // after the pinned episode has been chosen from the complete list.
        $podcast_feed = [];
        foreach ($podcast_items as $episode) {
            $dt             = self::parse_datetime($episode['pubDate'] ?? '') ?? new \DateTime('1970-01-01');
            $podcast_feed[] = ['kind' => 'podcast_banner', 'date' => $dt, 'data' => $episode];
        }

        // Extract the latest YouTube video as an always-shown banner.
        $yt_banner_feed = [];
        if (!empty($yt_items)) {
            usort($yt_items, function ($a, $b) {
                return $b['date']->getTimestamp() - $a['date']->getTimestamp();
            });
            $latest_yt        = array_shift($yt_items); // remove from regular pool
            $yt_banner_feed[] = ['kind' => 'youtube_banner', 'date' => $latest_yt['date'], 'data' => $latest_yt['data']];
        }

        // Extract the latest podcast episode as an always-shown banner too —
        // same treatment as the YouTube banner, and deliberately NOT a
        // bigger reservation: podcast episodes publish far less often than
        // articles, so reserving many of them (by rank) meant on a mixed
        // page they were almost always older than a full day's worth of
        // articles/Instagram — landing entirely in the hidden/"Load
        // more"-only bucket while eating the budget those faster-moving
        // sources needed to stay visible themselves (clicking "Load more"
        // then revealed only podcast episodes, since nothing else was left
        // in the buffer). One pinned episode is enough to guarantee a
        // podcast-only page never shows zero episodes; every other episode
        // now competes in the normal capped pool like everything else.
        $podcast_banner_feed = [];
        if (!empty($podcast_feed)) {
            // Sort by parsed date rather than trusting RSS feed order — the
            // pre-existing single-episode code assumed $podcast_items[0] was
            // always the newest, which isn't guaranteed for every feed.
            usort($podcast_feed, function ($a, $b) {
                return $b['date']->getTimestamp() - $a['date']->getTimestamp();
            });
            $podcast_banner_feed[] = array_shift($podcast_feed);
        }

        // Cap the *remaining* competitive pool now that the pinned episode
        // has been chosen from the complete, unsorted-by-rank list above —
        // the RSS feed can carry a station's entire back catalogue, and
        // there's no reason to sort/merge/render more of it below than
        // $render_cap could ever keep visible anyway.
        $podcast_feed = array_slice($podcast_feed, 0, $render_cap);

        // Pinned items are always included AND always visible on first
        // load, regardless of their date rank — see render_overview().
        foreach ($yt_banner_feed as &$item) {
            $item['_pinned'] = true;
        }
        unset($item);
        foreach ($podcast_banner_feed as &$item) {
            $item['_pinned'] = true;
        }
        unset($item);

        // 4. Merge, sort, cap ------------------------------------------------
        // The pinned YouTube and podcast banners (at most one of each) are
        // always included, never dropped by the cap. Articles, remaining
        // YouTube, Instagram, and every other podcast episode share
        // $render_cap (newest first). Pinned items are added ON TOP of that
        // cap rather than sharing its budget — subtracting their count first
        // could shrink the cappable slice below zero and, worse, let a tiny
        // $render_cap (e.g. itemsToShow=1 with "Load more" off) squeeze a
        // pinned item out entirely, breaking the one guarantee pinning
        // exists for. At most 2 extra items (one podcast, one YouTube) is a
        // small, predictable, worthwhile trade-off.

        $other_items = array_merge($article_items, $yt_items);
        usort($other_items, function ($a, $b) {
            return $b['date']->getTimestamp() - $a['date']->getTimestamp();
        });
        $other_items = array_slice($other_items, 0, $render_cap);

        $always_include = array_merge($podcast_banner_feed, $yt_banner_feed);

        $cappable = array_merge($insta_items, $other_items, $podcast_feed);
        usort($cappable, function ($a, $b) {
            return $b['date']->getTimestamp() - $a['date']->getTimestamp();
        });
        $cappable = array_slice($cappable, 0, $render_cap);

        $merged = array_merge($cappable, $always_include);
        usort($merged, function ($a, $b) {
            return $b['date']->getTimestamp() - $a['date']->getTimestamp();
        });

        // 5. Render ----------------------------------------------------------

        return self::render_overview($merged, $channel_image, $items_to_show, $show_filter_toggle, $show_load_more, $headline_text, $show_headline);
    }

    /**
     * Remove the post shown in the frontpage hero from the article list.
     *
     * The hero post is identified by ID, in this order:
     *  1. The post a hero Artikelkarte already rendered on this page
     *     (ContentOverview::$rendered_hero_id). The hero Loop can show any
     *     post (e.g. a sticky one), so this need not be the newest.
     *  2. Fallback for the legacy Divi Blog hero, which queries the local
     *     database live and always shows the newest published post: that
     *     post, looked up live.
     *
     * This feed mixes sources that can lag behind the hero: the local
     * article list sits in a short transient, and the Prüfpunkt/REST-fallback
     * data comes over HTTP with far longer caching. Dropping "our newest"
     * (the old array_slice($all_articles, 1)) therefore removed the wrong
     * article whenever the list was stale or a Prüfpunkt post happened to be
     * newest. Matching the hero by its actual post ID cannot misfire: if the
     * hero post is not in the (stale) list yet, nothing is dropped — the hero
     * post is not in the feed anyway, so no duplicate can appear.
     *
     * A hero set to "Meistgelesen" (its newest-article fallback included)
     * stays in the feed (ContentOverview::$hero_in_feed): then nothing is
     * dropped, so "Das Neueste" lists every new article. Only a hero showing
     * the Loop's or page's post -- the newest article -- is left out.
     *
     * @param array $articles Merged, deduped, date-sorted article list.
     *
     * @return array Articles without the hero post.
     */
    private static function exclude_hero_post(array $articles): array
    {
        if (!function_exists('get_posts')) {
            // Outside a full WP runtime (dev-preview.php): keep the old
            // skip-newest behaviour.
            return array_slice($articles, 1);
        }

        if (null !== self::$rendered_hero_id && self::$hero_in_feed) {
            return $articles;
        }

        $hero_id = self::$rendered_hero_id ?? 0;
        if (0 === $hero_id) {
            $hero_ids = get_posts([
                'numberposts'  => 1,
                'post_status'  => 'publish',
                'fields'       => 'ids',
                'no_found_rows' => true,
            ]);
            $hero_id = $hero_ids ? (int) $hero_ids[0] : 0;
        }

        if (0 === $hero_id) {
            // Cannot determine the hero post (empty site or query failure):
            // fall back to the old behaviour of skipping the newest article.
            return array_slice($articles, 1);
        }

        return array_values(array_filter($articles, function ($post) use ($hero_id) {
            // Post IDs are only unique per site — never match a Prüfpunkt
            // post against a Volksverpetzer hero ID.
            return 'volksverpetzer' !== ($post['_vvp_source'] ?? 'volksverpetzer')
                || (int) ($post['id'] ?? 0) !== $hero_id;
        }));
    }

    /**
     * Resolve the responsive "itemsToShow" attr into a count per breakpoint.
     *
     * An empty or invalid value inherits from the next-larger breakpoint, as
     * Divi does; desktop falls back to 24. Each count is clamped to 1–60.
     * Mirrors resolveItemsToShow() in responsive-items.ts.
     *
     * @param array $inner_content The attr's innerContent, keyed by breakpoint.
     *
     * @return array{desktop:int,tablet:int,phone:int}
     */
    private static function resolve_items_to_show($inner_content)
    {
        $parse = static function ($raw) {
            $n = (int) $raw;
            return $n > 0 ? min($n, self::MAX_ITEMS_TO_SHOW) : null;
        };
        $desktop = $parse($inner_content['desktop']['value'] ?? '') ?? 24;
        $tablet  = $parse($inner_content['tablet']['value'] ?? '') ?? $desktop;
        $phone   = $parse($inner_content['phone']['value'] ?? '') ?? $tablet;

        return [
            'desktop' => $desktop,
            'tablet'  => $tablet,
            'phone'   => $phone,
        ];
    }

    // -------------------------------------------------------------------------
    // Feed rendering
    // -------------------------------------------------------------------------

    /**
     * Render the grouped feed grid from a flat sorted item list.
     *
     * @param array  $feed_items         Flat list of typed feed items.
     * @param string $channel_image      Podcast channel artwork URL.
     * @param array  $items_to_show      Items visible on first load per
     *                                   breakpoint (desktop/tablet/phone);
     *                                   also the "Load more" batch sizes.
     * @param bool   $show_filter_toggle Whether to render the "Nur Artikel" toggle.
     * @param bool   $show_load_more     Whether to render the "Mehr laden" button.
     * @param string $headline_text      Section heading text.
     * @param bool   $show_headline      Whether to render the section heading at all.
     *
     * @return string HTML.
     */
    private static function render_overview($feed_items, $channel_image, $items_to_show, $show_filter_toggle, $show_load_more, $headline_text, $show_headline)
    {
        // Decide visibility from each item's rank in $feed_items — the
        // original, flat, date-sorted order — before group_feed_rows()
        // re-groups items into display rows below. Row-grouping can locally
        // reorder items (e.g. batching Instagram posts into groups of 3, or
        // delaying a partial row), so computing "hidden" from the
        // post-grouping iteration order would make "items shown" diverge
        // from "the N most recent items". Pinned items (the YouTube and
        // podcast banners) are additionally always visible regardless of
        // rank — see the "_pinned" tagging in build_overview_html().
        //
        // An item past the largest breakpoint count gets the `hidden`
        // attribute (hidden everywhere); an item past only some breakpoints'
        // counts gets a `vvp-co--hide-<breakpoint>` class per breakpoint,
        // which style.css hides inside that breakpoint's media query.
        $max_to_show = max($items_to_show);
        foreach ($feed_items as $rank => &$item) {
            $item['_hidden_all'] = false;
            $item['_hide_on']    = [];
            if (!empty($item['_pinned'])) {
                continue;
            }
            if ($rank >= $max_to_show) {
                $item['_hidden_all'] = true;
                continue;
            }
            foreach ($items_to_show as $breakpoint => $count) {
                if ($rank >= $count) {
                    $item['_hide_on'][] = $breakpoint;
                }
            }
        }
        unset($item);

        $rows      = self::group_feed_rows($feed_items, 3);
        $feed_html = '';
        $index     = 0;
        // Per breakpoint: does anything start out hidden there? Decides
        // whether "Mehr laden" is shown at that breakpoint.
        $hidden_on = array_fill_keys(array_keys($items_to_show), false);

        foreach ($rows as $row) {
            foreach ($row['items'] as $item) {
                $kind       = esc_attr($item['kind']);
                $is_hidden  = !empty($item['_hidden_all']);
                $hide_class = '';
                foreach ($item['_hide_on'] as $breakpoint) {
                    $hide_class .= ' vvp-co--hide-' . $breakpoint;
                }
                $item_attrs = ' data-co-index="' . $index . '"' . ($is_hidden ? ' hidden' : '');
                switch ($item['kind']) {
                    case 'podcast_banner':
                        $feed_html .= '<div class="vvp-co__feed-item vvp-co__feed-item--podcast' . $hide_class . '" data-co-kind="' . $kind . '"' . $item_attrs . '>'
                            . self::render_podcast_banner($item['data'], $channel_image)
                            . '</div>';
                        break;
                    case 'youtube_banner':
                    case 'youtube':
                        $feed_html .= '<div class="vvp-co__feed-item vvp-co__feed-item--youtube-banner' . $hide_class . '" data-co-kind="youtube"' . $item_attrs . '>'
                            . self::render_youtube_banner($item['data'])
                            . '</div>';
                        break;
                    case 'article':
                        $feed_html .= '<div class="vvp-co__feed-item' . $hide_class . '" data-co-kind="' . $kind . '"' . $item_attrs . '>'
                            . self::render_featured_card($item['data'])
                            . '</div>';
                        break;
                    case 'insta':
                        $feed_html .= '<div class="vvp-co__feed-item' . $hide_class . '" data-co-kind="' . $kind . '"' . $item_attrs . '>'
                            . self::render_insta_card($item['data'])
                            . '</div>';
                        break;
                    default:
                        // Unknown kind: don't advance the visible-item index for it.
                        continue 2;
                }
                $index++;
                foreach ($hidden_on as $breakpoint => $_) {
                    if ($is_hidden || in_array($breakpoint, $item['_hide_on'], true)) {
                        $hidden_on[$breakpoint] = true;
                    }
                }
            }
        }

        $filter_toggle_html = '';
        if ($show_filter_toggle) {
            $filter_toggle_html = '<label class="vvp-co__filter-toggle" for="vvp-co-filter-articles">'
                .   '<span class="vvp-co__filter-toggle-label">Nur Artikel</span>'
                .   '<span class="vvp-co__toggle-track">'
                .     '<input type="checkbox" class="vvp-co__toggle-input" id="vvp-co-filter-articles">'
                .     '<span class="vvp-co__toggle-thumb"></span>'
                .   '</span>'
                . '</label>';
        }

        $headline_html = $show_headline
            ? '<h2 class="vvp-co__section-title">' . esc_html($headline_text) . '</h2>'
            : '';

        // Skip the wrapping div entirely when there's nothing in it — no
        // headline and no filter toggle — rather than leaving an empty
        // flex container in the markup.
        $section_header = '';
        if ($headline_html || $filter_toggle_html) {
            $section_header = '<div class="vvp-co__section-header">'
                . $headline_html
                . $filter_toggle_html
                . '</div>';
        }

        $load_more_html = '';
        if ($show_load_more) {
            // Shown only at breakpoints where something starts out hidden;
            // the per-breakpoint batch sizes let frontend.tsx reveal the
            // right amount for the visitor's viewport.
            $btn_hide_class = '';
            foreach ($hidden_on as $breakpoint => $has_hidden) {
                if (!$has_hidden) {
                    $btn_hide_class .= ' vvp-co--hide-' . $breakpoint;
                }
            }
            $load_more_html = '<button type="button" class="vvp-co__load-more-btn' . $btn_hide_class . '" data-co-load-more'
                . ' data-co-batch-size="' . (int) $items_to_show['desktop'] . '"'
                . ' data-co-batch-size-tablet="' . (int) $items_to_show['tablet'] . '"'
                . ' data-co-batch-size-phone="' . (int) $items_to_show['phone'] . '"'
                . (in_array(true, $hidden_on, true) ? '' : ' hidden') . '>Mehr laden</button>';
        }

        return '<div class="vvp-co__wrapper">'
            . '<div class="vvp-co__feed-section">'
            .   $section_header
            .   '<div class="vvp-co__feed-grid">' . $feed_html . '</div>'
            .   $load_more_html
            . '</div>'
            . '</div>';
    }
}
