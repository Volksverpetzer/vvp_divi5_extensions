<?php
/**
 * Keeps Image Source Control's credit links out of the article cards' links.
 *
 * Article cards (CardRenderTrait::render_featured_card()) are one
 * `<a class="vvp-co__feed-card">` around the image, title and meta data.
 * Image Source Control (ISC) wraps every <img> it knows with its credit, and
 * when the image has a source URL (or a licence URL) the credit is a link:
 * `<span class="isc-source-text"><a href="…">© …</a></span>`. Inside the card
 * that is a nested anchor, which HTML doesn't allow: the browser's parser
 * closes the card link at the credit, so the title, excerpt and footer fall
 * out of the link, and React's hydration of the card fails.
 *
 * ISC has no per-image setting for this, and its filters
 * (`isc_public_source_url_html`, `isc_overlay_html_source`) only get the image
 * ID, not where the image sits. So this unwraps any link inside a card's image
 * wrapper after ISC has run. The credit text stays; only the link around it
 * goes.
 *
 * WHERE it runs: ISC's free plugin adds its credits on `the_content` at
 * priority 20, but on the front page they arrive later, in the assembled
 * page. There the homepage's served HTML has the credit links inside the
 * cards, although the `the_content` filter below runs after ISC's.
 * vvp_wp_patches' VVP_ISC_Linked_Thumbnail_Fix ran into the same thing on the
 * front page (confirmed on prod, 2026-08/09) and repairs ISC's markup in the
 * page's output buffer instead. Which hook adds them there isn't public
 * (likely ISC Pro's overlays for images outside the content). So the links
 * are also removed from the whole page's output: a buffer started on `wp`,
 * as early as possible, so that it encloses any buffer ISC starts later and
 * its callback sees ISC's finished markup. The `the_content` filter stays:
 * it's cheap and covers content that never passes through this buffer
 * (e.g. a page fetched while another plugin's handler flushes early).
 *
 * frontend.tsx still checks each card before hydrating, for markup that
 * reaches the browser some other way: a split card is rendered on the client
 * instead of hydrated.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class VVP_Isc_Card_Credit_Links {

	// After ISC's add_sources_to_content (priority 20).
	const PRIORITY = 30;

	public static function init() {
		add_filter( 'the_content', array( __CLASS__, 'unwrap_links' ), self::PRIORITY );
		add_action( 'wp', array( __CLASS__, 'start_buffer' ), PHP_INT_MIN );
	}

	/**
	 * Starts the output buffer for front-end page views. `wp` fires only
	 * after the main query is set up; admin screens that call wp() (e.g. the
	 * post list) are skipped.
	 */
	public static function start_buffer() {
		if ( is_admin() || wp_doing_ajax() || wp_doing_cron() ) {
			return;
		}
		ob_start( array( __CLASS__, 'unwrap_links' ) );
	}

	/**
	 * Removes the <a> tags (keeping their content) inside each
	 * `.vvp-co__feed-image-wrap`. The wrapper holds only the <img> and ISC's
	 * spans, never a nested <div>, so its closing tag is the first `</div>`.
	 *
	 * Also the output buffer's callback: anything without a card (JSON,
	 * XML, pages without the module) is returned untouched by the first check.
	 *
	 * @param string $content Post content, or the whole page's output.
	 * @return string
	 */
	public static function unwrap_links( $content ) {
		if ( ! is_string( $content ) || false === strpos( $content, 'vvp-co__feed-image-wrap' ) ) {
			return $content;
		}

		$result = preg_replace_callback(
			'#(<div class="vvp-co__feed-image-wrap">)(.*?)(</div>)#s',
			static function ( $m ) {
				return $m[1] . preg_replace( '#</?a\b[^>]*>#i', '', $m[2] ) . $m[3];
			},
			$content
		);

		// preg_replace_callback() returns null on a PCRE error; never lose the content.
		return null === $result ? $content : $result;
	}
}
