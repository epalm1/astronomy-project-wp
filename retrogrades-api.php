
<?php
/**
 * Retrograde periods REST API.
 *
 * Features:
 * - WordPress transient caching
 * - Stale cache fallback
 * - Calculation locking
 * - Automatic expired lock recovery
 * - Request range protection
 * - Python/SPICE calculation
 *
 * Endpoint:
 * /wp-json/eas/v1/retrogrades
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}


// ---------------------------------------------------------
// CONFIGURATION
// ---------------------------------------------------------

define( 'EAS_RETRO_CACHE_VERSION', 'v1' );

define( 'EAS_RETRO_CACHE_TTL', 30 * DAY_IN_SECONDS );

define( 'EAS_RETRO_STALE_TTL', YEAR_IN_SECONDS );

define( 'EAS_RETRO_LOCK_TIMEOUT', 600 );

define( 'EAS_RETRO_MAX_RANGE', 5 );

define( 'EAS_RETRO_MIN_YEAR', 1800 );

define( 'EAS_RETRO_MAX_YEAR', 2199 );


// ---------------------------------------------------------
// REGISTER REST API
// ---------------------------------------------------------

add_action(
    'rest_api_init',
    'eas_register_retrogrades_api'
);


function eas_register_retrogrades_api() {

    register_rest_route(
        'eas/v1',
        '/retrogrades',
        [
            'methods' => WP_REST_Server::READABLE,

            'callback' => 'eas_get_retrogrades',

            'permission_callback' => '__return_true',

            'args' => [

                'start_year' => [
                    'required' => true,

                    'sanitize_callback' => 'absint',

                    'validate_callback' => function ( $param ) {

                        return is_numeric( $param )
                            && (int) $param >= EAS_RETRO_MIN_YEAR
                            && (int) $param <= EAS_RETRO_MAX_YEAR;
                    },
                ],

                'end_year' => [
                    'required' => true,

                    'sanitize_callback' => 'absint',

                    'validate_callback' => function ( $param ) {

                        return is_numeric( $param )
                            && (int) $param >= EAS_RETRO_MIN_YEAR
                            && (int) $param <= EAS_RETRO_MAX_YEAR;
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
// CACHE KEY
// ---------------------------------------------------------

function eas_retrograde_cache_key(
    $start_year,
    $end_year,
    $timezone
) {

    $identifier = implode(
        '_',
        [
            EAS_RETRO_CACHE_VERSION,
            $start_year,
            $end_year,
            $timezone,
        ]
    );

    return 'eas_retro_' . md5( $identifier );
}


// ---------------------------------------------------------
// LOCK HELPERS
// ---------------------------------------------------------

function eas_retrograde_lock_key( $cache_key ) {

    return '_eas_retro_lock_' . md5( $cache_key );
}


/**
 * Acquire an exclusive calculation lock.
 *
 * add_option() provides an atomic uniqueness check
 * through the WordPress options database.
 */

