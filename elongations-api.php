
<?php
/**
 * Planetary elongation REST API.
 *
 * Features:
 * - WordPress transient caching
 * - Stale cache fallback
 * - Atomic calculation locking
 * - Expired lock recovery
 * - Request range protection
 * - Python/SPICE calculation
 *
 * Endpoint:
 * /wp-json/eas/v1/elongations
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}


// ---------------------------------------------------------
// CONFIGURATION
// ---------------------------------------------------------

if ( ! defined( 'EAS_ELONG_CACHE_VERSION' ) ) {
    define( 'EAS_ELONG_CACHE_VERSION', 'v3' );
}

if ( ! defined( 'EAS_ELONG_CACHE_TTL' ) ) {
    define( 'EAS_ELONG_CACHE_TTL', 30 * DAY_IN_SECONDS );
}

if ( ! defined( 'EAS_ELONG_STALE_TTL' ) ) {
    define( 'EAS_ELONG_STALE_TTL', YEAR_IN_SECONDS );
}

if ( ! defined( 'EAS_ELONG_LOCK_TIMEOUT' ) ) {
    define( 'EAS_ELONG_LOCK_TIMEOUT', 600 );
}

if ( ! defined( 'EAS_ELONG_MAX_RANGE' ) ) {
    define( 'EAS_ELONG_MAX_RANGE', 15 );
}

if ( ! defined( 'EAS_ELONG_MIN_YEAR' ) ) {
    define( 'EAS_ELONG_MIN_YEAR', 1800 );
}

if ( ! defined( 'EAS_ELONG_MAX_YEAR' ) ) {
    define( 'EAS_ELONG_MAX_YEAR', 2199 );
}


// ---------------------------------------------------------
// REGISTER REST API
// ---------------------------------------------------------

add_action(
    'rest_api_init',
    'eas_register_elongations_api'
);

function eas_register_elongations_api() {

    register_rest_route(
        'eas/v1',
        '/elongations',
        [
            'methods' => WP_REST_Server::READABLE,

            'callback' => 'eas_get_elongations',

            'permission_callback' => '__return_true',

            'args' => [

                'start_year' => [
                    'required' => true,

                    'sanitize_callback' => 'absint',

                    'validate_callback' => function ( $param ) {

                        return is_numeric( $param )
                            && (int) $param == $param
                            && (int) $param >= EAS_ELONG_MIN_YEAR
                            && (int) $param <= EAS_ELONG_MAX_YEAR;
                    },
                ],

                'end_year' => [
                    'required' => true,

                    'sanitize_callback' => 'absint',

                    'validate_callback' => function ( $param ) {

                        return is_numeric( $param )
                            && (int) $param == $param
                            && (int) $param >= EAS_ELONG_MIN_YEAR
                            && (int) $param <= EAS_ELONG_MAX_YEAR;
                    },
                ],

                'timezone' => [
                    'required' => false,

                    'default' => 'UTC',

                    'sanitize_callback' => 'sanitize_text_field',

                    'validate_callback' => function ( $param ) {

                        try {
                            new DateTimeZone( $param );
                            return true;
                        } catch ( Exception $e ) {
                            return false;
                        }
                    },
                ],
            ],
        ]
    );
}


// ---------------------------------------------------------
// CACHE IDENTIFIERS
// ---------------------------------------------------------

function eas_elongation_cache_key(
    $start_year,
    $end_year,
    $timezone
) {

    $identifier = implode(
        '|',
        [
            EAS_ELONG_CACHE_VERSION,
            $start_year,
            $end_year,
            $timezone,
        ]
    );

    return 'eas_elong_' . md5( $identifier );
}


function eas_elongation_lock_key( $cache_key ) {

    return '_eas_elong_lock_' . md5( $cache_key );
}


// ---------------------------------------------------------
// LOCK HELPERS
// ---------------------------------------------------------

/**
 * Acquire an exclusive calculation lock.
 *
 * add_option() provides an atomic uniqueness check.
 */

