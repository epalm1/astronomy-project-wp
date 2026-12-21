# retrograde_calculations.py
# -*- coding: utf-8 -*-

"""
Geocentric planetary retrograde calculations using SPICE.

Retrograde begins:
    Ecliptic longitude angular velocity changes positive -> negative.

Retrograde ends:
    Ecliptic longitude angular velocity changes negative -> positive.

Returns retrograde periods in UTC ISO-8601 format.

Required SPICE kernels:
    de442.bsp
    pck00011.tpc
    naif0012.tls.pc
    eclip_date.tf

Optional additional kernels from your existing setup:
    equat_date.tf
    gse.tf
    b1875.tf
"""

import os
from datetime import datetime, timezone

import spiceypy as spice


# ---------------------------------------------------------
# Configuration
# ---------------------------------------------------------

KERNEL_DIR = os.environ.get(
    "SPICE_KERNEL_DIR",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "kernels")
)

KERNEL_FILES = [
    "de442.bsp",
    "pck00011.tpc",
    "naif0012.tls.pc",
    "eclip_date.tf",
    "equat_date.tf",
    "gse.tf",
    "b1875.tf",
]

MIN_YEAR = 1900
MAX_YEAR = 2199

# Sampling interval: 12 hours
SCAN_STEP_SECONDS = 12 * 60 * 60

# Station root accuracy: 1 second
ROOT_TOLERANCE_SECONDS = 1.0

# Padding around requested range to capture periods
INITIAL_PADDING_YEARS = 2
MAX_PADDING_YEARS = 8

# SPICE planetary system barycenters
PLANETS = {
    "Merkuur": "MERCURY BARYCENTER",
    "Veenus": "VENUS BARYCENTER",
    "Marss": "MARS BARYCENTER",
    "Jupiter": "JUPITER BARYCENTER",
    "Saturn": "SATURN BARYCENTER",
    "Uraan": "URANUS BARYCENTER",
    "Neptuun": "NEPTUNE BARYCENTER",
}


# ---------------------------------------------------------
# Kernel loading
# ---------------------------------------------------------

_kernels_loaded = False


def load_kernels():
    """
    Load SPICE kernels once per Python process.

    Kernels should be located in KERNEL_DIR, or SPICE_KERNEL_DIR
    should be set to their directory.
    """

    global _kernels_loaded

    if _kernels_loaded:
        return

    for kernel_name in KERNEL_FILES:
        kernel_path = os.path.join(KERNEL_DIR, kernel_name)

        if not os.path.isfile(kernel_path):
            raise FileNotFoundError(
                f"SPICE kernel not found: {kernel_path}"
            )

        spice.furnsh(kernel_path)

    _kernels_loaded = True


# ---------------------------------------------------------
# Date / time helpers
# ---------------------------------------------------------

def datetime_to_et(dt):
    """Convert aware datetime to SPICE ephemeris time."""

    dt = dt.astimezone(timezone.utc)

    utc_string = dt.strftime(
        "%Y-%m-%dT%H:%M:%S"
    )

    return spice.str2et(utc_string)


def year_start_et(year):
    """Return ET for January 1st, 00:00 UTC."""

    dt = datetime(
        year, 1, 1,
        tzinfo=timezone.utc
    )

    return datetime_to_et(dt)


def et_to_iso_utc(et):
    """Convert SPICE ET into UTC ISO-8601."""

    utc = spice.et2utc(
        et,
        "ISOC",
        3
    )

    # ISOC normally returns:
    # YYYY-MM-DDTHH:MM:SS.sss
    return utc + "Z"


# ---------------------------------------------------------
# Angular velocity
# ---------------------------------------------------------

def longitude_rate(target, et):
    """
    Calculate geocentric ecliptic longitude angular velocity.

    Returns:
        radians per second

    Frame:
        ECLIP_DATE

    Observer:
        EARTH

    Aberration correction:
        CN+S
    """

    state, _ = spice.spkezr(
        target,
        et,
        "ECLIP_DATE",
        "CN+S",
        "EARTH"
    )

    angular_state = spice.xfmsta(
        state,
        "RECTANGULAR",
        "LATITUDINAL",
        " "
    )

    # Latitudinal state structure:
    # [radius, longitude, latitude,
    #  radius_rate, longitude_rate, latitude_rate]
    return angular_state[4]


# ---------------------------------------------------------
# Station root refinement
# ---------------------------------------------------------

def refine_station(
    target,
    et1,
    et2,
    tolerance=ROOT_TOLERANCE_SECONDS
):
    """
    Refine an angular velocity sign change using bisection.

    et1 and et2 must bracket a sign change.
    """

    rate1 = longitude_rate(target, et1)
    rate2 = longitude_rate(target, et2)

    if rate1 * rate2 >= 0:
        raise ValueError(
            "Station refinement requires a sign-change bracket."
        )

    while (et2 - et1) > tolerance:
        midpoint = (et1 + et2) / 2.0
        midpoint_rate = longitude_rate(
            target,
            midpoint
        )

        if rate1 * midpoint_rate > 0:
            et1 = midpoint
            rate1 = midpoint_rate
        else:
            et2 = midpoint
            rate2 = midpoint_rate

    return (et1 + et2) / 2.0


# ---------------------------------------------------------
# Scan for station events
# ---------------------------------------------------------

