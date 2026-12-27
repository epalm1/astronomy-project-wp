
<?php
/**
 * REST API for astronomical quadratures.
 *
 * @package EAS_Extensions
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Register quadratures REST API endpoint.
 */
function eas_register_quadratures_api() {

    register_rest_route(
        'eas/v1',
        '/quadratures',
        array(
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => 'eas_get_quadratures',
            'permission_callback' => '__return_true',
            'args'                => array(
                'start_year' => array(
                    'type'              => 'integer',
                    'default'           => 2020,
                    'sanitize_callback' => 'absint',
                ),
                'end_year' => array(
                    'type'              => 'integer',
                    'default'           => 2026,
                    'sanitize_callback' => 'absint',
                ),
                'timezone' => array(
                    'type'              => 'string',
                    'default'           => 'UTC',
                    'sanitize_callback' => 'sanitize_text_field',
                ),
            ),
        )
    );
}
add_action( 'rest_api_init', 'eas_register_quadratures_api' );



/**
 * Retrieve quadratures for the selected year range.
 *
 * @param WP_REST_Request $request REST API request.
 * @return WP_REST_Response|WP_Error
 */
function eas_get_quadratures( WP_REST_Request $request ) {

    global $wpdb;

    // Exact database table names.
    $table_quadratures = 'astro_quadratures';
    $table_bodies      = 'astro_celestial_bodies';

    $start_year = absint( $request->get_param( 'start_year' ) );
    $end_year   = absint( $request->get_param( 'end_year' ) );
    $timezone   = sanitize_text_field( $request->get_param( 'timezone' ) );

    // Validate year range.
    if (
        $start_year < 1900 ||
        $end_year > 2199 ||
        $start_year > $end_year
    ) {
        return new WP_Error(
            'invalid_year_range',
            'Invalid year range.',
            array( 'status' => 400 )
        );
    }

    // Validate timezone.
    try {
        $tz = new DateTimeZone( $timezone );
    } catch ( Exception $e ) {
        return new WP_Error(
            'invalid_timezone',
            'Invalid timezone.',
            array( 'status' => 400 )
        );
    }

    // Calculate calendar-year boundaries in the requested timezone.
    $start_local = new DateTimeImmutable(
        sprintf( '%04d-01-01 00:00:00', $start_year ),
        $tz
    );

    $end_local = new DateTimeImmutable(
        sprintf( '%04d-01-01 00:00:00', $end_year + 1 ),
        $tz
    );

    // Convert boundaries to UTC for database comparison.
    $utc = new DateTimeZone( 'UTC' );

    $start_date = $start_local
        ->setTimezone( $utc )
        ->format( 'Y-m-d H:i:s' );

    $end_date = $end_local
        ->setTimezone( $utc )
        ->format( 'Y-m-d H:i:s' );

    $sql = "
        SELECT
            q.id,
            q.outer_planet,
            cb.name AS planet_name,
            q.phase_angle,
            q.time
        FROM `{$table_quadratures}` AS q
        INNER JOIN `{$table_bodies}` AS cb
            ON q.outer_planet = cb.id
        WHERE q.time >= %s
          AND q.time < %s
        ORDER BY q.time ASC
    ";

    $sql = $wpdb->prepare(
        $sql,
        $start_date,
        $end_date
    );

    $results = $wpdb->get_results( $sql, ARRAY_A );

    if ( ! empty( $wpdb->last_error ) ) {
        return new WP_Error(
            'quadratures_database_error',
            'Could not retrieve quadratures.',
            array( 'status' => 500 )
        );
    }

    return rest_ensure_response( $results );
}

