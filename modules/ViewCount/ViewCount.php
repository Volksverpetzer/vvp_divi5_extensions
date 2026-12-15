<?php
/**
 * Module: ViewCount class.
 *
 * @package VVP\Divi5\ViewCount
 * @since 1.10.0
 */

namespace VVP\Divi5\ViewCount;

if (!defined('ABSPATH')) {
    die('Direct access forbidden.');
}

use ET\Builder\Framework\DependencyManagement\Interfaces\DependencyInterface;
use ET\Builder\Packages\ModuleLibrary\ModuleRegistration;

/**
 * `ViewCount` module — a pill with the current article's Plausible pageviews,
 * fetched in the browser from the app server's stats proxy.
 *
 * @since 1.10.0
 */
class ViewCount implements DependencyInterface
{
    use ViewCountTrait\RenderCallbackTrait;
    use ViewCountTrait\ModuleClassnamesTrait;
    use ViewCountTrait\ModuleStylesTrait;
    use ViewCountTrait\ModuleScriptDataTrait;

    /**
     * Loads `ViewCount` and registers Front-End render callback.
     *
     * @since 1.10.0
     *
     * @return void
     */
    public function load()
    {
        $module_json_folder_path = VVP_DIVI5_JSON_PATH . 'view-count/';
        $source_module_json_path = VVP_DIVI5_PATH . 'src/components/view-count/module.json';

        if ( ! file_exists( $module_json_folder_path . 'module.json' ) && file_exists( $source_module_json_path ) ) {
            $module_json_folder_path = dirname( $source_module_json_path ) . '/';
        }

        add_action(
            'init',
            function () use ($module_json_folder_path) {
                ModuleRegistration::register_module(
                    $module_json_folder_path,
                    [
                        'render_callback' => [ViewCount::class, 'render_callback'],
                    ]
                );
            }
        );
    }
}
