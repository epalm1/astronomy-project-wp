
<?php
/**
 * REST API for Earth seasons.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
add_action( 'rest_api_init', 'eas_register_earth_seasons_api' );

function eas_register_earth_seasons_api() {
	register_rest_route(
		'eas/v1',
		'/earth-seasons',
		array(
			'methods'             => 'GET',
			'callback'            => 'eas_get_earth_seasons',
			'permission_callback'  => '__return_true',
			'args'                => array(
				'start_year' => array(
					'required'          => true,
					'sanitize_callback'  => 'absint',
				),
				'end_year' => array(
					'required'          => true,
					'sanitize_callback'  => 'absint',
				),
				'timezone' => array(
					'required'          => false,
					'sanitize_callback'  => 'sanitize_text_field',
				),
			),
		)
	);
}


function eas_get_earth_seasons( WP_REST_Request $request ) {
	global $wpdb;

	$start_year = absint( $request->get_param( 'start_year' ) );
	$end_year   = absint( $request->get_param( 'end_year' ) );
	$timezone   = $request->get_param( 'timezone' );

	if ( $start_year < 1900 || $end_year > 2199 || $start_year > $end_year ) {
		return new WP_Error(
			'invalid_year_range',
			'Invalid year range.',
			array( 'status' => 400 )
		);
	}

	if ( ( $end_year - $start_year ) > 30 ) {
		return new WP_Error(
			'year_range_too_large',
			'The year range cannot exceed 31 years.',
			array( 'status' => 400 )
		);
	}

	try {
		$timezone_object = new DateTimeZone(
			$timezone ? $timezone : 'UTC'
		);
	} catch ( Exception $e ) {
		return new WP_Error(
			'invalid_timezone',
			'Invalid timezone.',
			array( 'status' => 400 )
		);
	}

	// Calculate the selected calendar-year boundaries in the chosen timezone.
	$local_start = new DateTimeImmutable(
		$start_year . '-01-01 00:00:00',
		$timezone_object
	);

	$local_end = new DateTimeImmutable(
		( $end_year + 1 ) . '-01-01 00:00:00',
		$timezone_object
	);

	$utc_timezone = new DateTimeZone( 'UTC' );

	$utc_start = $local_start->setTimezone( $utc_timezone );
	$utc_end   = $local_end->setTimezone( $utc_timezone );

	$table_name = 'astro_earth_seasons';

	$sql = $wpdb->prepare(
		"SELECT id, time_utc, season
		FROM {$table_name}
		WHERE time_utc >= %s
		AND time_utc < %s
		ORDER BY time_utc ASC",
		$utc_start->format( 'Y-m-d H:i:s' ),
		$utc_end->format( 'Y-m-d H:i:s' )
	);

	$results = $wpdb->get_results( $sql );

	if ( null === $results ) {
		return new WP_Error(
			'earth_seasons_query_failed',
			'Could not retrieve Earth seasons.',
			array( 'status' => 500 )
		);
	}

	$events = array();

	foreach ( $results as $row ) {
		$date_utc = new DateTimeImmutable(
			$row->time_utc,
			$utc_timezone
		);

		$date_local = $date_utc->setTimezone( $timezone_object );

		$events[] = array(
			'id'       => (int) $row->id,
			'year'     => (int) $date_local->format( 'Y' ),
			'season'   => (int) $row->season,
			'time_utc' => $date_utc->format( 'Y-m-d\TH:i:s\Z' ),
		);
	}

	return rest_ensure_response( $events );
}
