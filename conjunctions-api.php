
<?php

/**
 * Conjunctions REST API
 *
 * Endpoint:
 * /wp-json/eas/v1/conjunctions
 */

// --------------------------------------------------
// Configuration
// --------------------------------------------------

define('EAS_CONJ_MIN_YEAR', 1800);
define('EAS_CONJ_MAX_YEAR', 2199);
define('EAS_CONJ_MAX_YEAR_RANGE', 5);

define('EAS_CONJ_CACHE_VERSION', 'v2');

define('EAS_CONJ_CACHE_TTL', 30 * DAY_IN_SECONDS);
define('EAS_CONJ_STALE_CACHE_TTL', YEAR_IN_SECONDS);

define('EAS_CONJ_LOCK_TIMEOUT', 600);


// --------------------------------------------------
// Register REST route
// --------------------------------------------------

add_action('rest_api_init', function () {

    register_rest_route('eas/v1', '/conjunctions', [
        'methods'  => 'GET',
        'callback' => 'eas_get_conjunctions',
        'permission_callback' => '__return_true',

        'args' => [

            'start_year' => [
                'required' => true,
                'sanitize_callback' => 'absint',

                'validate_callback' => function ($param) {
                    return is_numeric($param)
                        && intval($param) >= EAS_CONJ_MIN_YEAR
                        && intval($param) <= EAS_CONJ_MAX_YEAR;
                },
            ],

            'end_year' => [
                'required' => true,
                'sanitize_callback' => 'absint',

                'validate_callback' => function ($param) {
                    return is_numeric($param)
                        && intval($param) >= EAS_CONJ_MIN_YEAR
                        && intval($param) <= EAS_CONJ_MAX_YEAR;
                },
            ],

            'timezone' => [
                'required' => false,
                'default' => 'UTC',
                'sanitize_callback' => 'sanitize_text_field',

                'validate_callback' => function ($param) {
                    try {
                        new DateTimeZone($param);
                        return true;
                    } catch (Exception $e) {
                        return false;
                    }
                },
            ],
        ],
    ]);
});


// --------------------------------------------------
// Main REST callback
// --------------------------------------------------

