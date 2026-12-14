
<?php
/**
 * REST API for eclipses.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

add_action( 'rest_api_init', 'eas_register_eclipses_endpoint' );

function eas_register_eclipses_endpoint() {
    register_rest_route( 'eas/v1', '/eclipses', array(
        'methods'             => 'GET',
        'callback'            => 'eas_get_eclipses',
        'permission_callback'  => '__return_true',
    ) );
}

function eas_get_eclipses( WP_REST_Request $request ) {
    global $wpdb;

    $year       = absint( $request->get_param( 'year' ) );
    $start_year = absint( $request->get_param( 'start_year' ) );
    $end_year   = absint( $request->get_param( 'end_year' ) );

    // Support either a single year or a year range.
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

    // Convert year boundaries to UTC for the database query.
    $utc = new DateTimeZone( 'UTC' );

    $start_utc = $start->setTimezone( $utc )->format( 'Y-m-d H:i:s' );
    $end_utc   = $end->setTimezone( $utc )->format( 'Y-m-d H:i:s' );

    $table_name = 'astro_eclipses';

    
$sql = $wpdb->prepare(
    "SELECT
        id,
        type,
        lunar_eclipse_type,
        `start`,
        `peak`,
        `end`,
        observable_in_est
    FROM {$table_name}
    WHERE `start` >= %s
      AND `start` < %s
    ORDER BY `start` ASC",
    $start_utc,
    $end_utc
);


    $results = $wpdb->get_results( $sql, ARRAY_A );

    if ( $wpdb->last_error ) {
        return new WP_Error(
            'eclipses_database_error',
            'Unable to retrieve eclipse data.',
            array( 'status' => 500 )
        );
    }

    foreach ( $results as &$row ) {
        // Database timestamps are assumed to be UTC.
        $start_time = new DateTimeImmutable( $row['start'], $utc );
        $peak_time  = new DateTimeImmutable( $row['peak'], $utc );
        $end_time   = new DateTimeImmutable( $row['end'], $utc );

        // Calculate total duration in seconds.
        $duration_seconds = $end_time->getTimestamp() - $start_time->getTimestamp();

        // Format the timestamps as UTC ISO strings.
        $row['start'] = $start_time->format( 'Y-m-d\TH:i:s.v\Z' );
        $row['peak']  = $peak_time->format( 'Y-m-d\TH:i:s.v\Z' );
        $row['end']   = $end_time->format( 'Y-m-d\TH:i:s.v\Z' );

        // Convert database values to numeric types.
        $row['id']                = (int) $row['id'];
        $row['type']              = (int) $row['type'];
        $row['observable_in_est'] = (int) $row['observable_in_est'];
        $row['duration_seconds']  = (int) $duration_seconds;
        $row['lunar_eclipse_type'] = $row['lunar_eclipse_type'] !== null
            ? (string) $row['lunar_eclipse_type']
            : null;

        // Eclipse type labels.
        // ASSUMPTION: 0 = Solar, 1 = Lunar.
        // Change these labels if your database uses a different mapping.
        switch ( $row['type'] ) {
            case 0:
                $row['eclipse_type'] = 'Päikesevarjutus';
                break;

            case 1:
                $row['eclipse_type'] = 'Kuuvarjutus';
                break;

            default:
                $row['eclipse_type'] = 'Eclipse type ' . $row['type'];
                break;
        }

        // Estonia visibility.
        $row['location'] = $row['observable_in_est']
            ? 'Observable in Estonia'
            : 'Not observable in Estonia';

        // Visibility percentage is not stored in this database table.
        $row['percent'] = null;
    }

    unset( $row );

    return rest_ensure_response( $results );
}