function eas_retrograde_acquire_lock( $lock_key ) {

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
        && ( time() - (int) $existing_lock ) > EAS_RETRO_LOCK_TIMEOUT
    ) {

        // Conditional removal to avoid deleting a newer lock.
        global $wpdb;

        $wpdb->query(
            $wpdb->prepare(
                "DELETE FROM {$wpdb->options}
                WHERE option_name = %s
                AND option_value = %s",
                $lock_key,
                maybe_serialize( $existing_lock )
            )
        );

        wp_cache_delete( $lock_key, 'options' );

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

function eas_retrograde_release_lock( $lock_key ) {

    delete_option( $lock_key );
}


// ---------------------------------------------------------
// PYTHON EXECUTION
// ---------------------------------------------------------

function eas_execute_retrograde_calculation(
    $start_year,
    $end_year,
    $timezone
) {

    // Python executable.
    $python = EAS_PYTHON_EXECUTABLE;
    clearstatcache();

    error_log( 'Python path: ' . $python );
    error_log( 'Python exists: ' . var_export( file_exists( $python ), true ) );
    error_log( 'Python readable: ' . var_export( is_readable( $python ), true ) );
    error_log( 'Python realpath: ' . var_export( realpath( $python ), true ) );
    error_log( 'Python directory exists: ' . var_export( is_dir( dirname( $python ) ), true ) );
    error_log( 'Open basedir: ' . var_export( ini_get( 'open_basedir' ), true ) );
    error_log( 'PHP working directory: ' . getcwd() );
    error_log( 'Python executable: ' . $python );
    error_log( 'PHP file location: ' . __FILE__ );

    // Python calculation script.
    $script = __DIR__ . '/calculations/retrograde_calculations.py';

    if ( ! file_exists( $script ) ) {

        return new WP_Error(
            'retrograde_script_missing',
            'Retrograde calculation script not found.',
            [
                'status' => 500,
            ]
        );
    }


    if ( ! file_exists( $python ) ) {

        return new WP_Error(
            'python_executable_missing',
            'Python executable not found.',
            [
                'status' => 500,
            ]
        );
    }


    // Command arguments.
    $command = [
        $python,
        $script,
        (string) $start_year,
        (string) $end_year,
        $timezone,
    ];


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
            'pipe',
            'w',
        ],
    ];


    $process = proc_open(
        $command,
        $descriptors,
        $pipes,
        __DIR__
    );


    if ( ! is_resource( $process ) ) {

        return new WP_Error(
            'python_execution_failed',
            'Unable to start Python calculation.',
            [
                'status' => 500,
            ]
        );
    }


    // Close standard input.
    fclose( $pipes[0] );


    // Read output.
    $output = stream_get_contents( $pipes[1] );

    $error = stream_get_contents( $pipes[2] );


    fclose( $pipes[1] );

    fclose( $pipes[2] );


    // Get exit status.
    $exit_code = proc_close( $process );

    error_log( 'Python exit code: ' . $exit_code );
    error_log( 'Python output length: ' . strlen( $output ) );


    if ( $exit_code !== 0 ) {

        error_log(
            'Retrograde calculation failed. ' .
            'Exit code: ' . $exit_code .
            ' | STDERR: ' . $error .
            ' | STDOUT: ' . $output
        );


        return new WP_Error(
            'retrograde_calculation_failed',
            'Retrograde calculation failed.',
            [
                'status' => 500,
            ]
        );
    }


    // Decode JSON.
    $results = json_decode(
        $output,
        true
    );


    if (
        JSON_ERROR_NONE !== json_last_error()
        || ! is_array( $results )
    ) {

        error_log(
            'Invalid retrograde JSON output: ' . $output
        );


        return new WP_Error(
            'invalid_python_output',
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

function eas_get_retrogrades( WP_REST_Request $request ) {

    // ------------------------------------------
    // REQUEST PARAMETERS
    // ------------------------------------------

    $start_year = (int) $request->get_param( 'start_year' );

    $end_year = (int) $request->get_param( 'end_year' );

    $timezone = $request->get_param( 'timezone' ) ?: 'UTC';


    // ------------------------------------------
    // YEAR VALIDATION
    // ------------------------------------------

    if (
        $start_year < EAS_RETRO_MIN_YEAR
        || $start_year > EAS_RETRO_MAX_YEAR
        || $end_year < EAS_RETRO_MIN_YEAR
        || $end_year > EAS_RETRO_MAX_YEAR
        || $start_year > $end_year
    ) {

        return new WP_Error(
            'invalid_year_range',
            'Invalid year range.',
            [
                'status' => 400,
            ]
        );
    }


    // ------------------------------------------
    // MAXIMUM RANGE VALIDATION
    // ------------------------------------------

    if (
        ( $end_year - $start_year ) > EAS_RETRO_MAX_RANGE
    ) {

        return new WP_Error(
            'range_too_large',
            'Maximum calculation range is 5 years.',
            [
                'status' => 400,
            ]
        );
    }


    // ------------------------------------------
    // TIMEZONE VALIDATION
    // ------------------------------------------

    try {

        new DateTimeZone( $timezone );

    } catch ( Exception $e ) {

        return new WP_Error(
            'invalid_timezone',
            'Invalid timezone.',
            [
                'status' => 400,
            ]
        );
    }


    // ------------------------------------------
    // CACHE IDENTIFIERS
    // ------------------------------------------

    $cache_key = eas_retrograde_cache_key(
        $start_year,
        $end_year,
        $timezone
    );

    $stale_key = $cache_key . '_stale';

    $lock_key = eas_retrograde_lock_key(
        $cache_key
    );


    // ------------------------------------------
    // CACHE LOOKUP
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
    // STALE CACHE LOOKUP
    // ------------------------------------------

    $stale_results = get_transient(
        $stale_key
    );


    // ------------------------------------------
    // ACQUIRE CALCULATION LOCK
    // ------------------------------------------

    $lock_acquired = eas_retrograde_acquire_lock(
        $lock_key
    );


    if ( ! $lock_acquired ) {

        // Return stale results if available.
        if ( false !== $stale_results ) {

            return rest_ensure_response(
                $stale_results
            );
        }


        // Another request is calculating.
        return new WP_Error(
            'retrograde_calculation_in_progress',
            'Calculation is currently in progress. Please retry shortly.',
            [
                'status' => 503,
                'retry_after' => 15,
            ]
        );
    }


    // ------------------------------------------
    // CALCULATE
    // ------------------------------------------

    try {

        $results = eas_execute_retrograde_calculation(
            $start_year,
            $end_year,
            $timezone
        );


        // --------------------------------------
        // HANDLE CALCULATION ERRORS
        // --------------------------------------

        if ( is_wp_error( $results ) ) {

            // Return stale results if available.
            if ( false !== $stale_results ) {

                error_log(
                    'Retrograde calculation failed. Returning stale cache.'
                );

                return rest_ensure_response(
                    $stale_results
                );
            }

            return $results;
        }


        // --------------------------------------
        // SAVE NORMAL CACHE
        // --------------------------------------

        set_transient(
            $cache_key,
            $results,
            EAS_RETRO_CACHE_TTL
        );


        // --------------------------------------
        // SAVE STALE CACHE
        // --------------------------------------

        set_transient(
            $stale_key,
            $results,
            EAS_RETRO_STALE_TTL
        );


        // --------------------------------------
        // RETURN RESULTS
        // --------------------------------------

        return rest_ensure_response(
            $results
        );


    } catch ( Throwable $e ) {

        error_log(
            'Retrograde API exception: ' .
            $e->getMessage()
        );


        // Try returning stale data.
        if ( false !== $stale_results ) {

            return rest_ensure_response(
                $stale_results
            );
        }


        return new WP_Error(
            'retrograde_internal_error',
            'An internal calculation error occurred.',
            [
                'status' => 500,
            ]
        );


    } finally {

        // Always release the lock.
        eas_retrograde_release_lock(
            $lock_key
        );
    }
}
