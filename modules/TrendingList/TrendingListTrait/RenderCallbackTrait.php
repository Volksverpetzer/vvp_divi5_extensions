<?php
/**
 * TrendingList::render_callback()
 *
 * @package VVP\Divi5\TrendingList
 * @since 1.0.0
 */

namespace VVP\Divi5\TrendingList\TrendingListTrait;

if (!defined('ABSPATH')) {
    die('Direct access forbidden.');
}

use ET\Builder\Packages\Module\Module;
use ET\Builder\Framework\Utility\HTMLUtility;
use ET\Builder\FrontEnd\BlockParser\BlockParserStore;
use ET\Builder\Packages\Module\Options\Element\ElementComponents;
use VVP\Divi5\Trending\TrendingSource;
use VVP\Divi5\TrendingList\TrendingList;

trait RenderCallbackTrait
{
    /** Number of articles shown. */
    private const ITEM_COUNT = 3;

    public static function render_callback($attrs, $content, $block, $elements)
    {
        // "range" is declared with attrName "range.innerContent" in
        // module.json, so it's stored under attrs.range.innerContent.<bp>.value,
        // not attrs.range.<bp>.value — see PR #105.
        $range   = $attrs['range']['innerContent']['desktop']['value'] ?? 'last7days';
        $max_age = $attrs['maxAge']['innerContent']['desktop']['value'] ?? 'any';
        $skip    = ($attrs['skipFirst']['innerContent']['desktop']['value'] ?? 'off') === 'on';
        $items   = self::get_trending_items($range, $max_age, $skip);

        // "headline" replaces "Trending", "showHeadline" toggles it. Off
        // unless set, like TrendingItems: existing instances sit under a
        // separate Divi text module, which must not get a second heading.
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
            'classnamesFunction'  => [TrendingList::class, 'module_classnames'],
            'stylesComponent'     => [TrendingList::class, 'module_styles'],
            'scriptDataComponent' => [TrendingList::class, 'module_script_data'],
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
                $show_headline
                    ? HTMLUtility::render([
                        'tag'               => 'h2',
                        'attributes'        => ['class' => 'vvp-tl__section-title'],
                        'childrenSanitizer' => 'esc_html',
                        'children'          => $headline_text,
                    ])
                    : '',
                HTMLUtility::render([
                    'tag'               => 'div',
                    'attributes'        => [
                        'class'         => 'vvp-tl__mount',
                        'data-articles' => esc_attr(wp_json_encode($items)),
                    ],
                    'childrenSanitizer' => 'esc_html',
                    'children'          => '',
                ]),
            ],
        ]);
    }

    /**
     * The list items: the still-published articles of the ranking shared
     * with the most-read Artikelkarte (TrendingSource::get_ranking()),
     * without the first if "Ersten Artikel überspringen" is on -- with the
     * hero's Zeitraum and Veröffentlicht innerhalb, exactly the one the hero
     * shows. Unpublished posts are skipped before that, like the hero does,
     * so both stay in step.
     *
     * Not cached itself: the ranking is, and building ITEM_COUNT items from
     * it is cheap.
     *
     * @return list<array{title:string,link:string,date:string,authors:list<string>}>
     */
    private static function get_trending_items(string $range, string $max_age, bool $skip_first): array
    {
        $items = [];
        foreach (TrendingSource::get_ranking($range, $max_age) as $post_id) {
            if (count($items) >= self::ITEM_COUNT + 1) {
                break;
            }
            $item = self::build_post_data((int) $post_id);
            if (null !== $item) {
                $items[] = $item;
            }
        }

        return array_slice($items, $skip_first ? 1 : 0, self::ITEM_COUNT);
    }

    /**
     * @return array{title:string,link:string,date:string,authors:list<string>}|null
     */
    private static function build_post_data(int $post_id): ?array
    {
        $post = get_post($post_id);
        if (!$post || $post->post_status !== 'publish') {
            return null;
        }

        return [
            'title'   => html_entity_decode((string) get_the_title($post_id), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            'link'    => (string) get_permalink($post_id),
            'date'    => get_the_date('j. F Y', $post_id),
            'authors' => self::get_authors_for_post($post),
        ];
    }

    /**
     * Reads all co-authors for a post from PublishPress Authors (if active),
     * falling back to the single WordPress core post author. AuthorProfile
     * applies the same PublishPress-or-core-fallback idea, though it reads
     * the current archive/single context via get_archive_author() rather
     * than doing a per-post lookup -- see
     * AuthorProfileTrait/RenderCallbackTrait.php::get_authors_for_context().
     *
     * Uses get_post_authors() -- the current, non-deprecated template tag
     * (get_multiple_authors() and publishpress_authors_get_post_authors()
     * are both marked @deprecated in favor of it) -- and NOT
     * multiple_authors_get_authors(), which doesn't exist in this plugin at
     * all (function_exists() silently evaluated to false, so every post
     * always fell through to the single-author fallback below).
     *
     * @return list<string>
     */
    private static function get_authors_for_post(\WP_Post $post): array
    {
        if (function_exists('get_post_authors')) {
            $authors = get_post_authors($post->ID);
            $authors = is_array($authors) ? $authors : [];
            $names   = array_values(array_filter(
                array_map(
                    static fn ($author) => (string) ($author->display_name ?? ''),
                    $authors
                ),
                static fn (string $name) => $name !== ''
            ));

            if (!empty($names)) {
                return $names;
            }
        }

        $author_name = (string) get_the_author_meta('display_name', $post->post_author);
        return $author_name !== '' ? [$author_name] : [];
    }
}
