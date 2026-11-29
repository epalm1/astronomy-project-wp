
<?php
/**
 * REST API for oppositions.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

add_action( 'rest_api_init', 'eas_register_oppositions_endpoint' );

function eas_register_oppositions_endpoint() {
    register_rest_route( 'eas/v1', '/oppositions', array(
        'methods'             => 'GET',
        'callback'            => 'eas_get_oppositions',
        'permission_callback'  => '__return_true',
    ) );
}

function eas_get_oppositions( WP_REST_Request $request ) {
    global $wpdb;

    // Support either a single year or a year range.
    $year       = absint( $request->get_param( 'year' ) );
    $start_year = absint( $request->get_param( 'start_year' ) );
    $end_year   = absint( $request->get_param( 'end_year' ) );

    if ( $year ) {
        $start_year = $year;
        $end_year   = $year;
    }

    if ( ! $start_year || ! $end_year ) {
        return new WP_Error(
            'invalid_year',
            'Please provide a year or start_year and end_year.',
            array( 'status' => 400 )
        );
    }

    if (
        $start_year < 1900 ||
        $end_year > 2199 ||
        $start_year > $end_year ||
        ( $end_year - $start_year ) > 30
    ) {
        return new WP_Error(
            'invalid_year_range',
            'Years must be between 1900 and 2199, with a maximum range of 31 years.',
            array( 'status' => 400 )
        );
    }

    $timezone = $request->get_param( 'timezone' );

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

    $oppositions_table = 'astro_oppositions';
    $bodies_table      = 'astro_celestial_bodies';

    $sql = $wpdb->prepare(
        "SELECT
            o.id,
            o.body,
            b.name AS body_name,
            o.time_UTC,
            o.phase_angle,
            o.magnitude
        FROM {$oppositions_table} AS o
        LEFT JOIN {$bodies_table} AS b
            ON o.body = b.id
        WHERE o.time_UTC >= %s
          AND o.time_UTC < %s
        ORDER BY o.time_UTC ASC",
        $start_utc,
        $end_utc
    );

    $results = $wpdb->get_results( $sql, ARRAY_A );

    if ( $wpdb->last_error ) {
        return new WP_Error(
            'oppositions_database_error',
            'Unable to retrieve opposition data.',
            array( 'status' => 500 )
        );
    }

    foreach ( $results as &$row ) {
        // Database timestamps are UTC.
        $event_time = new DateTimeImmutable(
            $row['time_UTC'],
            $utc
        );

        $row['time_UTC']    = $event_time->format( 'Y-m-d\TH:i:s.v\Z' );
        $row['id']          = (int) $row['id'];
        $row['body']        = (int) $row['body'];
        $row['phase_angle'] = (float) $row['phase_angle'];
        $row['magnitude']   = (float) $row['magnitude'];
    }

    unset( $row );

    return rest_ensure_response( $results );
}
