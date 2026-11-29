
# -*- coding: utf-8 -*-

import argparse
import json
import os
from datetime import datetime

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
    "Marss": "MARS BARYCENTER",
    "Jupiter": "JUPITER BARYCENTER",
    "Saturn": "SATURN BARYCENTER",
    "Uraan": "URANUS BARYCENTER",
    "Neptuun": "NEPTUNE BARYCENTER",
}


# --------------------------------------------------
# Angular separation between Sun and planet
# --------------------------------------------------

def elongation_angle(et, planet_target):
    """
    Returns the apparent geocentric angular separation
    between the Sun and a planet, in radians.
    """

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
    """
    Refines a maximum within [left, right].

    tolerance is in seconds of SPICE ET.
    """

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

    # Daily sampling
    step = 86400.0

    # Extend scan slightly beyond the requested period,
    # so maxima near year boundaries can be detected.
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

    # Find sample points that are local maxima
    for i in range(1, len(angles) - 1):

        if (
            angles[i] > angles[i - 1]
            and angles[i] >= angles[i + 1]
        ):

            left = times[i - 1]
            right = times[i + 1]

            # Refine the time of maximum elongation
            maximum_et = refine_maximum(
                lambda t: elongation_angle(t, planet_target),
                left,
                right
            )

            # Only include events in the requested period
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
                    "elongation": maximum_angle * 180.0 / 3.141592653589793
                })

    return events


# --------------------------------------------------
# Calculate all planets
# --------------------------------------------------

def calculate_elongations(start_year, end_year):

    start_et = str2et(
        f"{start_year}-01-01 00:00:00 UTC"
    )

    end_et = str2et(
        f"{end_year + 1}-01-01 00:00:00 UTC"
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

    args = parser.parse_args()

    results = calculate_elongations(
        args.start_year,
        args.end_year
    )

    print(json.dumps(results, ensure_ascii=False))
