<?php
/**
 * Shared "most read" data source for TrendingItems and TrendingList.
 *
 * Ranks articles by unique visitors from Plausible's Stats API (v2) when
 * VVP_PLAUSIBLE_TOKEN is defined, and falls back to WordPress Popular Posts
 * (wpp_get_ids) when Plausible isn't configured, the request fails, or it
 * yields no published posts -- so an outage degrades the ranking instead of
 * emptying the module.
 *
 * Configuration (wp-config.php):
 *   define('VVP_PLAUSIBLE_TOKEN', '...');            // Stats API key, required
 *   define('VVP_PLAUSIBLE_SITE_ID', 'example.org');  // optional, default volksverpetzer.de
 *
 * Callers cache the result (1h transient), so this is hit a handful of times
 * per hour -- far below Plausible's 600 requests/hour/key limit.
 *
 * @package VVP\Divi5\Trending
 */

namespace VVP\Divi5\Trending;

if (!defined('ABSPATH')) {
    die('Direct access forbidden.');
}

class TrendingSource
{
    private const API_URL         = 'https://plausible.io/api/v2/query';
    private const DEFAULT_SITE_ID = 'volksverpetzer.de';
    private const REQUEST_TIMEOUT = 5;

    /**
     * Plausible returns at most this many pages; more than the callers ever
     * ask for (min(count * 5, 100)) leaves headroom for pages that don't map
     * to a published post (homepage, categories, author archives, ...).
     */
    private const PAGE_LIMIT = 200;

    /** Module "Zeitraum" option => rolling window in seconds. */
    private const RANGES = [
        'last24hours' => \DAY_IN_SECONDS,
        'last3days'   => 3 * \DAY_IN_SECONDS,
        'last7days'   => 7 * \DAY_IN_SECONDS,
        'last30days'  => 30 * \DAY_IN_SECONDS,
    ];

    /**
     * Module "Veröffentlicht innerhalb" option => maximum post age in
     * seconds; 'any' (or anything unknown) means no limit.
     */
    private const MAX_AGES = [
        'last24hours' => \DAY_IN_SECONDS,
        'last3days'   => 3 * \DAY_IN_SECONDS,
        'last7days'   => 7 * \DAY_IN_SECONDS,
        'last30days'  => 30 * \DAY_IN_SECONDS,
    ];

    /**
     * Unix timestamp a post must be published at or after for a module's
     * "Veröffentlicht innerhalb" option, or 0 for no limit.
     */
    public static function published_after(string $max_age, int $now): int
    {
        return isset(self::MAX_AGES[$max_age]) ? $now - self::MAX_AGES[$max_age] : 0;
    }

    /** Length of the shared, cached ranking (get_ranking()). */
    private const RANKING_SIZE = 10;

    /**
     * TTL for an empty ranking (Plausible and WPP both unavailable, or no
     * post qualifies), so it's retried soon instead of after a full hour.
     */
    private const EMPTY_RANKING_TTL = 5 * \MINUTE_IN_SECONDS;

    /**
     * The most-read articles for a Zeitraum / Veröffentlicht innerhalb pair,
     * most-read first, cached for an hour (5 minutes when empty).
     *
     * Shared by the most-read Artikelkarte, TrendingItems and TrendingList:
     * with the same settings they read the same cached list, so the hero's
     * article is always the one the Trending modules' "Ersten Artikel
     * überspringen" leaves out. Separate caches could disagree for up to an
     * hour and show the hero twice or skip an article.
     *
     * Only IDs are cached. Callers re-check each post (it may have been
     * unpublished since), and skip unpublished ones the same way, so they
     * stay in step.
     *
     * @param string $range   Ranking window ("Zeitraum").
     * @param string $max_age Publish-date limit ("Veröffentlicht innerhalb").
     * @return list<int>
     */
    public static function get_ranking(string $range, string $max_age): array
    {
        // Versioned: bump when what's cached here changes.
        $cache_key = 'vvp_ranking_v1_' . md5("{$range}_{$max_age}");
        $cached    = get_transient($cache_key);
        if (is_array($cached)) {
            return $cached;
        }

        $ids        = [];
        $candidates = self::get_top_post_ids(
            self::RANKING_SIZE * 5,
            $range,
            self::published_after($max_age, time())
        );
        foreach ($candidates as $post_id) {
            if (count($ids) >= self::RANKING_SIZE) {
                break;
            }
            // Articles only: WPP's fallback doesn't check type and status.
            $post = get_post($post_id);
            if (is_object($post) && 'post' === $post->post_type && 'publish' === $post->post_status) {
                $ids[] = (int) $post_id;
            }
        }

        set_transient($cache_key, $ids, empty($ids) ? self::EMPTY_RANKING_TTL : \HOUR_IN_SECONDS);

        return $ids;
    }

    /**
     * IDs of the most-read published posts in the range, most-read first.
     *
     * @param int $published_after Only posts published at or after this Unix
     *                             timestamp (GMT); 0 for no limit. Applied
     *                             while mapping Plausible's pages, so older
     *                             posts don't use up the limit.
     * @return list<int>
     */
    public static function get_top_post_ids(int $limit, string $range, int $published_after = 0): array
    {
        if ($limit <= 0) {
            return [];
        }

        $ids = self::fetch_plausible_ids($limit, $range, $published_after);

        return !empty($ids) ? $ids : self::fetch_wpp_ids($limit, $range, $published_after);
    }

