
<?php
/**
 * Rise, set, meridian and observing locations REST API.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}


// --------------------------------------------------
// Configuration
// --------------------------------------------------

if ( ! defined( 'EAS_RSM_CACHE_VERSION' ) ) {
    define( 'EAS_RSM_CACHE_VERSION', 'v2' );
}

if ( ! defined( 'EAS_RSM_CACHE_TTL' ) ) {
    define( 'EAS_RSM_CACHE_TTL', 30 * DAY_IN_SECONDS );
}

if ( ! defined( 'EAS_RSM_STALE_CACHE_TTL' ) ) {
    define( 'EAS_RSM_STALE_CACHE_TTL', YEAR_IN_SECONDS );
}

if ( ! defined( 'EAS_RSM_LOCK_TIMEOUT' ) ) {
    define( 'EAS_RSM_LOCK_TIMEOUT', 600 );
}


add_action( 'rest_api_init', 'eas_register_risesetmeridian_api' );


// --------------------------------------------------
// Register routes
// --------------------------------------------------

function eas_register_risesetmeridian_api() {

    register_rest_route( 'eas/v1', '/locations', [
        'methods'             => WP_REST_Server::READABLE,
        'callback'            => 'eas_get_locations',
        'permission_callback' => '__return_true',
    ] );

    register_rest_route( 'eas/v1', '/risesetmeridian', [
        'methods'             => WP_REST_Server::READABLE,
        'callback'            => 'eas_get_risesetmeridian',
        'permission_callback' => '__return_true',

        'args' => [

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
                'required'          => false,
                'default'           => 101,
                'sanitize_callback' => function ( $value ) {
                    return is_numeric( $value ) ? (float) $value : 101;
                },
            ],

            'temperature' => [
                'required'          => false,
                'default'           => 10,
                'sanitize_callback' => function ( $value ) {
                    return is_numeric( $value ) ? (float) $value : 10;
                },
            ],
        ],
    ] );
}


// --------------------------------------------------
// Locations endpoint
// --------------------------------------------------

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

        error_log(
            'Observing locations database error: ' .
            $wpdb->last_error
        );

        return new WP_Error(
            'locations_database_error',
            'Could not retrieve observing locations.',
            [ 'status' => 500 ]
        );
    }

    return rest_ensure_response( $results );
}


// --------------------------------------------------
// Main calculation endpoint
// --------------------------------------------------

function eas_get_risesetmeridian( WP_REST_Request $request ) {

    global $wpdb;

    $location_id = absint(
        $request->get_param( 'location_id' )
    );

    $body = strtolower(
        sanitize_text_field(
            $request->get_param( 'body' )
        )
    );

    $start_date = sanitize_text_field(
        $request->get_param( 'start_date' )
    );

    $end_date = sanitize_text_field(
        $request->get_param( 'end_date' )
    );

    $pressure = (float) $request->get_param( 'pressure' );

    $temperature = (float) $request->get_param( 'temperature' );


    // --------------------------------------------------
    // Validate body
    // --------------------------------------------------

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


    // --------------------------------------------------
    // Validate dates
    // --------------------------------------------------

    
    $start_date = $request->get_param('start_date');
    $end_date   = $request->get_param('end_date');

    $min_date = '1800-01-01';
    $max_date = '2199-12-31';

    $start = DateTimeImmutable::createFromFormat('!Y-m-d', $start_date);
    $end   = DateTimeImmutable::createFromFormat('!Y-m-d', $end_date);

    if (
        !$start ||
        !$end ||
        $start->format('Y-m-d') !== $start_date ||
        $end->format('Y-m-d') !== $end_date
    ) {
        return new WP_Error(
            'invalid_date',
            'Invalid date format. Use YYYY-MM-DD.',
            ['status' => 400]
        );
    }

    if ($start_date < $min_date || $end_date > $max_date) {
        return new WP_Error(
            'date_out_of_range',
            'Dates must be between 1800 and 2199.',
            ['status' => 400]
        );
    }

    if ($end < $start) {
        return new WP_Error(
            'invalid_date_range',
            'End date cannot be before start date.',
            ['status' => 400]
        );
    }

    $maximum_end = $start->modify('+3 months');

    if ($end > $maximum_end) {
        return new WP_Error(
            'date_range_too_large',
            'The maximum allowed date range is 3 months.',
            ['status' => 400]
        );
    }



    // --------------------------------------------------
    // Validate atmospheric parameters
    // --------------------------------------------------

    if (
        ! is_finite( $pressure ) ||
        ! is_finite( $temperature ) ||
        $pressure < 0 ||
        $pressure > 120 ||
        $temperature <= -273 ||
        $temperature > 100
    ) {

        return new WP_Error(
            'invalid_atmospheric_parameters',
            'Invalid pressure or temperature.',
            [ 'status' => 400 ]
        );
    }


    // --------------------------------------------------
    // Retrieve observing location
    // --------------------------------------------------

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

        error_log(
            'Observing location database error: ' .
            $wpdb->last_error
        );

        return new WP_Error(
            'locations_database_error',
            'Could not retrieve selected observing location.',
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


    // --------------------------------------------------
    // Coordinates and elevation
    // --------------------------------------------------

    $latitude = (float) $location['latitude'];

    $longitude = (float) $location['longitude'];

    // Database elevation is metres.
    // Python expects kilometres.
    $height = $location['elevation'] !== null
        ? (float) $location['elevation'] / 1000
        : 0.035;


    if (
        ! is_finite( $latitude ) ||
        ! is_finite( $longitude ) ||
        ! is_finite( $height ) ||
        $latitude < -90 ||
        $latitude > 90 ||
        $longitude < -180 ||
        $longitude > 180
    ) {

        return new WP_Error(
            'invalid_coordinates',
            'Invalid observing location coordinates.',
            [ 'status' => 400 ]
        );
    }


    // --------------------------------------------------
    // Cache key
    // --------------------------------------------------

    // Include all calculation inputs in the key.
    // This prevents different locations or settings
    // from sharing the same cached result.

    $cache_data = [
        'version'     => EAS_RSM_CACHE_VERSION,
        'location_id' => $location_id,
        'latitude'    => $latitude,
        'longitude'   => $longitude,
        'height'      => $height,
        'body'        => $body,
        'start_date'  => $start_date,
        'end_date'    => $end_date,
        'pressure'    => $pressure,
        'temperature' => $temperature,
    ];

    $cache_identifier = md5(
        wp_json_encode( $cache_data )
    );

    $cache_key = 'eas_rsm_' . $cache_identifier;

    $stale_cache_key = $cache_key . '_stale';


    // --------------------------------------------------
    // Fresh cache
    // --------------------------------------------------

    $cached_results = get_transient( $cache_key );

    if ( $cached_results !== false ) {
        return rest_ensure_response( $cached_results );
    }


    // --------------------------------------------------
    // Stale cache for fallback
    // --------------------------------------------------

    $stale_results = get_transient( $stale_cache_key );


    // --------------------------------------------------
    // Acquire calculation lock
    // --------------------------------------------------

    $lock_key = 'eas_rsm_lock_' . $cache_identifier;

    $lock_value = (string) time() . '_' . wp_generate_uuid4();

    $lock_acquired = add_option(
        $lock_key,
        $lock_value,
        '',
        false
    );


    // --------------------------------------------------
    // Recover expired lock
    // --------------------------------------------------

    if ( ! $lock_acquired ) {

        $existing_lock = get_option( $lock_key );

        $existing_lock_time = 0;

        if ( is_string( $existing_lock ) ) {

            $parts = explode( '_', $existing_lock, 2 );

            $existing_lock_time = isset( $parts[0] )
                ? (int) $parts[0]
                : 0;
        }

        if (
            $existing_lock_time > 0 &&
            ( time() - $existing_lock_time ) > EAS_RSM_LOCK_TIMEOUT
        ) {

            // Delete only the exact expired lock value.
            $wpdb->delete(
                $wpdb->options,
                [
                    'option_name'  => $lock_key,
                    'option_value' => $existing_lock,
                ],
                [ '%s', '%s' ]
            );

            wp_cache_delete( $lock_key, 'options' );

            $lock_acquired = add_option(
                $lock_key,
                $lock_value,
                '',
                false
            );
        }
    }


    // --------------------------------------------------
    // Another request owns the lock
    // --------------------------------------------------

    if ( ! $lock_acquired ) {

        // Check fresh cache again.
        $cached_results = get_transient( $cache_key );

        if ( $cached_results !== false ) {
            return rest_ensure_response( $cached_results );
        }

        if ( $stale_results !== false ) {
            return rest_ensure_response( $stale_results );
        }

        return new WP_Error(
            'risesetmeridian_calculation_in_progress',
            'Calculation is currently in progress. Please try again shortly.',
            [
                'status'      => 503,
                'retry_after' => 3,
            ]
        );
    }


    // --------------------------------------------------
    // Run Python calculation
    // --------------------------------------------------

    $stderr_file = null;

    try {

        // Recheck cache after acquiring the lock.
        $cached_results = get_transient( $cache_key );

        if ( $cached_results !== false ) {
            return rest_ensure_response( $cached_results );
        }


        // Python executable.
        $python = 'C:\Users\panda\AppData\Local\Programs\Python\Python314\python.exe';

        // Python script.
        $script = __DIR__ . '/calculations/risesetmeridian.py';


        if ( ! file_exists( $python ) ) {
            throw new RuntimeException(
                'Python executable not found: ' . $python
            );
        }

        if ( ! file_exists( $script ) ) {
            throw new RuntimeException(
                'Rise/set/meridian script not found: ' . $script
            );
        }


        // Build command as an argument array.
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


        // Use PHP's built-in tempnam(), not wp_tempnam().
        $stderr_file = tempnam(
            sys_get_temp_dir(),
            'eas-rsm-'
        );

        if ( ! $stderr_file ) {
            throw new RuntimeException(
                'Could not create temporary stderr file.'
            );
        }


        $descriptorspec = [
            0 => [ 'pipe', 'r' ],
            1 => [ 'pipe', 'w' ],
            2 => [ 'file', $stderr_file, 'w' ],
        ];


        $process = proc_open(
            $command,
            $descriptorspec,
            $pipes,
            __DIR__
        );

        if ( ! is_resource( $process ) ) {
            throw new RuntimeException(
                'Could not start Python calculation process.'
            );
        }


        fclose( $pipes[0] );

        $output = stream_get_contents( $pipes[1] );

        fclose( $pipes[1] );

        $exit_code = proc_close( $process );


        // Read Python stderr.
        $stderr = '';

        if ( file_exists( $stderr_file ) ) {
            $stderr = file_get_contents( $stderr_file );
        }


        if ( $exit_code !== 0 ) {

            error_log(
                'Rise/set/meridian Python error. ' .
                'Exit code: ' . $exit_code .
                ' | STDERR: ' . $stderr .
                ' | STDOUT: ' . $output
            );

            throw new RuntimeException(
                'Python calculation failed: ' . $stderr
            );
        }


        // Decode Python JSON.
        $results = json_decode( $output, true );

        if (
            JSON_ERROR_NONE !== json_last_error() ||
            ! is_array( $results )
        ) {

            error_log(
                'Invalid rise/set/meridian JSON output: ' .
                $output
            );

            throw new RuntimeException(
                'Python returned invalid JSON.'
            );
        }


        // Cache successful results.
        set_transient(
            $cache_key,
            $results,
            EAS_RSM_CACHE_TTL
        );

        set_transient(
            $stale_cache_key,
            $results,
            EAS_RSM_STALE_CACHE_TTL
        );


        return rest_ensure_response( $results );


    } catch ( Throwable $e ) {

        error_log(
            'Rise/set/meridian API error: ' .
            $e->getMessage()
        );


        // Use stale results if Python fails.
        if ( $stale_results !== false ) {
            return rest_ensure_response( $stale_results );
        }


        return new WP_Error(
            'risesetmeridian_calculation_failed',
            'Rise/set/meridian calculation failed.',
            [
                'status'  => 500,
                'details' => $e->getMessage(),
            ]
        );


    } finally {

        // Remove temporary stderr file.
        if (
            $stderr_file &&
            file_exists( $stderr_file )
        ) {
            @unlink( $stderr_file );
        }

        // Release only the lock owned by this request.
        if ( $lock_acquired ) {

            $current_lock = get_option( $lock_key );

            if (
                (string) $current_lock ===
                (string) $lock_value
            ) {
                delete_option( $lock_key );
            }
        }
    }
}
