
<?php
/**
 * REST API for apsides data.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

add_action( 'rest_api_init', 'eas_register_apsides_endpoint' );

function eas_register_apsides_endpoint() {
    register_rest_route( 'eas/v1', '/apsides', array(
        'methods'             => 'GET',
        'callback'            => 'eas_get_apsides',
        'permission_callback' => '__return_true',
    ) );
}

function eas_get_apsides( WP_REST_Request $request ) {
    global $wpdb;

    $start_year = absint( $request->get_param( 'start_year' ) );
    $end_year   = absint( $request->get_param( 'end_year' ) );
    $timezone   = $request->get_param( 'timezone' );

    if ( ! $start_year || ! $end_year || $start_year > $end_year ) {
        return new WP_Error(
            'invalid_year_range',
            'Please provide a valid start and end year.',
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

    // Create year boundaries in the selected timezone.
    $start = new DateTimeImmutable(
        sprintf( '%04d-01-01 00:00:00', $start_year ),
        $selected_timezone
    );

    $end = new DateTimeImmutable(
        sprintf( '%04d-01-01 00:00:00', $end_year + 1 ),
        $selected_timezone
    );

    // Convert boundaries to UTC for the database query.
    $utc = new DateTimeZone( 'UTC' );

    $start_utc = $start->setTimezone( $utc )->format( 'Y-m-d H:i:s' );
    $end_utc   = $end->setTimezone( $utc )->format( 'Y-m-d H:i:s' );

    // IMPORTANT: These table names assume they exist exactly as written.
    $apsides_table = 'astro_apsides';
    $bodies_table  = 'astro_celestial_bodies';

    $sql = $wpdb->prepare(
        "SELECT
            a.id,
            a.body,
            c.name AS body_name,
            a.type,
            a.distance,
            a.time
        FROM {$apsides_table} AS a
        LEFT JOIN {$bodies_table} AS c
            ON a.body = c.id
        WHERE a.time >= %s
          AND a.time < %s
        ORDER BY a.time ASC",
        $start_utc,
        $end_utc
    );

    $results = $wpdb->get_results( $sql, ARRAY_A );

    if ( $wpdb->last_error ) {
        return new WP_Error(
            'database_error',
            'Unable to retrieve apsides data.',
            array( 'status' => 500 )
        );
    }

    // Return UTC timestamps consistently.
    foreach ( $results as &$row ) {
        $event_time = new DateTimeImmutable(
            $row['time'],
            $utc
        );

        $row['time'] = $event_time->format( 'Y-m-d\TH:i:s\Z' );
        $row['type'] = (int) $row['type'];
        $row['distance'] = (int) $row['distance'];
    }

    return rest_ensure_response( $results );
}
