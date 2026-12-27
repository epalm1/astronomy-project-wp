
<?php
/**
 * Retrograde periods REST API.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

add_action( 'rest_api_init', 'eas_register_retrogrades_api' );

function eas_register_retrogrades_api() {

    register_rest_route( 'eas/v1', '/retrogrades', [
        'methods'             => WP_REST_Server::READABLE,
        'callback'            => 'eas_get_retrogrades',
        'permission_callback' => '__return_true',
        'args'                => [
            'start_year' => [
                'required'          => true,
                'sanitize_callback' => 'absint',
                'validate_callback' => function ( $param ) {
                    return is_numeric( $param )
                        && (int) $param >= 1900
                        && (int) $param <= 2199;
                },
            ],
            'end_year' => [
                'required'          => true,
                'sanitize_callback' => 'absint',
                'validate_callback' => function ( $param ) {
                    return is_numeric( $param )
                        && (int) $param >= 1900
                        && (int) $param <= 2199;
                },
            ],
            'timezone' => [
                'required'          => false,
                'default'           => 'UTC',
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
    ] );
}


function eas_get_retrogrades( WP_REST_Request $request ) {

    $start_year = (int) $request->get_param( 'start_year' );
    $end_year   = (int) $request->get_param( 'end_year' );
    $timezone   = $request->get_param( 'timezone' ) ?: 'UTC';

    // Validate year range.
    if (
        $start_year < 1900 ||
        $start_year > 2199 ||
        $end_year < 1900 ||
        $end_year > 2199 ||
        $start_year > $end_year
    ) {
        return new WP_Error(
            'invalid_year_range',
            'Invalid year range. Years must be between 1900 and 2199.',
            [ 'status' => 400 ]
        );
    }

    // Validate timezone.
    try {
        new DateTimeZone( $timezone );
    } catch ( Exception $e ) {
        return new WP_Error(
            'invalid_timezone',
            'Invalid timezone.',
            [ 'status' => 400 ]
        );
    }

    // Python executable. Adjust this path for your hosting environment.
    $python = 'C:\Users\helenaangela\AppData\Local\Programs\Python\Python314\python.exe';

    $script = __DIR__ . '/calculations/retrograde_calculations.py';

    if ( ! file_exists( $script ) ) {
        return new WP_Error(
            'retrograde_script_missing',
            'Retrograde calculation script not found.',
            [ 'status' => 500 ]
        );
    }

    // Pass years and timezone to Python.
    $command = [
        $python,
        $script,
        (string) $start_year,
        (string) $end_year,
        $timezone,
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
            'Unable to start retrograde calculation.',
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
            'Retrograde calculation failed. Exit code: ' . $exit_code .
            ' | STDERR: ' . $error .
            ' | STDOUT: ' . $output
        );

        return new WP_Error(
            'retrograde_calculation_failed',
            'Retrograde calculation failed.',
            [ 'status' => 500 ]
        );
    }

    $results = json_decode( $output, true );

    if ( JSON_ERROR_NONE !== json_last_error() || ! is_array( $results ) ) {

        error_log( 'Invalid retrograde JSON output: ' . $output );

        return new WP_Error(
            'invalid_python_output',
            'The calculation returned invalid data.',
            [ 'status' => 500 ]
        );
    }

    return rest_ensure_response( $results );
}
