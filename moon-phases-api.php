
<?php
/**
 * REST API for Moon phases.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

add_action( 'rest_api_init', 'eas_register_moon_phases_endpoint' );

function eas_register_moon_phases_endpoint() {
    register_rest_route( 'eas/v1', '/moon-phases', array(
        'methods'             => 'GET',
        'callback'            => 'eas_get_moon_phases',
        'permission_callback'  => '__return_true',
    ) );
}

function eas_get_moon_phases( WP_REST_Request $request ) {
    global $wpdb;

    $year     = absint( $request->get_param( 'year' ) );
    $timezone = $request->get_param( 'timezone' );

    if ( $year < 1900 || $year > 2199 ) {
        return new WP_Error(
            'invalid_year',
            'Year must be between 1900 and 2199.',
            array( 'status' => 400 )
        );
    }

    if ( empty( $timezone ) ) {
        $timezone = 'UTC';
    }

    try {
        $selected_timezone = new DateTimeZone( $timezone );
    } catch ( Exception $e ) {
        return new WP_Error(
            'invalid_timezone',
            'The provided timezone is invalid.',
            array( 'status' => 400 )
        );
    }

    // Selected calendar-year boundaries in the chosen timezone.
    $start = new DateTimeImmutable(
        sprintf( '%04d-01-01 00:00:00', $year ),
        $selected_timezone
    );

    $end = new DateTimeImmutable(
        sprintf( '%04d-01-01 00:00:00', $year + 1 ),
        $selected_timezone
    );

    // Convert year boundaries to UTC for querying.
    $utc = new DateTimeZone( 'UTC' );

    $start_utc = $start->setTimezone( $utc )->format( 'Y-m-d H:i:s' );
    $end_utc   = $end->setTimezone( $utc )->format( 'Y-m-d H:i:s' );

    $table_name = 'astro_moon_phases';

    $sql = $wpdb->prepare(
        "SELECT id, time_UTC, phase
        FROM {$table_name}
        WHERE time_UTC >= %s
          AND time_UTC < %s
        ORDER BY time_UTC ASC",
        $start_utc,
        $end_utc
    );

    $results = $wpdb->get_results( $sql, ARRAY_A );

    if ( $wpdb->last_error ) {
        return new WP_Error(
            'moon_phases_database_error',
            'Unable to retrieve Moon phase data.',
            array( 'status' => 500 )
        );
    }

    foreach ( $results as &$row ) {
        // Database values are UTC.
        $event_time = new DateTimeImmutable(
            $row['time_UTC'],
            $utc
        );

        $row['time_UTC'] = $event_time->format( 'Y-m-d\TH:i:s.v\Z' );
        $row['phase']    = (int) $row['phase'];
    }

    unset( $row );

    return rest_ensure_response( $results );
}
