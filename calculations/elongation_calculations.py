
# -*- coding: utf-8 -*-

"""
Geocentric planetary elongation maxima using SPICE.

Planets:
    Mercury
    Venus

Method:
    1. Scan elongation once per day.
    2. Detect local maxima.
    3. Refine each maximum using golden-section search.
    4. Return maxima inside the requested timezone-aware year range.

Required kernels:
    de442.bsp
    pck00011.tpc
    naif0012.tls.pc
"""

import argparse
import json
import math
import os
import sys

from datetime import datetime, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import spiceypy as spice


# --------------------------------------------------
# Configuration
# --------------------------------------------------

MIN_YEAR = 1800
MAX_YEAR = 2199
MAX_YEAR_RANGE = 16

SCAN_STEP_SECONDS = 86400.0
SCAN_PADDING_DAYS = 10
REFINE_TOLERANCE_SECONDS = 1.0

KERNEL_DIR = os.environ.get(
    "SPICE_KERNEL_DIR",
    os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        "kernels"
    )
)

KERNEL_FILES = [
    "de442.bsp",
    "pck00011.tpc",
    "naif0012.tls.pc",
]

PLANETS = {
    "Merkuur": "MERCURY",
    "Veenus": "VENUS",
}

_kernels_loaded = False


# --------------------------------------------------
# SPICE kernel loading
# --------------------------------------------------

def load_kernels():
    """Load SPICE kernels once per Python process."""

    global _kernels_loaded

    if _kernels_loaded:
        return

    loaded = []

    try:
        for kernel_name in KERNEL_FILES:

            kernel_path = os.path.join(
                KERNEL_DIR,
                kernel_name
            )

            if not os.path.isfile(kernel_path):
                raise FileNotFoundError(
                    f"SPICE kernel not found: {kernel_path}"
                )

            spice.furnsh(kernel_path)
            loaded.append(kernel_path)

        _kernels_loaded = True

    except Exception:
        # Avoid leaving a partially loaded kernel set.
        for kernel_path in reversed(loaded):
            try:
                spice.unload(kernel_path)
            except Exception:
                pass

        raise


# --------------------------------------------------
# Angular separation
# --------------------------------------------------

def elongation_angle(et, planet_target):
    """
    Return the angular separation between the Sun
    and the planet as seen from Earth, in radians.
    """

    sun_pos, _ = spice.spkpos(
        "SUN",
        et,
        "J2000",
        "CN+S",
        "EARTH"
    )

    planet_pos, _ = spice.spkpos(
        planet_target,
        et,
        "J2000",
        "CN+S",
        "EARTH"
    )

    return spice.vsep(sun_pos, planet_pos)


# --------------------------------------------------
# Golden-section maximum refinement
# --------------------------------------------------

def refine_maximum(
    func,
    left,
    right,
    tolerance=REFINE_TOLERANCE_SECONDS
):
    """
    Find a local maximum inside a bracket.

    The interval must contain a single local maximum.
    """

    ratio = (math.sqrt(5.0) - 1.0) / 2.0

    x1 = right - ratio * (right - left)
    x2 = left + ratio * (right - left)

    f1 = func(x1)
    f2 = func(x2)

    while (right - left) > tolerance:

        if f1 < f2:

            left = x1

            x1 = x2
            f1 = f2

            x2 = left + ratio * (right - left)
            f2 = func(x2)

        else:

            right = x2

            x2 = x1
            f2 = f1

            x1 = right - ratio * (right - left)
            f1 = func(x1)

    return (left + right) / 2.0


# --------------------------------------------------
# Calculate elongation maxima for one planet
# --------------------------------------------------

