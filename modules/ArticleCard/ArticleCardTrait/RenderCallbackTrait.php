<?php
/**
 * ArticleCard::render_callback()
 *
 * @package VVP\Divi5\ArticleCard
 * @since 1.6.0
 */

namespace VVP\Divi5\ArticleCard\ArticleCardTrait;

if (!defined('ABSPATH')) {
    die('Direct access forbidden.');
}

use ET\Builder\Packages\Module\Module;
use ET\Builder\FrontEnd\BlockParser\BlockParserStore;
use ET\Builder\Packages\Module\Options\Element\ElementComponents;
use VVP\Divi5\ArticleCard\ArticleCard;
use VVP\Divi5\ContentOverview\ContentOverview;
use VVP\Divi5\Trending\TrendingSource;

trait RenderCallbackTrait
{
    /**
     * TTL for an empty most-read result (Plausible and WPP both unavailable,
     * or no post qualifies), so the card retries soon instead of showing the
     * newest-post fallback for a full hour. Same as TrendingItems.
     */
    private const EMPTY_RESULT_CACHE_TTL = 5 * \MINUTE_IN_SECONDS;

    /**
     * @param array          $attrs
     * @param string         $content
     * @param WP_Block       $block
     * @param ModuleElements $elements
     * @return string
     */
    public static function render_callback($attrs, $content, $block, $elements)
    {
        $parent = BlockParserStore::get_parent($block->parsed_block['id'], $block->parsed_block['storeInstance']);

        // Fields declared with attrName "<name>.innerContent" in module.json
        // are stored under attrs.<name>.innerContent.<bp>.value — see PR #105.
        $hero   = ($attrs['hero']['innerContent']['desktop']['value'] ?? 'off') === 'on';
        $source = $attrs['source']['innerContent']['desktop']['value'] ?? 'context';

        // How the post was picked: tracked with the hero's clicks, and only a
        // card that really shows the most-read article stays in the
        // Inhaltsübersicht feed -- the newest-post fallback is excluded there
        // like any other hero, so it doesn't show twice at the top.
        $hero_mode = 'context';
        if ('mostRead' === $source) {
            $post = self::get_most_read_post(
                $attrs['range']['innerContent']['desktop']['value'] ?? 'last7days',
                $attrs['maxAge']['innerContent']['desktop']['value'] ?? 'last7days'
            );
            $hero_mode = null !== $post ? 'most-read' : 'newest-fallback';
            $post    ??= self::get_newest_post();
        } else {
            $post = self::get_post_for_context($attrs, $block, $parent);
        }
        if (!$post) {
            return '';
        }

        $parent_attrs = $parent->attrs ?? [];

        return Module::render([
            'orderIndex'          => $block->parsed_block['orderIndex'],
            'storeInstance'       => $block->parsed_block['storeInstance'],
            'attrs'               => $attrs,
            'elements'            => $elements,
            'id'                  => $block->parsed_block['id'],
            'name'                => $block->block_type->name,
            'moduleCategory'      => $block->block_type->category,
            'classnamesFunction'  => [ArticleCard::class, 'module_classnames'],
            'stylesComponent'     => [ArticleCard::class, 'module_styles'],
            'scriptDataComponent' => [ArticleCard::class, 'module_script_data'],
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
                ContentOverview::render_article_card($post, $hero, 'feed', true, '', $hero_mode),
            ],
        ]);
    }

    /**
     * The most-read article ("Beitrag": "Meistgelesen"), or null when there
     * is none. Only the ID is cached (1h, like TrendingItems); the card is
     * rendered fresh, and the post is re-checked since it may have been
     * unpublished since.
     *
     * @param string $range   Ranking window ("Zeitraum").
     * @param string $max_age Publish-date limit ("Veröffentlicht innerhalb").
     */
    private static function get_most_read_post(string $range, string $max_age): ?\WP_Post
    {
        $cache_key = 'vvp_ac_most_read_v1_' . md5("{$range}_{$max_age}");
        $cached    = get_transient($cache_key);

        if (false === $cached) {
            $cached = 0;
            $ids    = TrendingSource::get_top_post_ids(5, $range, TrendingSource::published_after($max_age, time()));
            foreach ($ids as $post_id) {
                if (ContentOverview::is_card_post(get_post($post_id))) {
                    $cached = $post_id;
                    break;
                }
            }
            set_transient($cache_key, $cached, $cached > 0 ? HOUR_IN_SECONDS : self::EMPTY_RESULT_CACHE_TTL);
        }

        $post = (int) $cached > 0 ? get_post((int) $cached) : null;

        return ContentOverview::is_card_post($post) ? $post : null;
    }

    /**
     * The newest published article: the most-read card's fallback, so the
     * front page never loses its lead story when no ranking is available.
     */
    private static function get_newest_post(): ?\WP_Post
    {
        $posts = get_posts([
            'numberposts'   => 1,
            'post_type'     => 'post',
            'post_status'   => 'publish',
            'no_found_rows' => true,
        ]);

        return !empty($posts) && ContentOverview::is_card_post($posts[0]) ? $posts[0] : null;
    }

    /**
     * The post this card represents: the current loop iteration's post when
     * rendered inside a Divi Loop, otherwise the page's own post.
     *
     * Inside a Divi 5 Loop, the Loop item's post ID is the only candidate.
     * Divi neither switches the global post while rendering a Loop nor keeps
     * its LoopContext around for rendering (it is set while the Loop's
     * blocks are duplicated and cleared before they render), so the global
     * would be the page, or on a single-post template an unrelated article
     * that every iteration would repeat.
     *
     * Outside a Divi Loop, candidates in order, first match wins:
     *  1. The global post — what a loop that iterates with the_post() sets.
     *  2. The block's `postId` context (declared via usesContext in
     *     module.json) — for render paths that pass the loop item as context
     *     instead of switching the global.
     *  3. On singular requests, the queried object — the post actually being
     *     viewed. Inside a Theme Builder template the global is the
     *     template's own post (rejected below), so this lets a standalone
     *     card on a single-post template show the viewed article. It comes
     *     last so it never overrides a the_post() loop on a singular page.
     *
     * Only published posts of type "post" qualify (see
     * ContentOverview::is_card_post()). Besides limiting the card to
     * articles, this also rejects the Theme Builder template's own post, which
     * is what the global resolves to inside a template outside a loop — see
     * RelatedItems::current_post_id(). Renders nothing rather than the wrong
     * post when no candidate qualifies.
     *
     * @param array       $attrs  Module attributes.
     * @param \WP_Block   $block  Block being rendered.
     * @param object|null $parent The block's parent (BlockParserStore::get_parent()).
     */
    private static function get_post_for_context(array $attrs, $block, $parent): ?\WP_Post
    {
        $loop_post_id = self::get_loop_post_id($attrs, $parent, $block->parsed_block['storeInstance'] ?? null);
        if (null !== $loop_post_id) {
            $candidates = [$loop_post_id > 0 ? get_post($loop_post_id) : null];
        } else {
            $candidates = [get_post()];

            // Guard the ID: get_post(0) would fall back to the global again.
            $context_id = (int) ($block->context['postId'] ?? 0);
            if ($context_id > 0) {
                $candidates[] = get_post($context_id);
            }

            if (is_singular()) {
                // Same guard: get_post(0) would return the global.
                $queried_id = get_queried_object_id();
                if ($queried_id > 0) {
                    $candidates[] = get_post($queried_id);
                }
            }
        }

        foreach ($candidates as $post) {
            if (ContentOverview::is_card_post($post)) {
                return $post;
            }
        }

        return null;
    }

    /**
     * Post ID of the enclosing Divi Loop item, 0 inside a Loop item without
     * one, or null outside a Divi Loop.
     *
     * When Divi duplicates a Loop's block once per query result
     * (LoopUtils, the foreach around LoopContext::set_position_context()),
     * it stamps each copy with `__loop_source_id` and — for results that
     * resolve to a post — `__loop_post_id`, explicitly "for later use during
     * rendering". The Loop is enabled on a container (row, column, group),
     * so those attrs sit on an ancestor of this module, not on the module
     * itself: walk up to the nearest block carrying them.
     *
     * Read via isset() on plain arrays only — these are Divi-internal attrs,
     * and if Divi stops writing them the card falls back to the non-Loop
     * candidates instead of fataling.
     *
     * @param array       $attrs  Module attributes.
     * @param object|null $parent The module's parent block.
     * @param mixed       $store  The block parser store instance.
     */
    private static function get_loop_post_id(array $attrs, $parent, $store): ?int
    {
        $loop_attrs = $attrs;

        // Bounded walk: Divi nests section > row > column > (group…) > module.
        for ($depth = 0; $depth < 20; $depth++) {
            if (isset($loop_attrs['__loop_post_id'])) {
                return max(0, (int) $loop_attrs['__loop_post_id']);
            }
            if (isset($loop_attrs['__loop_source_id'])) {
                // A Loop item whose result isn't a post (term, user, …).
                return 0;
            }

            if (!is_object($parent) || !isset($parent->id)) {
                break;
            }
            $loop_attrs = is_array($parent->attrs ?? null) ? $parent->attrs : [];
            $parent     = null === $store ? null : BlockParserStore::get_parent($parent->id, $store);
        }

        return null;
    }
}
