<?php
/**
 * ViewCount::module_classnames()
 *
 * @package VVP\Divi5\ViewCount
 * @since 1.10.0
 */

namespace VVP\Divi5\ViewCount\ViewCountTrait;

if (!defined('ABSPATH')) {
    die('Direct access forbidden.');
}

trait ModuleClassnamesTrait
{
    public static function module_classnames($args)
    {
        $args['classnamesInstance']->add('vvp-view-count-module');
    }
}
