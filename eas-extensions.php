<?php
/**
 * Plugin Name:       Estonian Astronomy Society Extensions
 * Description:       Custom features and tools for astronoomia.ee.
 * Version:           0.1.0
 * Requires at least: 6.8
 * Requires PHP:      8.2
 * Author:            The WordPress Contributors
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       eas-extensions
 *
 * @package CreateBlock
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}
/**
 * Registers the block(s) metadata from the `blocks-manifest.php` and registers the block type(s)
 * based on the registered block metadata. Behind the scenes, it registers also all assets so they can be enqueued
 * through the block editor in the corresponding context.
 *
 * @see https://make.wordpress.org/core/2025/03/13/more-efficient-block-type-registration-in-6-8/
 * @see https://make.wordpress.org/core/2024/10/17/new-block-type-registration-apis-to-improve-performance-in-wordpress-6-7/
 */
function create_block_eas_extensions_block_init() {
	wp_register_block_types_from_metadata_collection( __DIR__ . '/build', __DIR__ . '/build/blocks-manifest.php' );
}
add_action( 'init', 'create_block_eas_extensions_block_init' );



// Load the REST APIs.
require_once __DIR__ . '/apsides-api.php';
require_once __DIR__ . '/moon-phases-api.php';
require_once __DIR__ . '/earth-seasons-api.php';
require_once __DIR__ . '/quadratures-api.php';
require_once __DIR__ . '/oppositions-api.php';
require_once __DIR__ . '/eclipses-api.php';
require_once __DIR__ . '/retrogrades-api.php';
require_once __DIR__ . '/elongations-api.php';
require_once __DIR__ . '/risesetmeridian-api.php';
require_once __DIR__ . '/conjunctions-api.php';
require_once __DIR__ . '/ephemeris-api.php';