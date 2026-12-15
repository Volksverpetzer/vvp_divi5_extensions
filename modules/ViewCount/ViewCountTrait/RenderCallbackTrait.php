<?php
/**
 * ViewCount::render_callback()
 *
 * @package VVP\Divi5\ViewCount
 * @since 1.10.0
 */

namespace VVP\Divi5\ViewCount\ViewCountTrait;

if (!defined('ABSPATH')) {
    die('Direct access forbidden.');
}

use ET\Builder\Packages\Module\Module;
use ET\Builder\FrontEnd\BlockParser\BlockParserStore;
use ET\Builder\Packages\Module\Options\Element\ElementComponents;
use VVP\Divi5\ViewCount\ViewCount;

trait RenderCallbackTrait
{
    /** The app server's Plausible proxy; the page path and a "/" follow. */
    const DEFAULT_STATS_URL = 'https://volksverpetzer-app.de/proxy/stats';

    /**
     * Path of the page being viewed, e.g. "/aktuelles/slug/", or '' off
     * singular pages and on a static front page, which has no article to
     * count (its path is "/site/" under a subdirectory install, not "/").
     * Uses the queried object rather than the global $post, which is the
     * template's post when the module renders from a Divi Theme Builder
     * template.
     *
     * @return string
     */
    private static function current_page_path()
    {
        if (!is_singular() || is_front_page()) {
            return '';
        }

        $id = get_queried_object_id();
        if (!$id) {
            return '';
        }

        $path = wp_parse_url((string) get_permalink($id), PHP_URL_PATH);

        return is_string($path) ? $path : '';
    }

    /**
     * The stats base URL from the settings, or the default when it's empty
     * or not http(s).
     *
     * @param string $raw URL as entered in the module settings.
     *
     * @return string
     */
    public static function resolve_stats_url($raw)
    {
        $raw = trim((string) $raw);

        if ('' === $raw || !preg_match('#^https?://#i', $raw)) {
            return self::DEFAULT_STATS_URL;
        }

        return rtrim($raw, '/');
    }

    /**
     * ViewCount render callback for server-side rendering.
     *
     * Renders the pill hidden and without a number: the frontend script
     * fetches the Plausible count and reveals it. Page HTML is cached at the
     * CDN, so a count rendered here would be stale anyway. Nothing is
     * rendered off singular pages, where there is no article to count.
     *
     * @since 1.10.0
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
        $path = self::current_page_path();
        if ('' === $path || '/' === $path) {
            return '';
        }

        $stats_url = self::resolve_stats_url($attrs['statsUrl']['innerContent']['desktop']['value'] ?? '');
        $min_views = max(0, (int) ($attrs['minViews']['innerContent']['desktop']['value'] ?? 0));

        // A button, so the pill can be dismissed by click, Enter or Space,
        // as the old Code module's click-to-hide. The labels are for screen
        // readers ("Aufrufe: 4.812, ausblenden"); sighted readers see the bare
        // number, and the title on hover. The number stays empty until the
        // script fills it.
        $html = '<button type="button" class="vvp-view-count" title="Ausblenden"'
            . ' data-stats-url="' . esc_url($stats_url) . '"'
            . ' data-path="' . esc_attr($path) . '"'
            . ' data-min-views="' . esc_attr((string) $min_views) . '"'
            . ' hidden>'
            . '<span class="vvp-view-count__label">Aufrufe: </span>'
            . '<span class="vvp-view-count__value"></span>'
            . '<span class="vvp-view-count__label">, ausblenden</span>'
            . '</button>';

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
            'classnamesFunction'  => [ViewCount::class, 'module_classnames'],
            'stylesComponent'     => [ViewCount::class, 'module_styles'],
            'scriptDataComponent' => [ViewCount::class, 'module_script_data'],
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
}
