
<?php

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
                        && intval($param) >= 1900
                        && intval($param) <= 2199;
                },
            ],

            'end_year' => [
                'required' => true,
                'sanitize_callback' => 'absint',
                'validate_callback' => function ($param) {
                    return is_numeric($param)
                        && intval($param) >= 1900
                        && intval($param) <= 2199;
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


function eas_get_conjunctions(WP_REST_Request $request) {

    $start_year = intval($request->get_param('start_year'));
    $end_year   = intval($request->get_param('end_year'));
    $timezone   = $request->get_param('timezone') ?: 'UTC';

    // Validate year range.
    if ($start_year > $end_year) {
        return new WP_Error(
            'invalid_year_range',
            'Start year must not exceed end year.',
            ['status' => 400]
        );
    }

    // Validate timezone.
    try {
        new DateTimeZone($timezone);
    } catch (Exception $e) {
        return new WP_Error(
            'invalid_timezone',
            'Invalid timezone. Use an IANA timezone such as Europe/Tallinn.',
            ['status' => 400]
        );
    }

    $script = __DIR__ . '/calculations/conjunction_calculations.py';

    // Use the same Python executable as in the elongations API.
    $python = 'C:\Users\helenaangela\AppData\Local\Programs\Python\Python314\python.exe';

    if (!file_exists($script)) {
        return new WP_Error(
            'conjunction_script_not_found',
            'Conjunction calculation script not found.',
            ['status' => 500]
        );
    }

    // Build command.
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

    $escaped_command = array_map('escapeshellarg', $command);

    $cmd = implode(' ', $escaped_command);

    $descriptorspec = [
        0 => ['pipe', 'r'],
        1 => ['pipe', 'w'],
        2 => ['pipe', 'w'],
    ];

    $process = proc_open(
        $cmd,
        $descriptorspec,
        $pipes,
        __DIR__
    );

    if (!is_resource($process)) {
        return new WP_Error(
            'conjunction_process_failed',
            'Could not start conjunction calculation.',
            ['status' => 500]
        );
    }

    fclose($pipes[0]);

    $output = stream_get_contents($pipes[1]);
    fclose($pipes[1]);

    $stderr = stream_get_contents($pipes[2]);
    fclose($pipes[2]);

    $exit_code = proc_close($process);

    if ($exit_code !== 0) {

        error_log('Conjunction calculation failed: ' . $stderr);

        return new WP_Error(
            'conjunction_calculation_failed',
            'Conjunction calculation failed.',
            [
                'status' => 500,
                'details' => $stderr,
            ]
        );
    }

    $data = json_decode($output, true);

    if (json_last_error() !== JSON_ERROR_NONE || !is_array($data)) {

        error_log('Invalid conjunction JSON: ' . $output);

        return new WP_Error(
            'invalid_conjunction_response',
            'Invalid response from conjunction calculation.',
            ['status' => 500]
        );
    }

    // Adapt Python output field names to the JSX component.
    $results = [];

    foreach ($data as $item) {

        $results[] = [
            'planet1'    => $item['body1_name'] ?? '-',
            'planet2'    => $item['body2_name'] ?? '-',
            'start_time' => $item['time'] ?? null,
            'separation' => $item['separation'] ?? null,
        ];
    }

    return rest_ensure_response($results);
}