def calculate_planet_elongations(
    planet_name,
    planet_target,
    start_et,
    end_et
):
    """
    Scan for local elongation maxima.

    The scan is extended by a small number of days
    to ensure maxima close to the requested boundaries
    can be detected.

    Only maxima inside [start_et, end_et) are returned.
    """

    padding = SCAN_PADDING_DAYS * SCAN_STEP_SECONDS

    scan_start = start_et - padding
    scan_end = end_et + padding

    events = []

    left_time = scan_start
    middle_time = min(
        left_time + SCAN_STEP_SECONDS,
        scan_end
    )

    left_angle = elongation_angle(
        left_time,
        planet_target
    )

    middle_angle = elongation_angle(
        middle_time,
        planet_target
    )

    while middle_time < scan_end:

        right_time = min(
            middle_time + SCAN_STEP_SECONDS,
            scan_end
        )

        right_angle = elongation_angle(
            right_time,
            planet_target
        )

        # A candidate local maximum is bracketed
        # by the previous, current and next samples.
        if (
            middle_angle > left_angle
            and middle_angle >= right_angle
        ):

            maximum_et = refine_maximum(
                lambda t: elongation_angle(
                    t,
                    planet_target
                ),
                left_time,
                right_time
            )

            if start_et <= maximum_et < end_et:

                maximum_angle = elongation_angle(
                    maximum_et,
                    planet_target
                )

                utc = spice.et2utc(
                    maximum_et,
                    "ISOC",
                    3
                )

                events.append({
                    "body_name": planet_name,
                    "time": utc + "Z",
                    "elongation": round(
                        math.degrees(maximum_angle),
                        1
                    )
                })

        left_time = middle_time
        left_angle = middle_angle

        middle_time = right_time
        middle_angle = right_angle

    return events


# --------------------------------------------------
# Timezone-aware year boundaries
# --------------------------------------------------

def calculate_year_boundaries(
    start_year,
    end_year,
    timezone_name
):
    """
    Convert local January 1 boundaries into SPICE ET.

    The end boundary is exclusive and is January 1
    of the year after end_year.
    """

    tz = ZoneInfo(timezone_name)

    start_local = datetime(
        start_year,
        1,
        1,
        0,
        0,
        0,
        tzinfo=tz
    )

    end_local = datetime(
        end_year + 1,
        1,
        1,
        0,
        0,
        0,
        tzinfo=tz
    )

    start_utc = start_local.astimezone(timezone.utc)
    end_utc = end_local.astimezone(timezone.utc)

    start_et = spice.str2et(
        start_utc.strftime("%Y-%m-%d %H:%M:%S UTC")
    )

    end_et = spice.str2et(
        end_utc.strftime("%Y-%m-%d %H:%M:%S UTC")
    )

    return start_et, end_et


# --------------------------------------------------
# Main calculation
# --------------------------------------------------

def calculate_elongations(
    start_year,
    end_year,
    timezone_name="UTC"
):
    """Calculate elongation maxima for all supported planets."""

    if start_year < MIN_YEAR or start_year > MAX_YEAR:
        raise ValueError(
            f"start_year must be between {MIN_YEAR} and {MAX_YEAR}."
        )

    if end_year < MIN_YEAR or end_year > MAX_YEAR:
        raise ValueError(
            f"end_year must be between {MIN_YEAR} and {MAX_YEAR}."
        )

    if start_year > end_year:
        raise ValueError(
            "start_year must not exceed end_year."
        )

    if end_year - start_year + 1 > MAX_YEAR_RANGE:
        raise ValueError(
            f"Maximum allowed period is {MAX_YEAR_RANGE} calendar years."
        )

    try:
        ZoneInfo(timezone_name)
    except (ValueError, KeyError, ZoneInfoNotFoundError):
        raise ValueError(
            f"Invalid or unavailable timezone: {timezone_name}"
        )

    load_kernels()

    start_et, end_et = calculate_year_boundaries(
        start_year,
        end_year,
        timezone_name
    )

    results = []

    for planet_name, target in PLANETS.items():

        planet_events = calculate_planet_elongations(
            planet_name,
            target,
            start_et,
            end_et
        )

        results.extend(planet_events)

    results.sort(
        key=lambda event: event["time"]
    )

    return results


# --------------------------------------------------
# Command-line interface
# --------------------------------------------------

if __name__ == "__main__":

    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--start-year",
        type=int,
        required=True
    )

    parser.add_argument(
        "--end-year",
        type=int,
        required=True
    )

    parser.add_argument(
        "--timezone",
        type=str,
        default="UTC"
    )

    args = parser.parse_args()

    try:

        results = calculate_elongations(
            args.start_year,
            args.end_year,
            args.timezone
        )

        # Standard output must contain JSON only.
        print(
            json.dumps(
                results,
                ensure_ascii=False
            )
        )

    except Exception as error:

        print(
            str(error),
            file=sys.stderr
        )

        sys.exit(1)