    /**
     * @return list<int> [] when Plausible isn't configured or the request fails.
     */
    private static function fetch_plausible_ids(int $limit, string $range, int $published_after): array
    {
        if (!defined('VVP_PLAUSIBLE_TOKEN') || '' === (string) \VVP_PLAUSIBLE_TOKEN) {
            return [];
        }

        $site_id = defined('VVP_PLAUSIBLE_SITE_ID') && '' !== (string) \VVP_PLAUSIBLE_SITE_ID
            ? (string) \VVP_PLAUSIBLE_SITE_ID
            : self::DEFAULT_SITE_ID;

        $response = wp_remote_post(self::API_URL, [
            'timeout' => self::REQUEST_TIMEOUT,
            'headers' => [
                'Authorization' => 'Bearer ' . \VVP_PLAUSIBLE_TOKEN,
                'Content-Type'  => 'application/json',
            ],
            'body'    => (string) wp_json_encode(self::build_query($site_id, $range, time())),
        ]);

        if (is_wp_error($response)) {
            error_log('[vvp-divi5] Plausible trending query failed: ' . $response->get_error_message());
            return [];
        }

        $code = (int) wp_remote_retrieve_response_code($response);
        if (200 !== $code) {
            error_log("[vvp-divi5] Plausible trending query returned HTTP {$code}");
            return [];
        }

        $data = json_decode((string) wp_remote_retrieve_body($response), true);

        return self::map_paths_to_post_ids(self::extract_paths($data), $limit, $published_after);
    }

    /**
     * Plausible v2 query: unique visitors per page over a rolling window
     * ending now. An explicit datetime range instead of "day"/"7d"/"30d",
     * because those are calendar-based ("day" = today since midnight).
     *
     * @return array<string, mixed>
     */
    public static function build_query(string $site_id, string $range, int $now): array
    {
        $window = self::RANGES[$range] ?? self::RANGES['last7days'];

        return [
            'site_id'    => $site_id,
            'metrics'    => ['visitors'],
            'dimensions' => ['event:page'],
            'date_range' => [gmdate(\DATE_ATOM, $now - $window), gmdate(\DATE_ATOM, $now)],
            'filters'    => [['is_not', 'event:page', ['/']]],
            'order_by'   => [['visitors', 'desc']],
            'pagination' => ['limit' => self::PAGE_LIMIT],
        ];
    }

    /**
     * Page paths from a Plausible v2 response, in result order.
     *
     * @param mixed $data Decoded response body.
     * @return list<string>
     */
    public static function extract_paths($data): array
    {
        if (!is_array($data) || !isset($data['results']) || !is_array($data['results'])) {
            return [];
        }

        $paths = [];
        foreach ($data['results'] as $row) {
            $path = $row['dimensions'][0] ?? null;
            if (is_string($path) && '' !== $path && '/' === $path[0]) {
                $paths[] = $path;
            }
        }

        return $paths;
    }

    /**
     * Resolves paths to published post IDs, keeping order, dropping
     * duplicates (e.g. a post reached via two URLs), anything that isn't a
     * published post and posts published before $published_after.
     *
     * @param list<string> $paths
     * @return list<int>
     */
    public static function map_paths_to_post_ids(array $paths, int $limit, int $published_after = 0): array
    {
        $ids = [];
        foreach ($paths as $path) {
            if (count($ids) >= $limit) {
                break;
            }

            $post_id = (int) url_to_postid(home_url($path));
            if ($post_id <= 0 || in_array($post_id, $ids, true)) {
                continue;
            }

            $post = get_post($post_id);
            if ($post && 'post' === $post->post_type && 'publish' === $post->post_status
                && self::is_recent_enough($post, $published_after)) {
                $ids[] = $post_id;
            }
        }

        return $ids;
    }

    /**
     * Whether a post was published at or after $published_after (0 = always).
     */
    public static function is_recent_enough(\WP_Post $post, int $published_after): bool
    {
        if ($published_after <= 0) {
            return true;
        }

        $published = strtotime($post->post_date_gmt . ' UTC');

        return false !== $published && $published >= $published_after;
    }

    /**
     * WPP range arguments for a "Zeitraum" option. WPP only knows
     * last24hours/last7days/last30days/all natively; other windows (3 days)
     * go through its 'custom' range.
     *
     * @return array<string, int|string>
     */
    public static function wpp_range_args(string $range): array
    {
        if ('last3days' === $range) {
            return ['range' => 'custom', 'time_quantity' => 3, 'time_unit' => 'day'];
        }

        return ['range' => $range];
    }

    /**
     * Fallback: top post IDs via WordPress Popular Posts. [] when WPP is not active.
     *
     * With a publish-date limit, older posts are dropped here, so WPP is
     * asked for as many entries as Plausible returns (PAGE_LIMIT) rather than
     * just $limit. Like the Plausible path, this is a bounded scan: if more
     * than PAGE_LIMIT older posts outrank every recent one, the result is
     * short (the most-read hero then falls back to the newest article). An
     * accepted trade-off -- one cached query an hour instead of paging
     * through WPP's whole ranking.
     *
     * @return list<int>
     */
    private static function fetch_wpp_ids(int $limit, string $range, int $published_after): array
    {
        if (!function_exists('wpp_get_ids')) {
            return [];
        }

        $ids = wpp_get_ids(array_merge([
            'limit'     => $published_after > 0 ? self::PAGE_LIMIT : $limit,
            'post_type' => 'post',
        ], self::wpp_range_args($range)));
        if (!is_array($ids)) {
            return [];
        }
        $ids = array_map('intval', $ids);
        if ($published_after <= 0) {
            return $ids;
        }

        $result = [];
        foreach ($ids as $post_id) {
            if (count($result) >= $limit) {
                break;
            }
            $post = get_post($post_id);
            if ($post instanceof \WP_Post && self::is_recent_enough($post, $published_after)) {
                $result[] = $post_id;
            }
        }

        return $result;
    }
}