function eas_elongation_acquire_lock( $lock_key ) {

    $lock_value = time();

    // Try acquiring a new lock.
    if (
        add_option(
            $lock_key,
            $lock_value,
            '',
            false
        )
    ) {
        return true;
    }

    // Existing lock.
    $existing_lock = get_option( $lock_key );

    // Recover locks older than the timeout.
    if (
        is_numeric( $existing_lock )
        && ( time() - (int) $existing_lock ) > EAS_ELONG_LOCK_TIMEOUT
    ) {

        global $wpdb;

        // Delete only the exact old lock value.
        $wpdb->query(
            $wpdb->prepare(
                "DELETE FROM {$wpdb->options}
                WHERE option_name = %s
                AND option_value = %s",
                $lock_key,
                maybe_serialize( $existing_lock )
            )
        );

        wp_cache_delete(
            $lock_key,
            'options'
        );

        // Try acquiring the lock again.
        if (
            add_option(
                $lock_key,
                $lock_value,
                '',
                false
            )
        ) {
            return true;
        }
    }

    return false;
}


/**
 * Release calculation lock.
 */

function eas_elongation_release_lock( $lock_key ) {

    delete_option( $lock_key );
}


// ---------------------------------------------------------
// PYTHON EXECUTION
// ---------------------------------------------------------

function eas_execute_elongation_calculation(
    $start_year,
    $end_year,
    $timezone
) {

    $python = 'C:\Users\panda\AppData\Local\Programs\Python\Python314\python.exe';
    $script = __DIR__ .
        '/calculations/elongation_calculations.py';


    // ------------------------------------------
    // Check files
    // ------------------------------------------

    if ( ! file_exists( $script ) ) {

        return new WP_Error(
            'elongation_script_missing',
            'Elongation calculation script not found.',
            [
                'status' => 500,
            ]
        );
    }

    if ( ! file_exists( $python ) ) {

        return new WP_Error(
            'elongation_python_missing',
            'Python executable not found.',
            [
                'status' => 500,
            ]
        );
    }


    // ------------------------------------------
    // Build command
    // ------------------------------------------

    $command = [
        $python,
        $script,
        '--start-year',
        (string) $start_year,
        '--end-year',
        (string) $end_year,
        '--timezone',
        $timezone,
    ];

    $escaped_command = array_map(
        'escapeshellarg',
        $command
    );

    $cmd = implode(
        ' ',
        $escaped_command
    );


    // ------------------------------------------
    // Temporary STDERR file
    // ------------------------------------------

    $stderr_file = tempnam(
        sys_get_temp_dir(),
        'eas_elong_'
    );

    if ( $stderr_file === false ) {

        return new WP_Error(
            'elongation_temp_file_failed',
            'Could not create temporary error log.',
            [
                'status' => 500,
            ]
        );
    }


    // ------------------------------------------
    // Process descriptors
    // ------------------------------------------

    $descriptors = [

        0 => [
            'pipe',
            'r',
        ],

        1 => [
            'pipe',
            'w',
        ],

        2 => [
            'file',
            $stderr_file,
            'w',
        ],
    ];


    $process = proc_open(
        $cmd,
        $descriptors,
        $pipes,
        __DIR__
    );


    if ( ! is_resource( $process ) ) {

        $stderr = file_get_contents( $stderr_file );

        error_log(
            'Elongation: could not start Python process. ' .
            $stderr
        );

        unlink( $stderr_file );

        return new WP_Error(
            'elongation_process_failed',
            'Could not start elongation calculation.',
            [
                'status' => 500,
            ]
        );
    }


    // ------------------------------------------
    // Read process output
    // ------------------------------------------

    fclose( $pipes[0] );

    $output = stream_get_contents(
        $pipes[1]
    );

    fclose( $pipes[1] );

    $exit_code = proc_close(
        $process
    );

    $stderr = file_get_contents(
        $stderr_file
    );

    unlink( $stderr_file );


    // ------------------------------------------
    // Check exit code
    // ------------------------------------------

    if ( $exit_code !== 0 ) {

        error_log(
            'Elongation calculation failed. ' .
            'Exit code: ' . $exit_code .
            ' | STDERR: ' . $stderr .
            ' | STDOUT: ' . $output
        );

        return new WP_Error(
            'elongation_calculation_failed',
            'Elongation calculation failed.',
            [
                'status' => 500,
            ]
        );
    }


    // ------------------------------------------
    // Validate JSON
    // ------------------------------------------

    $results = json_decode(
        $output,
        true
    );

    if (
        JSON_ERROR_NONE !== json_last_error()
        || ! is_array( $results )
    ) {

        error_log(
            'Invalid elongation JSON output: ' .
            $output
        );

        return new WP_Error(
            'invalid_elongation_output',
            'The calculation returned invalid data.',
            [
                'status' => 500,
            ]
        );
    }

    return $results;
}


// ---------------------------------------------------------
// MAIN REST API CALLBACK
// ---------------------------------------------------------

