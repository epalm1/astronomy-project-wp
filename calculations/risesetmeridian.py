
# -*- coding: utf-8 -*-

import argparse
import json
import os
import sys

from datetime import date, timedelta
from math import asin, tan
from pathlib import Path

import spiceypy as spice


# --------------------------------------------------
# Configuration
# --------------------------------------------------

DAY = 86400.0
STEP = 300.0
ITERATIONS = 40

KERNEL_DIR = Path(
    os.environ.get(
        "SPICE_KERNEL_DIR",
        Path(__file__).parent / "kernels"
    )
)

KERNEL_FILES = [
    KERNEL_DIR / "de442.bsp",
    KERNEL_DIR / "pck00011.tpc",
    KERNEL_DIR / "naif0012.tls.pc",
]

_kernels_loaded = False
_body_radii = {}


PLANETS = {
    "mercury": "MERCURY BARYCENTER",
    "venus": "VENUS BARYCENTER",
    "mars": "MARS BARYCENTER",
    "jupiter": "JUPITER BARYCENTER",
    "saturn": "SATURN BARYCENTER",
    "uranus": "URANUS BARYCENTER",
    "neptune": "NEPTUNE BARYCENTER",
}

BODIES = {
    "sun": "SUN",
    "moon": "MOON",
    **PLANETS,
}


# --------------------------------------------------
# Load SPICE kernels lazily
# --------------------------------------------------

def load_kernels():

    global _kernels_loaded

    if _kernels_loaded:
        return

    loaded = []

    try:

        for kernel in KERNEL_FILES:

            if not kernel.is_file():
                raise FileNotFoundError(
                    f"SPICE kernel not found: {kernel}"
                )

            spice.furnsh(str(kernel))
            loaded.append(str(kernel))

        _kernels_loaded = True

    except Exception:

        for kernel in reversed(loaded):
            try:
                spice.unload(kernel)
            except Exception:
                pass

        raise


# --------------------------------------------------
# Cached body radii
# --------------------------------------------------

def get_body_radius(body):

    if body not in _body_radii:

        radii = spice.bodvrd(body, "RADII", 3)[1]

        _body_radii[body] = float(radii[0])

    return _body_radii[body]


# --------------------------------------------------
# Atmospheric refraction
# --------------------------------------------------

def refract(h_t, P=101, T=10):

    if h_t < -0.0871:
        return h_t

    denominator = h_t + 0.089

    if abs(denominator) < 1e-12:
        return h_t

    R = (
        0.0003 / tan(
            h_t + 0.00314 / denominator
        )
        + 5.6754e-7
    )

    R *= 283 / (273 + T) * P / 101

    return h_t + R


# --------------------------------------------------
# Observer location
# --------------------------------------------------

def observer_location(latitude, longitude, height=0.035):

    _, radii = spice.bodvrd("EARTH", "RADII", 3)

    r_e, _, r_p = radii

    return spice.georec(
        longitude * spice.rpd(),
        latitude * spice.rpd(),
        height,
        r_e,
        (r_e - r_p) / r_e
    )


# --------------------------------------------------
# Apparent altitude
# --------------------------------------------------

def body_altitude(et, body, location, P=101, T=10):

    (distance, azm, elev, _, _, _), _ = spice.azlcpo(
        "ELLIPSOID",
        body,
        et,
        "CN+S",
        False,
        True,
        location,
        "EARTH",
        "IAU_EARTH"
    )

    if body in ("SUN", "MOON"):

        radius = get_body_radius(body)

        angular_radius = asin(
            min(1.0, radius / distance)
        )

    else:
        angular_radius = 0.0

    geometric_altitude = elev + angular_radius

    return refract(geometric_altitude, P, T)


# --------------------------------------------------
# Apparent azimuth and altitude at meridian
# --------------------------------------------------

def body_position(et, body, location, P=101, T=10):

    (distance, azm, elev, _, _, _), _ = spice.azlcpo(
        "ELLIPSOID",
        body,
        et,
        "CN+S",
        False,
        True,
        location,
        "EARTH",
        "IAU_EARTH"
    )

    azimuth = (azm * spice.dpr()) % 360

    if body in ("SUN", "MOON"):

        radius = get_body_radius(body)

        angular_radius = asin(
            min(1.0, radius / distance)
        )

    else:
        angular_radius = 0.0

    geometric_altitude = elev + angular_radius

    apparent_altitude = refract(
        geometric_altitude,
        P,
        T
    )

    return {
        "azimuth": round(azimuth, 1),
        "altitude": round(
            apparent_altitude * spice.dpr(),
            1
        )
    }


# --------------------------------------------------
# Refine rise/set crossing
# --------------------------------------------------

def find_crossing(function, a, b):

    fa = function(a)

    for _ in range(ITERATIONS):

        mid = (a + b) / 2
        fm = function(mid)

        if abs(b - a) < 0.01:
            return mid

        if fa * fm <= 0:

            b = mid

        else:

            a = mid
            fa = fm

    return (a + b) / 2


# --------------------------------------------------
# Refine maximum
# --------------------------------------------------

