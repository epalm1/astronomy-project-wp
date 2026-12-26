
<?php

add_action('rest_api_init', function () {
    register_rest_route('eas/v1', '/ephemeris', [
        'methods'             => WP_REST_Server::READABLE,
        'callback'            => 'eas_get_ephemeris',
        'permission_callback' => '__return_true',
        'args' => [
            'start_year' => [
                'required' => true,
                'sanitize_callback' => 'absint',
            ],
            'end_year' => [
                'required' => true,
                'sanitize_callback' => 'absint',
            ],
            'timezone' => [
                'default' => 'UTC',
                'sanitize_callback' => 'sanitize_text_field',
            ],
            'body' => [
                'default' => 'sun',
                'sanitize_callback' => 'sanitize_key',
            ],
            'step' => [
                'default' => '1d',
                'sanitize_callback' => 'sanitize_text_field',
            ],
            'observer' => [
                'default' => 'geocentric',
                'sanitize_callback' => 'sanitize_key',
            ],
            'location_id' => [
                'required' => false,
                'sanitize_callback' => 'absint',
            ],
        ],
    ]);
});


/**
 * Leia vaatluskoht olemasoleva /locations REST API kaudu.
 *
 * Eeldatav vastus sisaldab välju:
 * id, name, latitude, longitude, altitude.
 */
function eas_get_ephemeris_location($location_id) {

    $location_request = new WP_REST_Request(
        'GET',
        '/eas/v1/locations'
    );

    $location_response = rest_do_request($location_request);

    if (is_wp_error($location_response)) {
        return $location_response;
    }

    if ($location_response->get_status() !== 200) {
        return new WP_Error(
            'locations_api_failed',
            'Could not retrieve observing locations.',
            ['status' => 500]
        );
    }

    $locations = $location_response->get_data();

    // Toetab nii massiivi kui ka {data: [...]} või {locations: [...]} vastust.
    if (isset($locations['data']) && is_array($locations['data'])) {
        $locations = $locations['data'];
    } elseif (isset($locations['locations']) && is_array($locations['locations'])) {
        $locations = $locations['locations'];
    }

    if (!is_array($locations)) {
        return new WP_Error(
            'invalid_locations_response',
            'Locations API returned an invalid response.',
            ['status' => 500]
        );
    }

    foreach ($locations as $location) {

        if (!is_array($location)) {
            continue;
        }

        if (
            !isset($location['id']) ||
            (int) $location['id'] !== (int) $location_id
        ) {
            continue;
        }

        // Toetab levinud väljade nimetusi.
        $latitude = $location['latitude'] ?? $location['lat'] ?? null;
        $longitude = $location['longitude'] ?? $location['lng'] ?? null;
        $altitude = $location['altitude'] ?? $location['elevation'] ?? 0;
        $name = $location['name'] ?? '';

        if (
            !is_numeric($latitude) ||
            !is_numeric($longitude) ||
            !is_numeric($altitude)
        ) {
            return new WP_Error(
                'invalid_location_coordinates',
                'Selected location has invalid coordinates.',
                ['status' => 500]
            );
        }

        $latitude = (float) $latitude;
        $longitude = (float) $longitude;
        $altitude = (float) $altitude;

        if ($latitude < -90 || $latitude > 90) {
            return new WP_Error(
                'invalid_latitude',
                'Location latitude must be between -90 and 90.',
                ['status' => 500]
            );
        }

        if ($longitude < -180 || $longitude > 180) {
            return new WP_Error(
                'invalid_longitude',
                'Location longitude must be between -180 and 180.',
                ['status' => 500]
            );
        }

        return [
            'latitude'  => $latitude,
            'longitude' => $longitude,
            'altitude'  => $altitude,
            'name'      => sanitize_text_field($name),
        ];
    }

    return new WP_Error(
        'location_not_found',
        'Selected observing location was not found.',
        ['status' => 404]
    );
}