def scan_stations(
    target,
    scan_start_et,
    scan_end_et,
    step_seconds=SCAN_STEP_SECONDS
):
    """
    Scan a time range and detect angular velocity sign changes.

    Returns chronological station events:
        {
            "et": float,
            "type": "start" | "end"
        }
    """

    stations = []

    t = scan_start_et
    previous_rate = longitude_rate(target, t)

    while t < scan_end_et:

        next_t = min(
            t + step_seconds,
            scan_end_et
        )

        next_rate = longitude_rate(
            target,
            next_t
        )

        # A true sign change
        if previous_rate * next_rate < 0:

            station_et = refine_station(
                target,
                t,
                next_t
            )

            if previous_rate > 0 and next_rate < 0:
                station_type = "start"

            elif previous_rate < 0 and next_rate > 0:
                station_type = "end"

            else:
                station_type = None

            if station_type:
                stations.append({
                    "et": station_et,
                    "type": station_type
                })

        t = next_t
        previous_rate = next_rate

    return stations


# ---------------------------------------------------------
# Pair station events into retrograde periods
# ---------------------------------------------------------

def pair_stations(stations):
    """
    Pair retrograde start and end stations.

    Only complete pairs are returned.
    """

    periods = []
    current_start = None

    for station in stations:

        if station["type"] == "start":

            current_start = station["et"]

        elif station["type"] == "end":

            if current_start is not None:

                periods.append({
                    "start_et": current_start,
                    "end_et": station["et"]
                })

                current_start = None

    return periods


# ---------------------------------------------------------
# Calculate a single planet
# ---------------------------------------------------------

def calculate_planet_retrogrades(
    planet_name,
    target,
    requested_start_et,
    requested_end_et
):
    """
    Calculate retrograde periods for one planet.

    Boundaries are searched independently:
      - Search backward until angular velocity is positive.
      - Search forward until angular velocity is positive.

    This avoids the previous false RuntimeError.
    """

    SEARCH_STEP = 30 * 86400.0  # 30 days
    MAX_SEARCH = MAX_PADDING_YEARS * 365.25 * 86400.0

    # ------------------------------------------
    # Find positive angular velocity before range
    # ------------------------------------------

    scan_start_et = requested_start_et
    start_rate = longitude_rate(target, scan_start_et)

    searched = 0.0

    while start_rate <= 0 and searched < MAX_SEARCH:
        scan_start_et -= SEARCH_STEP
        searched += SEARCH_STEP

        start_rate = longitude_rate(
            target,
            scan_start_et
        )

    if start_rate <= 0:
        raise RuntimeError(
            f"Could not find a positive-motion boundary "
            f"before requested range for {planet_name}."
        )

    # ------------------------------------------
    # Find positive angular velocity after range
    # ------------------------------------------

    scan_end_et = requested_end_et
    end_rate = longitude_rate(target, scan_end_et)

    searched = 0.0

    while end_rate <= 0 and searched < MAX_SEARCH:
        scan_end_et += SEARCH_STEP
        searched += SEARCH_STEP

        end_rate = longitude_rate(
            target,
            scan_end_et
        )

    if end_rate <= 0:
        raise RuntimeError(
            f"Could not find a positive-motion boundary "
            f"after requested range for {planet_name}."
        )

    # ------------------------------------------
    # Scan and detect stations
    # ------------------------------------------

    stations = scan_stations(
        target,
        scan_start_et,
        scan_end_et
    )

    periods = pair_stations(stations)

    output = []

    for period in periods:

        start_et = period["start_et"]
        end_et = period["end_et"]

        # Include periods that overlap the requested interval.
        if (
            end_et <= requested_start_et
            or start_et >= requested_end_et
        ):
            continue

        output.append({
            "body_name": planet_name,
            "start_time": et_to_iso_utc(start_et),
            "end_time": et_to_iso_utc(end_et),
        })

    return output


# ---------------------------------------------------------
# Main API calculation function
# ---------------------------------------------------------

def calculate_retrogrades(
    start_year,
    end_year,
    timezone_name="UTC"
):
    """
    Calculate retrogrades for every supported planet.

    Args:
        start_year: inclusive starting year
        end_year: inclusive ending year
        timezone_name: accepted for API compatibility.
                       Calculation itself is geocentric UTC.

    Returns:
        A list of records suitable for your frontend.

    Example:
        [
            {
                "body_name": "Mercury",
                "start_time": "2026-02-26T00:00:00.000Z",
                "end_time": "2026-03-20T00:00:00.000Z"
            }
        ]
    """

    if not isinstance(start_year, int):
        raise ValueError("start_year must be an integer")

    if not isinstance(end_year, int):
        raise ValueError("end_year must be an integer")

    if start_year < MIN_YEAR or start_year > MAX_YEAR:
        raise ValueError("start_year outside supported range")

    if end_year < MIN_YEAR or end_year > MAX_YEAR:
        raise ValueError("end_year outside supported range")

    if end_year < start_year:
        raise ValueError("end_year cannot be before start_year")

    load_kernels()

    requested_start_et = year_start_et(
        start_year
    )

    # Inclusive end year: use January 1 of following year.
    requested_end_et = year_start_et(
        end_year + 1
    )

    all_records = []

    for planet_name, target in PLANETS.items():

        planet_records = calculate_planet_retrogrades(
            planet_name,
            target,
            requested_start_et,
            requested_end_et
        )

        all_records.extend(planet_records)

    # Chronological ordering
    all_records.sort(
        key=lambda item: item["start_time"]
    )

    return all_records


# ---------------------------------------------------------
# Optional command-line test
# ---------------------------------------------------------

if __name__ == "__main__":

    import json
    import sys

    start_year = int(
        sys.argv[1] if len(sys.argv) > 1 else 2026
    )

    end_year = int(
        sys.argv[2] if len(sys.argv) > 2 else start_year
    )

    result = calculate_retrogrades(
        start_year,
        end_year
    )

    print(
        json.dumps(
            result,
            indent=2,
            ensure_ascii=False
        )
    )