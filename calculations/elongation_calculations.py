
# -*- coding: utf-8 -*-

import argparse
import json
import os

from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from spiceypy import furnsh, str2et, spkpos, vsep, et2utc


# --------------------------------------------------
# SPICE kernels
# --------------------------------------------------

KERNEL_DIR = os.environ.get(
    "SPICE_KERNEL_DIR",
    os.path.join(os.path.dirname(__file__), "kernels")
)

furnsh(os.path.join(KERNEL_DIR, "de442.bsp"))
furnsh(os.path.join(KERNEL_DIR, "pck00011.tpc"))
furnsh(os.path.join(KERNEL_DIR, "naif0012.tls.pc"))


# --------------------------------------------------
# Planets
# --------------------------------------------------

PLANETS = {
    "Merkuur": "MERCURY",
    "Veenus": "VENUS",
}


# --------------------------------------------------
# Angular separation between Sun and planet
# --------------------------------------------------

def elongation_angle(et, planet_target):

    sun_pos, _ = spkpos(
        "SUN",
        et,
        "J2000",
        "CN+S",
        "EARTH"
    )

    planet_pos, _ = spkpos(
        planet_target,
        et,
        "J2000",
        "CN+S",
        "EARTH"
    )

    return vsep(sun_pos, planet_pos)


# --------------------------------------------------
# Golden-section search for a maximum
# --------------------------------------------------

def refine_maximum(func, left, right, tolerance=1.0):

    ratio = (5 ** 0.5 - 1) / 2

    x1 = right - ratio * (right - left)
    x2 = left + ratio * (right - left)

    f1 = func(x1)
    f2 = func(x2)

    while right - left > tolerance:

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

    return (left + right) / 2


# --------------------------------------------------
# Calculate elongation maxima for one planet
# --------------------------------------------------

def calculate_planet_elongations(
    planet_name,
    planet_target,
    start_et,
    end_et
):

    step = 86400.0

    # Extend scan beyond requested period.
    scan_start = start_et - 10 * step
    scan_end = end_et + 10 * step

    times = []
    angles = []

    et = scan_start

    while et <= scan_end:

        angle = elongation_angle(et, planet_target)

        times.append(et)
        angles.append(angle)

        et += step

    events = []

    for i in range(1, len(angles) - 1):

        if (
            angles[i] > angles[i - 1]
            and angles[i] >= angles[i + 1]
        ):

            left = times[i - 1]
            right = times[i + 1]

            maximum_et = refine_maximum(
                lambda t: elongation_angle(t, planet_target),
                left,
                right
            )

            # Only include events within requested
            # timezone-adjusted calendar-year boundaries.
            if start_et <= maximum_et < end_et:

                maximum_angle = elongation_angle(
                    maximum_et,
                    planet_target
                )

                utc = et2utc(
                    maximum_et,
                    "ISOC",
                    3
                )

                events.append({
                    "body_name": planet_name,
                    "time": utc + "Z",
                    "elongation": round(
                        maximum_angle * 180.0 / 3.141592653589793,
                        1
                    )
                })

    return events


# --------------------------------------------------
# Calculate timezone-aware year boundaries
# --------------------------------------------------

def calculate_year_boundaries(start_year, end_year, timezone_name):

    tz = ZoneInfo(timezone_name)

    # Local calendar-year boundaries.
    start_local = datetime(
        start_year, 1, 1, 0, 0, 0,
        tzinfo=tz
    )

    end_local = datetime(
        end_year + 1, 1, 1, 0, 0, 0,
        tzinfo=tz
    )

    # Convert boundaries to UTC.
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
# Calculate all planets
# --------------------------------------------------

def calculate_elongations(start_year, end_year, timezone_name):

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

    results.sort(key=lambda event: event["time"])

    return results


# --------------------------------------------------
# Command line interface
# --------------------------------------------------

if __name__ == "__main__":

    parser = argparse.ArgumentParser()

    parser.add_argument("--start-year", type=int, required=True)
    parser.add_argument("--end-year", type=int, required=True)
    parser.add_argument("--timezone", type=str, default="UTC")

    args = parser.parse_args()

    try:

        results = calculate_elongations(
            args.start_year,
            args.end_year,
            args.timezone
        )

        print(json.dumps(results, ensure_ascii=False))

    except Exception as e:

        import sys

        print(str(e), file=sys.stderr)
        sys.exit(1)