def find_maximum(function, a, b):

    ratio = (5 ** 0.5 - 1) / 2

    x1 = b - ratio * (b - a)
    x2 = a + ratio * (b - a)

    f1 = function(x1)
    f2 = function(x2)

    for _ in range(ITERATIONS):

        if b - a < 0.01:
            break

        if f1 < f2:

            a = x1
            x1 = x2
            f1 = f2

            x2 = a + ratio * (b - a)
            f2 = function(x2)

        else:

            b = x2
            x2 = x1
            f2 = f1

            x1 = b - ratio * (b - a)
            f1 = function(x1)

    return (a + b) / 2


# --------------------------------------------------
# Calculate rise, set and meridian using one scan
# --------------------------------------------------

def calculate_daily_events(
    et_start,
    body,
    location,
    P=101,
    T=10
):

    altitude = lambda et: body_altitude(
        et, body, location, P, T
    )

    sample_count = int(DAY / STEP)

    times = [
        et_start + i * STEP
        for i in range(sample_count + 1)
    ]

    # One altitude scan is reused for all three events.
    heights = [
        altitude(t)
        for t in times
    ]

    rises = []
    sets = []

    # Find all rise and set crossings.
    for i in range(len(times) - 1):

        h1 = heights[i]
        h2 = heights[i + 1]

        if h1 <= 0 and h2 > 0:

            rises.append(
                find_crossing(
                    altitude,
                    times[i],
                    times[i + 1]
                )
            )

        elif h1 >= 0 and h2 < 0:

            sets.append(
                find_crossing(
                    altitude,
                    times[i],
                    times[i + 1]
                )
            )

    # Find the highest sampled altitude.
    max_index = max(
        range(len(heights)),
        key=lambda i: heights[i]
    )

    # Refine the maximum within the neighbouring interval.
    a = times[max(0, max_index - 1)]
    b = times[min(len(times) - 1, max_index + 1)]

    if a == b:

        meridian = times[max_index]

    else:

        meridian = find_maximum(
            altitude,
            a,
            b
        )

    return rises, sets, meridian


# --------------------------------------------------
# UTC formatting
# --------------------------------------------------

def format_time(et):

    if et is None:
        return None

    return spice.et2utc(et, "ISOC", 3) + "Z"


# --------------------------------------------------
# Calculate date range
# --------------------------------------------------

def calculate_events(
    latitude,
    longitude,
    body,
    start_date,
    end_date,
    height=0.035,
    P=101,
    T=10
):

    load_kernels()

    body_key = body.lower()

    if body_key not in BODIES:

        raise ValueError(
            "Unknown celestial body: " + body
        )

    body_name = BODIES[body_key]

    start = date.fromisoformat(start_date)
    end = date.fromisoformat(end_date)

    if end < start:

        raise ValueError(
            "End date must not precede start date."
        )

    if not -90 <= latitude <= 90:
        raise ValueError("Invalid latitude.")

    if not -180 <= longitude <= 180:
        raise ValueError("Invalid longitude.")

    if height < -1:
        raise ValueError("Invalid observer height.")

    if P < 0 or T <= -273:
        raise ValueError("Invalid pressure or temperature.")

    location = observer_location(
        latitude,
        longitude,
        height
    )

    results = []

    current_date = start

    while current_date <= end:

        utc_midnight = (
            current_date.isoformat() + " 00:00:00 UTC"
        )

        et_start = spice.str2et(utc_midnight)

        rises, sets, meridian = calculate_daily_events(
            et_start,
            body_name,
            location,
            P,
            T
        )

        meridian_position = body_position(
            meridian,
            body_name,
            location,
            P,
            T
        )

        results.append({

            "date": current_date.isoformat(),

            "rise": [
                format_time(t)
                for t in rises
            ],

            "meridian": format_time(meridian),

            "meridian_azimuth":
                meridian_position["azimuth"],

            "meridian_altitude":
                meridian_position["altitude"],

            "set": [
                format_time(t)
                for t in sets
            ],
        })

        current_date += timedelta(days=1)

    return results


# --------------------------------------------------
# CLI
# --------------------------------------------------

def main():

    parser = argparse.ArgumentParser()

    parser.add_argument("--latitude", type=float, required=True)
    parser.add_argument("--longitude", type=float, required=True)
    parser.add_argument("--height", type=float, default=0.035)

    parser.add_argument("--body", type=str, required=True)

    parser.add_argument("--start_date", type=str, required=True)
    parser.add_argument("--end_date", type=str, required=True)

    parser.add_argument("--pressure", type=float, default=101)
    parser.add_argument("--temperature", type=float, default=10)

    args = parser.parse_args()

    try:

        results = calculate_events(
            latitude=args.latitude,
            longitude=args.longitude,
            body=args.body,
            start_date=args.start_date,
            end_date=args.end_date,
            height=args.height,
            P=args.pressure,
            T=args.temperature
        )

        print(
            json.dumps(
                results,
                ensure_ascii=False
            )
        )

    except Exception as exc:

        print(
            f"Rise/set/meridian error: {exc}",
            file=sys.stderr
        )

        sys.exit(1)


if __name__ == "__main__":
    main()
