
# -*- coding: utf-8 -*-

import argparse
import itertools
import json
import os
from datetime import datetime, timezone
from math import pi
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from spiceypy import furnsh, str2et, spkpos, vsep, et2utc


# --------------------------------------------------
# SPICE kernels
# --------------------------------------------------

KERNEL_DIR = os.environ.get(
    "SPICE_KERNEL_DIR",
    os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        "kernels"
    )
)

furnsh(os.path.join(KERNEL_DIR, "de442.bsp"))
furnsh(os.path.join(KERNEL_DIR, "pck00011.tpc"))
furnsh(os.path.join(KERNEL_DIR, "naif0012.tls.pc"))


# --------------------------------------------------
# Planets
# --------------------------------------------------

PLANETS = {
    "Merkuur": "MERCURY BARYCENTER",
    "Veenus": "VENUS BARYCENTER",
    "Marss": "MARS BARYCENTER",
    "Jupiter": "JUPITER BARYCENTER",
    "Saturn": "SATURN BARYCENTER",
    "Uraan": "URANUS BARYCENTER",
    "Neptuun": "NEPTUNE BARYCENTER",
}


# --------------------------------------------------
# Timezone-aware year boundaries
# --------------------------------------------------

def calculate_year_boundaries(start_year, end_year, timezone_name):
    """
    Calculate calendar-year boundaries in the requested
    timezone and convert them to SPICE ET.

    The start boundary is local midnight on January 1
    of start_year.

    The end boundary is local midnight on January 1
    of end_year + 1.

    Both boundaries are converted to UTC before
    conversion to SPICE ET.
    """

    try:
        local_timezone = ZoneInfo(timezone_name)

    except (ZoneInfoNotFoundError, ValueError):
        raise ValueError(
            f"Invalid timezone: {timezone_name}"
        )

    start_local = datetime(
        start_year,
        1,
        1,
        0,
        0,
        0,
        tzinfo=local_timezone
    )

    end_local = datetime(
        end_year + 1,
        1,
        1,
        0,
        0,
        0,
        tzinfo=local_timezone
    )

    # Convert local boundaries to UTC.
    start_utc = start_local.astimezone(timezone.utc)
    end_utc = end_local.astimezone(timezone.utc)

    # Convert UTC boundaries to SPICE ET.
    start_et = str2et(
        start_utc.strftime("%Y-%m-%d %H:%M:%S UTC")
    )

    end_et = str2et(
        end_utc.strftime("%Y-%m-%d %H:%M:%S UTC")
    )

    return start_et, end_et


# --------------------------------------------------
# Angular separation between two planets
# --------------------------------------------------

def conjunction_angle(et, planet1_target, planet2_target):
    """
    Returns the apparent geocentric angular separation
    between two planets, in radians.

    Both positions are calculated from Earth's perspective.
    """

    planet1_pos, _ = spkpos(
        planet1_target,
        et,
        "J2000",
        "CN+S",
        "EARTH"
    )

    planet2_pos, _ = spkpos(
        planet2_target,
        et,
        "J2000",
        "CN+S",
        "EARTH"
    )

    return vsep(planet1_pos, planet2_pos)


# --------------------------------------------------
# Golden-section search for a minimum
# --------------------------------------------------

def refine_minimum(func, left, right, tolerance=1.0):
    """
    Refines a minimum within [left, right].

    tolerance is in seconds of SPICE ET.
    """

    ratio = (5 ** 0.5 - 1) / 2

    x1 = right - ratio * (right - left)
    x2 = left + ratio * (right - left)

    f1 = func(x1)
    f2 = func(x2)

    while right - left > tolerance:

        if f1 > f2:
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

    return (left + right) / 2


# --------------------------------------------------
# Calculate conjunctions for one planetary pair
# --------------------------------------------------

def calculate_pair_conjunctions(
    planet1_name,
    planet1_target,
    planet2_name,
    planet2_target,
    start_et,
    end_et
):

    # Daily sampling.
    step = 86400.0

    # Extend scan beyond requested period
    # to detect conjunctions near year boundaries.
    scan_start = start_et - 10 * step
    scan_end = end_et + 10 * step

    times = []
    angles = []

    et = scan_start

    while et <= scan_end:

        angle = conjunction_angle(
            et,
            planet1_target,
            planet2_target
        )

        times.append(et)
        angles.append(angle)

        et += step

    events = []

    # Find sample points that are local minima.
    for i in range(1, len(angles) - 1):

        if (
            angles[i] <= angles[i - 1]
            and angles[i] < angles[i + 1]
        ):

            left = times[i - 1]
            right = times[i + 1]

            # Refine the time of minimum separation.
            minimum_et = refine_minimum(
                lambda t: conjunction_angle(
                    t,
                    planet1_target,
                    planet2_target
                ),
                left,
                right
            )

            # Only include events in requested period.
            if start_et <= minimum_et < end_et:

                minimum_angle = conjunction_angle(
                    minimum_et,
                    planet1_target,
                    planet2_target
                )

                # Event timestamps remain in UTC.
                utc = et2utc(
                    minimum_et,
                    "ISOC",
                    3
                )

                events.append({
                    "body1_name": planet1_name,
                    "body2_name": planet2_name,
                    "time": utc + "Z",
                    "separation": round(
                        minimum_angle * 180.0 / pi,
                        3
                    )
                })

    return events


# --------------------------------------------------
# Calculate all planetary conjunctions
# --------------------------------------------------

def calculate_conjunctions(
    start_year,
    end_year,
    timezone_name="UTC"
):

    if not isinstance(start_year, int) or not isinstance(end_year, int):
        raise ValueError("Years must be integers")

    if start_year < 1900 or start_year > 2199:
        raise ValueError("start_year outside supported range")

    if end_year < 1900 or end_year > 2199:
        raise ValueError("end_year outside supported range")

    if end_year < start_year:
        raise ValueError("end_year cannot be before start_year")

    # Calculate timezone-aware year boundaries.
    start_et, end_et = calculate_year_boundaries(
        start_year,
        end_year,
        timezone_name
    )

    results = []

    # Generate every unique planetary pair.
    planet_pairs = itertools.combinations(
        PLANETS.items(),
        2
    )

    for (name1, target1), (name2, target2) in planet_pairs:

        pair_events = calculate_pair_conjunctions(
            name1,
            target1,
            name2,
            target2,
            start_et,
            end_et
        )

        results.extend(pair_events)

    # Chronological ordering.
    results.sort(key=lambda event: event["time"])

    return results


# --------------------------------------------------
# Command line interface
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
        results = calculate_conjunctions(
            args.start_year,
            args.end_year,
            args.timezone
        )

        print(
            json.dumps(
                results,
                ensure_ascii=False,
                indent=2
            )
        )

    except Exception as e:
        parser.exit(
            1,
            f"Conjunction calculation error: {e}\n"
        )
