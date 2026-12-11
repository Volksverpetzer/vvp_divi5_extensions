<?php
/**
 * TrendingItems::render_callback()
 *
 * @package VVP\Divi5\TrendingItems
 * @since 1.0.0
 */

namespace VVP\Divi5\TrendingItems\TrendingItemsTrait;

if (!defined('ABSPATH')) {
    die('Direct access forbidden.');
}

use ET\Builder\Packages\Module\Module;
use ET\Builder\FrontEnd\BlockParser\BlockParserStore;
use ET\Builder\Packages\Module\Options\Element\ElementComponents;
use VVP\Divi5\ContentOverview\ContentOverview;
use VVP\Divi5\Trending\TrendingSource;
use VVP\Divi5\TrendingItems\TrendingItems;

trait RenderCallbackTrait
{
    /**
     * `sizes` for the card images' srcset, matching this module's grid in
     * src/components/trending-items/style.css: one column up to 640px, three above
     * (about a third of the viewport until the content width caps them).
     */
    private const CARD_IMAGE_SIZES = '(max-width: 640px) 100vw, (max-width: 1023px) 33vw, 400px';

    /**
     * Lucide "arrow-up-right", shown next to the headline. Keep in sync with
     * the markup in src/components/trending-items/edit.tsx.
     */
    private const HEADLINE_ICON = '<svg class="vvp-ti__section-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>';

    public static function render_callback($attrs, $content, $block, $elements)
    {
        // Fields declared with attrName "<name>.innerContent" in module.json
        // are stored under attrs.<name>.innerContent.<bp>.value, not
        // attrs.<name>.<bp>.value — see PR #105.
        $show_thumb = ($attrs['showThumbnail']['innerContent']['desktop']['value'] ?? 'on') !== 'off';
        $range      = $attrs['range']['innerContent']['desktop']['value'] ?? 'last7days';
        $max_age    = $attrs['maxAge']['innerContent']['desktop']['value'] ?? 'any';
        $skip_first = ($attrs['skipFirst']['innerContent']['desktop']['value'] ?? 'off') === 'on';

        // "headline" lets editors replace "Trending"; "showHeadline" toggles
        // it. Unlike ContentOverview this defaults to off: existing
        // instances already sit under a separate Divi heading block, so an
        // unset attribute must not suddenly add a second heading.
        $headline_text = trim($attrs['headline']['innerContent']['desktop']['value'] ?? '');
        $show_headline = ($attrs['showHeadline']['innerContent']['desktop']['value'] ?? 'off') === 'on';
        if ('' === $headline_text) {
            $headline_text = 'Trending';
        }

        $parent       = BlockParserStore::get_parent($block->parsed_block['id'], $block->parsed_block['storeInstance']);
        $parent_attrs = $parent->attrs ?? [];

        return Module::render([
            'orderIndex'          => $block->parsed_block['orderIndex'],
            'storeInstance'       => $block->parsed_block['storeInstance'],
            'attrs'               => $attrs,
            'elements'            => $elements,
            'id'                  => $block->parsed_block['id'],
            'name'                => $block->block_type->name,
            'moduleCategory'      => $block->block_type->category,
            'classnamesFunction'  => [TrendingItems::class, 'module_classnames'],
            'stylesComponent'     => [TrendingItems::class, 'module_styles'],
            'scriptDataComponent' => [TrendingItems::class, 'module_script_data'],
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
                // Built by hand (not HTMLUtility) because the heading holds
                // an inline SVG, which HTMLUtility's esc_html would escape.
                $show_headline
                    ? '<h2 class="vvp-ti__section-title">'
                        . esc_html($headline_text)
                        . self::HEADLINE_ICON
                        . '</h2>'
                    : '',
                self::render_list($range, $max_age, $skip_first, $show_thumb),
            ],
        ]);
    }

    /** Number of cards shown. */
    private const ITEM_COUNT = 3;

    /**
     * The card list, or the empty-state message. Server-rendered cards,
     * hydrated by content-overview-frontend.js like the feed's; mirrors
     * src/components/trending-items/App.tsx.
     *
     * Reads the ranking shared with the most-read Artikelkarte
     * (TrendingSource::get_ranking()). "Ersten Artikel überspringen" leaves
     * out its first article -- with the hero's Zeitraum and Veröffentlicht
     * innerhalb, exactly the one the hero shows.
     */
    private static function render_list(string $range, string $max_age, bool $skip_first, bool $show_thumb): string
    {
        $cards = '';
        foreach (self::get_card_posts($range, $max_age, $skip_first) as $post) {
            $cards .= '<div class="vvp-ti__item">'
                . ContentOverview::render_article_card($post, false, 'trending', $show_thumb, self::CARD_IMAGE_SIZES)
                . '</div>';
        }

        return '' !== $cards
            ? '<div class="vvp-ti__list">' . $cards . '</div>'
            : '<div class="vvp-ti__empty">Keine Trending-Beiträge gefunden.</div>';
    }

    /**
     * The posts to show: the ranking's still-published articles (re-checked,
     * as a cached post may since have been unpublished -- the hero skips
     * those the same way), without the first if asked, ITEM_COUNT at most.
     *
     * @return list<\WP_Post>
     */
    private static function get_card_posts(string $range, string $max_age, bool $skip_first): array
    {
        $posts = [];
        foreach (TrendingSource::get_ranking($range, $max_age) as $post_id) {
            $post = get_post($post_id);
            if (ContentOverview::is_card_post($post)) {
                $posts[] = $post;
            }
        }

        return array_slice($posts, $skip_first ? 1 : 0, self::ITEM_COUNT);
    }
}
