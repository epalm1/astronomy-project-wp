
# -*- coding: utf-8 -*-

import argparse
import itertools
import json
import os
import sys
from datetime import datetime, timezone
from math import degrees
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import spiceypy as spice


# --------------------------------------------------
# Configuration
# --------------------------------------------------

MIN_YEAR = 1800
MAX_YEAR = 2199

# A difference of 15 allows 16 calendar years inclusive.
MAX_YEAR_RANGE = 15

STEP_SECONDS = 86400.0
BOUNDARY_PADDING_DAYS = 10
REFINEMENT_TOLERANCE = 1.0

KERNEL_DIR = os.environ.get(
    "SPICE_KERNEL_DIR",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "kernels")
)

KERNEL_FILES = [
    "de442.bsp",
    "pck00011.tpc",
    "naif0012.tls.pc",
]

_kernels_loaded = False


PLANETS = {
    "Merkuur": "MERCURY BARYCENTER",
    "Veenus": "VENUS BARYCENTER",
    "Marss": "MARS BARYCENTER",
    "Jupiter": "JUPITER BARYCENTER",
    "Saturn": "SATURN BARYCENTER",
    "Uraan": "URANUS BARYCENTER",
    "Neptuun": "NEPTUNE BARYCENTER",
}

PLANET_PAIRS = list(itertools.combinations(PLANETS.items(), 2))


# --------------------------------------------------
# SPICE kernel loading
# --------------------------------------------------

def load_kernels():
    global _kernels_loaded

    if _kernels_loaded:
        return

    loaded = []

    try:
        for filename in KERNEL_FILES:
            path = os.path.join(KERNEL_DIR, filename)

            if not os.path.isfile(path):
                raise FileNotFoundError(
                    f"SPICE kernel not found: {path}"
                )

            spice.furnsh(path)
            loaded.append(path)

        _kernels_loaded = True

    except Exception:
        for path in reversed(loaded):
            try:
                spice.unload(path)
            except Exception:
                pass

        raise


# --------------------------------------------------
# Timezone-aware year boundaries
# --------------------------------------------------

def calculate_year_boundaries(start_year, end_year, timezone_name):
    try:
        local_timezone = ZoneInfo(timezone_name)
    except (ZoneInfoNotFoundError, ValueError):
        raise ValueError(f"Invalid timezone: {timezone_name}")

    start_local = datetime(
        start_year, 1, 1, 0, 0, 0,
        tzinfo=local_timezone
    )

    end_local = datetime(
        end_year + 1, 1, 1, 0, 0, 0,
        tzinfo=local_timezone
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
# Planet positions and angular separation
# --------------------------------------------------

def get_planet_positions(et):
    """
    Calculate each planetary position once for this time.
    Results are reused for all 21 planetary pairs.
    """

    positions = {}

    for name, target in PLANETS.items():
        position, _ = spice.spkpos(
            target,
            et,
            "J2000",
            "CN+S",
            "EARTH"
        )

        positions[name] = position

    return positions


def conjunction_angle(et, target1, target2):
    """
    Apparent geocentric angular separation in radians.
    Used during minimum refinement.
    """

    position1, _ = spice.spkpos(
        target1, et, "J2000", "CN+S", "EARTH"
    )

    position2, _ = spice.spkpos(
        target2, et, "J2000", "CN+S", "EARTH"
    )

    return spice.vsep(position1, position2)


# --------------------------------------------------
# Golden-section search for a minimum
# --------------------------------------------------

def refine_minimum(func, left, right, tolerance=REFINEMENT_TOLERANCE):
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
# Calculate all conjunctions
# --------------------------------------------------

def calculate_conjunctions(start_year, end_year, timezone_name="UTC"):

    if not isinstance(start_year, int) or not isinstance(end_year, int):
        raise ValueError("Years must be integers.")

    if not MIN_YEAR <= start_year <= MAX_YEAR:
        raise ValueError("start_year outside supported range.")

    if not MIN_YEAR <= end_year <= MAX_YEAR:
        raise ValueError("end_year outside supported range.")

    if end_year < start_year:
        raise ValueError("end_year cannot be before start_year.")

    if end_year - start_year > MAX_YEAR_RANGE:
        raise ValueError("Maximum range is 16 calendar years.")

    load_kernels()

    start_et, end_et = calculate_year_boundaries(
        start_year,
        end_year,
        timezone_name
    )

    padding = BOUNDARY_PADDING_DAYS * STEP_SECONDS
    scan_start = start_et - padding
    scan_end = end_et + padding

    # Store daily positions once, rather than recalculating
    # the same positions separately for every planetary pair.
    times = []
    pair_angles = {
        (name1, name2): []
        for (name1, _), (name2, _) in PLANET_PAIRS
    }

    et = scan_start

    while et <= scan_end:
        positions = get_planet_positions(et)

        times.append(et)

        for (name1, _), (name2, _) in PLANET_PAIRS:
            angle = spice.vsep(
                positions[name1],
                positions[name2]
            )

            pair_angles[(name1, name2)].append(angle)

        et += STEP_SECONDS

    results = []

    # Find and refine local minima for every pair.
    for (name1, target1), (name2, target2) in PLANET_PAIRS:

        angles = pair_angles[(name1, name2)]

        for i in range(1, len(angles) - 1):

            if (
                angles[i] <= angles[i - 1]
                and angles[i] < angles[i + 1]
            ):
                left = times[i - 1]
                right = times[i + 1]

                minimum_et = refine_minimum(
                    lambda t: conjunction_angle(
                        t, target1, target2
                    ),
                    left,
                    right
                )

                if start_et <= minimum_et < end_et:
                    minimum_angle = conjunction_angle(
                        minimum_et, target1, target2
                    )

                    utc = spice.et2utc(
                        minimum_et,
                        "ISOC",
                        3
                    )

                    results.append({
                        "body1_name": name1,
                        "body2_name": name2,
                        "time": utc + "Z",
                        "separation": round(
                            degrees(minimum_angle),
                            3
                        )
                    })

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
        results = calculate_conjunctions(
            args.start_year,
            args.end_year,
            args.timezone
        )

        # Keep stdout exclusively for JSON.
        print(json.dumps(results, ensure_ascii=False))

    except Exception as error:
        print(
            f"Conjunction calculation error: {error}",
            file=sys.stderr
        )
        sys.exit(1)