function eas_get_conjunctions(WP_REST_Request $request) {

    global $wpdb;

    $start_year = intval($request->get_param('start_year'));
    $end_year   = intval($request->get_param('end_year'));
    $timezone   = $request->get_param('timezone') ?: 'UTC';


    // --------------------------------------------------
    // Validate years
    // --------------------------------------------------

    if (
        $start_year < EAS_CONJ_MIN_YEAR ||
        $start_year > EAS_CONJ_MAX_YEAR ||
        $end_year < EAS_CONJ_MIN_YEAR ||
        $end_year > EAS_CONJ_MAX_YEAR
    ) {
        return new WP_Error(
            'invalid_year',
            'Years must be between 1800 and 2199.',
            ['status' => 400]
        );
    }

    if ($start_year > $end_year) {
        return new WP_Error(
            'invalid_year_range',
            'Start year must not exceed end year.',
            ['status' => 400]
        );
    }

    if (($end_year - $start_year) > EAS_CONJ_MAX_YEAR_RANGE) {
        return new WP_Error(
            'year_range_too_large',
            'The maximum allowed year difference is 15 years.',
            ['status' => 400]
        );
    }


    // --------------------------------------------------
    // Validate timezone
    // --------------------------------------------------

    try {
        new DateTimeZone($timezone);
    } catch (Exception $e) {
        return new WP_Error(
            'invalid_timezone',
            'Invalid timezone. Use an IANA timezone such as Europe/Tallinn.',
            ['status' => 400]
        );
    }


    // --------------------------------------------------
    // Cache keys
    // --------------------------------------------------

    $cache_identifier = md5(
        $start_year . '|' .
        $end_year . '|' .
        $timezone
    );

    $cache_key = 'eas_conj_' .
        EAS_CONJ_CACHE_VERSION . '_' .
        $cache_identifier;

    $stale_cache_key = $cache_key . '_stale';


    // --------------------------------------------------
    // Return fresh cache if available
    // --------------------------------------------------

    $cached_results = get_transient($cache_key);

    if ($cached_results !== false) {
        return rest_ensure_response($cached_results);
    }


    // --------------------------------------------------
    // Read stale cache for fallback
    // --------------------------------------------------

    $stale_results = get_transient($stale_cache_key);


    // --------------------------------------------------
    // Lock to prevent duplicate calculations
    // --------------------------------------------------

    $lock_key = 'eas_conj_lock_' . $cache_identifier;

    $lock_value = time();

    $lock_acquired = add_option(
        $lock_key,
        $lock_value,
        '',
        false
    );


    // --------------------------------------------------
    // Handle existing lock
    // --------------------------------------------------

    if (!$lock_acquired) {

        $existing_lock = get_option($lock_key);

        // Recover an expired lock.
        if (
            $existing_lock !== false &&
            (time() - intval($existing_lock)) > EAS_CONJ_LOCK_TIMEOUT
        ) {

            // Delete only the lock value we actually inspected.
            $wpdb->delete(
                $wpdb->options,
                [
                    'option_name'  => $lock_key,
                    'option_value' => (string) $existing_lock,
                ],
                ['%s', '%s']
            );

            wp_cache_delete($lock_key, 'options');

            // Try to acquire the lock again.
            $lock_acquired = add_option(
                $lock_key,
                $lock_value,
                '',
                false
            );
        }
    }


    // --------------------------------------------------
    // If another request is calculating, return stale
    // data if available, otherwise return 503.
    // --------------------------------------------------

    if (!$lock_acquired) {

        // Check fresh cache again in case another request
        // completed while this request was waiting.
        $cached_results = get_transient($cache_key);

        if ($cached_results !== false) {
            return rest_ensure_response($cached_results);
        }

        if ($stale_results !== false) {
            return rest_ensure_response($stale_results);
        }

        return new WP_Error(
            'conjunction_calculation_in_progress',
            'Conjunction calculation is currently in progress. Please try again shortly.',
            [
                'status' => 503,
                'retry_after' => 3,
            ]
        );
    }


    // --------------------------------------------------
    // Calculation
    // --------------------------------------------------

    $stderr_file = null;

    try {

        // Check cache again after acquiring the lock.
        $cached_results = get_transient($cache_key);

        if ($cached_results !== false) {
            return rest_ensure_response($cached_results);
        }


        // --------------------------------------------------
        // Python script and executable
        // --------------------------------------------------

        $script = __DIR__ . '/calculations/conjunction_calculations.py';

        $python = 'C:\Users\panda\AppData\Local\Programs\Python\Python314\python.exe';


        if (!file_exists($script)) {

            throw new RuntimeException(
                'Conjunction calculation script not found: ' . $script
            );
        }

        if (!file_exists($python)) {

            throw new RuntimeException(
                'Python executable not found: ' . $python
            );
        }


        // --------------------------------------------------
        // Build command
        // --------------------------------------------------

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


        // --------------------------------------------------
        // Prepare stderr temporary file
        // --------------------------------------------------

        $stderr_file = tempnam(sys_get_temp_dir(), 'eas-conj-');

        if (!$stderr_file) {
            throw new RuntimeException(
                'Could not create temporary stderr file.'
            );
        }


        // --------------------------------------------------
        // Execute Python
        // --------------------------------------------------

        $descriptorspec = [
            0 => ['pipe', 'r'],
            1 => ['pipe', 'w'],
            2 => ['file', $stderr_file, 'w'],
        ];

        $process = proc_open(
            $command,
            $descriptorspec,
            $pipes,
            __DIR__
        );

        if (!is_resource($process)) {
            throw new RuntimeException(
                'Could not start conjunction calculation process.'
            );
        }

        fclose($pipes[0]);

        $output = stream_get_contents($pipes[1]);

        fclose($pipes[1]);

        $exit_code = proc_close($process);


        // --------------------------------------------------
        // Read stderr
        // --------------------------------------------------

        $stderr = '';

        if (file_exists($stderr_file)) {
            $stderr = file_get_contents($stderr_file);
        }


        // --------------------------------------------------
        // Check Python exit code
        // --------------------------------------------------

        if ($exit_code !== 0) {

            error_log(
                'Conjunction calculation failed: ' . $stderr
            );

            throw new RuntimeException(
                'Python calculation failed. ' . $stderr
            );
        }


        // --------------------------------------------------
        // Decode Python JSON
        // --------------------------------------------------

        $data = json_decode($output, true);

        if (
            json_last_error() !== JSON_ERROR_NONE ||
            !is_array($data)
        ) {

            error_log(
                'Invalid conjunction JSON: ' . $output
            );

            throw new RuntimeException(
                'Invalid response from conjunction calculation.'
            );
        }


        // --------------------------------------------------
        // Adapt Python output to React component
        // --------------------------------------------------

        $results = [];

        foreach ($data as $item) {

            $results[] = [
                'planet1' => $item['body1_name'] ?? '-',
                'planet2' => $item['body2_name'] ?? '-',
                'start_time' => $item['time'] ?? null,
                'separation' => $item['separation'] ?? null,
            ];
        }


        // --------------------------------------------------
        // Save fresh and stale cache
        // --------------------------------------------------

        set_transient(
            $cache_key,
            $results,
            EAS_CONJ_CACHE_TTL
        );

        set_transient(
            $stale_cache_key,
            $results,
            EAS_CONJ_STALE_CACHE_TTL
        );


        return rest_ensure_response($results);

    } catch (Throwable $e) {

        error_log(
            'Conjunction API error: ' . $e->getMessage()
        );


        // --------------------------------------------------
        // Return stale cache if calculation failed
        // --------------------------------------------------

        if ($stale_results !== false) {

            return rest_ensure_response($stale_results);
        }


        return new WP_Error(
            'conjunction_calculation_failed',
            'Conjunction calculation failed.',
            [
                'status' => 500,
                'details' => $e->getMessage(),
            ]
        );

    } finally {


        // --------------------------------------------------
        // Remove temporary stderr file
        // --------------------------------------------------

        if (
            $stderr_file &&
            file_exists($stderr_file)
        ) {
            @unlink($stderr_file);
        }


        // --------------------------------------------------
        // Release lock only if this request owns it
        // --------------------------------------------------

        if ($lock_acquired) {

            $current_lock = get_option($lock_key);

            if ((string) $current_lock === (string) $lock_value) {

                delete_option($lock_key);
            }
        }
    }
}
