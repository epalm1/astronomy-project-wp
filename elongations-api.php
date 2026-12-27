
<?php

add_action('rest_api_init', function () {
    register_rest_route('eas/v1', '/elongations', [
        'methods'  => 'GET',
        'callback' => 'eas_get_elongations',
        'permission_callback' => '__return_true',
        'args' => [
            'start_year' => [
                'required' => true,
                'validate_callback' => function ($param) {
                    return is_numeric($param)
                        && intval($param) >= 1900
                        && intval($param) <= 2199;
                },
            ],
            'end_year' => [
                'required' => true,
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


function eas_get_elongations(WP_REST_Request $request) {

    $start_year = intval($request->get_param('start_year'));
    $end_year   = intval($request->get_param('end_year'));
    $timezone   = sanitize_text_field($request->get_param('timezone'));

    if ($start_year > $end_year) {
        return new WP_Error(
            'invalid_year_range',
            'Start year must not exceed end year.',
            ['status' => 400]
        );
    }

    $script = __DIR__ . '/calculations/elongation_calculations.py';

    // Set this to the Python executable that works
    // in your existing retrogrades API.
    $python = 'C:\Users\helenaangela\AppData\Local\Programs\Python\Python314\python.exe';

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
            'elongation_process_failed',
            'Could not start elongation calculation.',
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

        error_log('Elongation calculation failed: ' . $stderr);

        return new WP_Error(
            'elongation_calculation_failed',
            'Elongation calculation failed.',
            ['status' => 500]
        );
    }

    $data = json_decode($output, true);

    if (!is_array($data)) {
        error_log('Invalid elongation JSON: ' . $output);

        return new WP_Error(
            'invalid_elongation_response',
            'Invalid response from elongation calculation.',
            ['status' => 500]
        );
    }

    return rest_ensure_response($data);
}