function eas_get_elongations( WP_REST_Request $request ) {

    // ------------------------------------------
    // Request parameters
    // ------------------------------------------

    $start_year = (int) $request->get_param( 'start_year' );

    $end_year = (int) $request->get_param( 'end_year' );

    $timezone = sanitize_text_field(
        $request->get_param( 'timezone' ) ?: 'UTC'
    );


    // ------------------------------------------
    // Validate years
    // ------------------------------------------

    if (
        $start_year < EAS_ELONG_MIN_YEAR
        || $start_year > EAS_ELONG_MAX_YEAR
        || $end_year < EAS_ELONG_MIN_YEAR
        || $end_year > EAS_ELONG_MAX_YEAR
        || $start_year > $end_year
    ) {

        return new WP_Error(
            'invalid_elongation_year_range',
            'Invalid year range.',
            [
                'status' => 400,
            ]
        );
    }


    // ------------------------------------------
    // Validate maximum range
    // ------------------------------------------

    if (
        ( $end_year - $start_year ) > EAS_ELONG_MAX_RANGE
    ) {

        return new WP_Error(
            'elongation_range_too_large',
            'Maximum calculation range is 15 calendar years.',
            [
                'status' => 400,
            ]
        );
    }


    // ------------------------------------------
    // Validate timezone
    // ------------------------------------------

    try {

        new DateTimeZone( $timezone );

    } catch ( Exception $e ) {

        return new WP_Error(
            'invalid_elongation_timezone',
            'Invalid timezone.',
            [
                'status' => 400,
            ]
        );
    }


    // ------------------------------------------
    // Cache identifiers
    // ------------------------------------------

    $cache_key = eas_elongation_cache_key(
        $start_year,
        $end_year,
        $timezone
    );

    $stale_key = $cache_key . '_stale';

    $lock_key = eas_elongation_lock_key(
        $cache_key
    );


    // ------------------------------------------
    // Normal cache lookup
    // ------------------------------------------

    $cached_results = get_transient(
        $cache_key
    );

    if ( false !== $cached_results ) {

        return rest_ensure_response(
            $cached_results
        );
    }


    // ------------------------------------------
    // Stale cache lookup
    // ------------------------------------------

    $stale_results = get_transient(
        $stale_key
    );


    // ------------------------------------------
    // Acquire calculation lock
    // ------------------------------------------

    $lock_acquired = eas_elongation_acquire_lock(
        $lock_key
    );


    if ( ! $lock_acquired ) {

        // Return stale results while another request calculates.
        if ( false !== $stale_results ) {

            return rest_ensure_response(
                $stale_results
            );
        }

        // Another request is calculating and no stale data exists.
        return new WP_Error(
            'elongation_calculation_in_progress',
            'Calculation is currently in progress. Please retry shortly.',
            [
                'status' => 503,
                'retry_after' => 3,
            ]
        );
    }


    // ------------------------------------------
    // Calculate
    // ------------------------------------------

    try {

        // Double-check cache after acquiring the lock.
        $cached_results = get_transient(
            $cache_key
        );

        if ( false !== $cached_results ) {

            return rest_ensure_response(
                $cached_results
            );
        }


        $results = eas_execute_elongation_calculation(
            $start_year,
            $end_year,
            $timezone
        );


        // --------------------------------------
        // Handle calculation errors
        // --------------------------------------

        if ( is_wp_error( $results ) ) {

            if ( false !== $stale_results ) {

                error_log(
                    'Elongation calculation failed. Returning stale cache.'
                );

                return rest_ensure_response(
                    $stale_results
                );
            }

            return $results;
        }


        // --------------------------------------
        // Save normal cache
        // --------------------------------------

        set_transient(
            $cache_key,
            $results,
            EAS_ELONG_CACHE_TTL
        );


        // --------------------------------------
        // Save stale cache
        // --------------------------------------

        set_transient(
            $stale_key,
            $results,
            EAS_ELONG_STALE_TTL
        );


        // --------------------------------------
        // Return results
        // --------------------------------------

        return rest_ensure_response(
            $results
        );


    } catch ( Throwable $e ) {

        error_log(
            'Elongation API exception: ' .
            $e->getMessage()
        );


        if ( false !== $stale_results ) {

            return rest_ensure_response(
                $stale_results
            );
        }


        return new WP_Error(
            'elongation_internal_error',
            'An internal calculation error occurred.',
            [
                'status' => 500,
            ]
        );


    } finally {

        // Always release the lock after acquiring it.
        eas_elongation_release_lock(
            $lock_key
        );
    }
}
