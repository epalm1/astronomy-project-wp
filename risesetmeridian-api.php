
<?php
/**
 * Rise, set, meridian and observing locations REST API.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

add_action( 'rest_api_init', 'eas_register_risesetmeridian_api' );


/**
 * Register REST API endpoints.
 */
function eas_register_risesetmeridian_api() {

    // Observing locations.
    register_rest_route( 'eas/v1', '/locations', [
        'methods'             => WP_REST_Server::READABLE,
        'callback'            => 'eas_get_locations',
        'permission_callback' => '__return_true',
    ] );

    // Rise, set and meridian calculations.
    register_rest_route( 'eas/v1', '/risesetmeridian', [
        'methods'             => WP_REST_Server::READABLE,
        'callback'            => 'eas_get_risesetmeridian',
        'permission_callback' => '__return_true',
        'args'                => [
            'location_id' => [
                'required'          => true,
                'type'              => 'integer',
                'sanitize_callback' => 'absint',
            ],
            'body' => [
                'required'          => true,
                'sanitize_callback' => 'sanitize_text_field',
            ],
            'start_date' => [
                'required'          => true,
                'sanitize_callback' => 'sanitize_text_field',
            ],
            'end_date' => [
                'required'          => true,
                'sanitize_callback' => 'sanitize_text_field',
            ],
            'pressure' => [
                'required' => false,
                'default'  => 101,
            ],
            'temperature' => [
                'required' => false,
                'default'  => 10,
            ],
        ],
    ] );
}


/**
 * Retrieve all observing locations.
 *
 * @return WP_REST_Response|WP_Error
 */
function eas_get_locations() {

    global $wpdb;

    $table = 'astro_locations';

    $results = $wpdb->get_results(
        "SELECT
            id,
            name,
            latitude,
            longitude,
            elevation
         FROM `{$table}`
         ORDER BY name ASC",
        ARRAY_A
    );

    if ( ! empty( $wpdb->last_error ) ) {
        return new WP_Error(
            'locations_database_error',
            'Could not retrieve observing locations.',
            [ 'status' => 500 ]
        );
    }

    return rest_ensure_response( $results );
}


/**
 * Calculate rise, set and meridian times for a selected location.
 *
 * @param WP_REST_Request $request REST request.
 * @return WP_REST_Response|WP_Error
 */
function eas_get_risesetmeridian( WP_REST_Request $request ) {

    global $wpdb;

    $location_id = absint( $request->get_param( 'location_id' ) );

    $body        = strtolower(
        sanitize_text_field( $request->get_param( 'body' ) )
    );

    $start_date  = sanitize_text_field(
        $request->get_param( 'start_date' )
    );

    $end_date    = sanitize_text_field(
        $request->get_param( 'end_date' )
    );

    $pressure    = (float) $request->get_param( 'pressure' );
    $temperature = (float) $request->get_param( 'temperature' );

    // Retrieve selected location from the database.
    $location = $wpdb->get_row(
        $wpdb->prepare(
            "SELECT
                id,
                name,
                latitude,
                longitude,
                elevation
             FROM `astro_locations`
             WHERE id = %d",
            $location_id
        ),
        ARRAY_A
    );

    if ( ! empty( $wpdb->last_error ) ) {
        return new WP_Error(
            'locations_database_error',
            'Could not retrieve selected location.',
            [ 'status' => 500 ]
        );
    }

    if ( ! $location ) {
        return new WP_Error(
            'invalid_location',
            'Selected observing location does not exist.',
            [ 'status' => 400 ]
        );
    }

    // Get coordinates from the database.
    $latitude  = (float) $location['latitude'];
    $longitude = (float) $location['longitude'];

    // Database elevation is in metres.
    // Python calculation expects kilometres.
    $height = $location['elevation'] !== null
        ? (float) $location['elevation'] / 1000
        : 0.035;

    // Validate coordinates.
    if (
        $latitude < -90 ||
        $latitude > 90 ||
        $longitude < -180 ||
        $longitude > 180
    ) {
        return new WP_Error(
            'invalid_coordinates',
            'Invalid location coordinates.',
            [ 'status' => 400 ]
        );
    }

    // Validate celestial body.
    $allowed_bodies = [
        'sun',
        'moon',
        'mercury',
        'venus',
        'mars',
        'jupiter',
        'saturn',
        'uranus',
        'neptune',
    ];

    if ( ! in_array( $body, $allowed_bodies, true ) ) {
        return new WP_Error(
            'invalid_body',
            'Invalid celestial body.',
            [ 'status' => 400 ]
        );
    }

    // Validate dates.
    $start = DateTime::createFromFormat( '!Y-m-d', $start_date );
    $end   = DateTime::createFromFormat( '!Y-m-d', $end_date );

    if (
        ! $start ||
        ! $end ||
        $start->format( 'Y-m-d' ) !== $start_date ||
        $end->format( 'Y-m-d' ) !== $end_date ||
        $start_date > $end_date
    ) {
        return new WP_Error(
            'invalid_date_range',
            'Invalid date range. Use YYYY-MM-DD.',
            [ 'status' => 400 ]
        );
    }

    // Python executable.
    $python = 'C:\Users\helenaangela\AppData\Local\Programs\Python\Python314\python.exe';

    // Python calculation script.
    $script = __DIR__ . '/calculations/risesetmeridian.py';

    if ( ! file_exists( $script ) ) {
        return new WP_Error(
            'risesetmeridian_script_missing',
            'Rise/set/meridian calculation script not found.',
            [ 'status' => 500 ]
        );
    }

    // Build command without shell interpolation.
    $command = [
        $python,
        $script,
        '--latitude',
        (string) $latitude,
        '--longitude',
        (string) $longitude,
        '--height',
        (string) $height,
        '--body',
        $body,
        '--start_date',
        $start_date,
        '--end_date',
        $end_date,
        '--pressure',
        (string) $pressure,
        '--temperature',
        (string) $temperature,
    ];

    $process = proc_open(
        $command,
        [
            0 => [ 'pipe', 'r' ],
            1 => [ 'pipe', 'w' ],
            2 => [ 'pipe', 'w' ],
        ],
        $pipes,
        __DIR__
    );

    if ( ! is_resource( $process ) ) {
        return new WP_Error(
            'python_execution_failed',
            'Unable to start rise/set/meridian calculation.',
            [ 'status' => 500 ]
        );
    }

    fclose( $pipes[0] );

    $output = stream_get_contents( $pipes[1] );
    $error  = stream_get_contents( $pipes[2] );

    fclose( $pipes[1] );
    fclose( $pipes[2] );

    $exit_code = proc_close( $process );

    if ( $exit_code !== 0 ) {

    error_log(
        'Rise/set/meridian calculation failed. Exit code: ' . $exit_code .
        ' | STDERR: ' . $error .
        ' | STDOUT: ' . $output
    );

    return new WP_Error(
        'risesetmeridian_calculation_failed',
        'Rise/set/meridian calculation failed.',
        [ 'status' => 500 ]
    );
}

    $results = json_decode( $output, true );

    if (
        JSON_ERROR_NONE !== json_last_error() ||
        ! is_array( $results )
    ) {
        error_log(
            'Invalid rise/set/meridian JSON output: ' . $output
        );

        return new WP_Error(
            'invalid_python_output',
            'The calculation returned invalid data.',
            [ 'status' => 500 ]
        );
    }

    return rest_ensure_response( $results );
}