function eas_get_ephemeris(WP_REST_Request $request) {

    $min_year = 1800;
    $max_year = 2200;

    $start_year = (int) $request->get_param('start_year');
    $end_year = (int) $request->get_param('end_year');

    if (
        $start_year < $min_year ||
        $end_year > $max_year ||
        $end_year < $start_year
    ) {
        return new WP_Error(
            'invalid_year_range',
            'Invalid year range.',
            ['status' => 400]
        );
    }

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

    $body = $request->get_param('body');

    if (!in_array($body, $allowed_bodies, true)) {
        return new WP_Error(
            'invalid_body',
            'Invalid celestial body.',
            ['status' => 400]
        );
    }

    $step = $request->get_param('step');

    if (!preg_match('/^[1-9][0-9]*(d|h|m)$/', $step)) {
        return new WP_Error(
            'invalid_step',
            'Invalid sampling interval.',
            ['status' => 400]
        );
    }

    $observer = $request->get_param('observer');

    if (!in_array($observer, ['geocentric', 'topocentric'], true)) {
        return new WP_Error(
            'invalid_observer',
            'Invalid observer type.',
            ['status' => 400]
        );
    }

    $timezone = $request->get_param('timezone');

    if (
        $timezone !== 'UTC' &&
        !in_array($timezone, timezone_identifiers_list(), true)
    ) {
        return new WP_Error(
            'invalid_timezone',
            'Invalid timezone.',
            ['status' => 400]
        );
    }

    /*
     * Topotsentrilise vaatleja asukoht.
     * Geotsentrilise arvutuse korral asukohta ei kasutata.
     */
    $location = null;

    if ($observer === 'topocentric') {

        $location_id = absint($request->get_param('location_id'));

        if (!$location_id) {
            return new WP_Error(
                'missing_location',
                'A valid location_id is required for topocentric calculations.',
                ['status' => 400]
            );
        }

        $location = eas_get_ephemeris_location($location_id);

        if (is_wp_error($location)) {
            return $location;
        }
    }

    /*
     * Python executable.
     * Seadista PYTHON_EXECUTABLE veebiserveri keskkonnas.
     */
     $python = 'C:\Users\helenaangela\AppData\Local\Programs\Python\Python314\python.exe';

    $script = plugin_dir_path(__FILE__) .
        'calculations/ephemeris_calculations.py';

    if (!file_exists($script)) {
        return new WP_Error(
            'script_not_found',
            'Ephemeris calculation script could not be found.',
            ['status' => 500]
        );
    }

    // Arvutame täisaastad. Lõppkuupäev ei kuulu vahemikku.
    $start = sprintf('%04d-01-01T00:00:00Z', $start_year);
    $end = sprintf('%04d-01-01T00:00:00Z', $end_year + 1);

    $command = [
        $python,
        $script,
        '--body',
        $body,
        '--start',
        $start,
        '--end',
        $end,
        '--step',
        $step,
    ];

    if ($observer === 'topocentric') {

        $command[] = '--latitude';
        $command[] = (string) $location['latitude'];

        $command[] = '--longitude';
        $command[] = (string) $location['longitude'];

        $command[] = '--altitude';
        $command[] = (string) $location['altitude'];

        if (!empty($location['name'])) {
            $command[] = '--location-name';
            $command[] = $location['name'];
        }
    }

    $descriptors = [
        0 => ['pipe', 'r'],
        1 => ['pipe', 'w'],
        2 => ['pipe', 'w'],
    ];

    $process = proc_open(
        $command,
        $descriptors,
        $pipes
    );

    if (!is_resource($process)) {
        return new WP_Error(
            'python_execution_failed',
            'Could not start the Python process.',
            ['status' => 500]
        );
    }

    fclose($pipes[0]);

    $stdout = stream_get_contents($pipes[1]);
    $stderr = stream_get_contents($pipes[2]);

    fclose($pipes[1]);
    fclose($pipes[2]);

    $exit_code = proc_close($process);

    if ($exit_code !== 0) {

        error_log('Ephemeris Python error: ' . $stderr);

        return new WP_Error(
            'ephemeris_calculation_failed',
            'Ephemeris calculation failed. Check the server error log.',
            ['status' => 500]
        );
    }

    $data = json_decode($stdout, true);

    if (json_last_error() !== JSON_ERROR_NONE) {

        error_log('Invalid ephemeris JSON: ' . $stdout);

        return new WP_Error(
            'invalid_python_response',
            'Python returned invalid JSON.',
            ['status' => 500]
        );
    }

    return rest_ensure_response($data);
}
