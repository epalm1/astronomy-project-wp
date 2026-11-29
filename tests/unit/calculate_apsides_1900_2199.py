"""
Calculate periapsis and apoapsis events for the Solar System bodies in the
user's astro_celestial_bodies table (excluding the Sun), 1900-2199.

Creates MySQL INSERT statements for astro_apsides; does not connect to MySQL.

Requirements:
    python -m pip install spiceypy scipy

Kernels expected in KERNEL_DIR:
    de440.bsp
    pck00011.tpc
    naif0012.tls

Distances are geometric (SPICE aberration correction "NONE") from the orbiting
body's center to the primary body's center/barycenter, in km. The `distance`
SQL value is rounded to the nearest km (table column is INT).
"""

from pathlib import Path
from datetime import datetime, timezone
import math

import spiceypy as spice
from scipy.optimize import minimize_scalar


# --------------------------- USER CONFIGURATION ---------------------------

KERNEL_DIR = Path(".")  # folder containing SPICE kernels
KERNELS = [
    "de440.bsp",
    "pck00011.tpc",
    "naif0012.tls",
]

OUTPUT_FILE = Path("astro_apsides_1900_2199.sql")

START_UTC = "1900-01-01 00:00:00"
END_UTC = "2200-01-01 00:00:00"  # exclusive

# Database body ID, SPICE target name, primary SPICE name, sampling step (days).
# Planetary-system barycenters are used for outer planets with DE440.
BODY_CONFIG = [
    (2,  "MERCURY",            "SUN",   1.0),
    (3,  "VENUS",               "SUN",   2.0),
    (4,  "EARTH",               "SUN",   3.0),
    (5,  "MOON",                 "EARTH", 1.0),
    (6,  "MARS BARYCENTER",     "SUN",   5.0),
    (7,  "JUPITER BARYCENTER",  "SUN",  15.0),
    (8,  "SATURN BARYCENTER",   "SUN",  30.0),
    (9,  "URANUS BARYCENTER",   "SUN",  45.0),
    (10, "NEPTUNE BARYCENTER",  "SUN",  60.0),
]

ROOT_TOLERANCE_SECONDS = 0.05

# -----------------------------------------------------------------------


def utc_to_et(utc_string: str) -> float:
    """Parse UTC using SPICE and convert to ephemeris time (ET)."""
    return spice.str2et(utc_string)


def et_to_utc_datetime(et: float) -> datetime:
    """Convert ET to UTC datetime (timezone-aware)."""
    utc_text = spice.et2utc(et, "ISOC", 3)
    return datetime.fromisoformat(utc_text).replace(tzinfo=timezone.utc)


def distance_km(target: str, primary: str, et: float) -> float:
    """Geometric center-to-center distance, in km."""
    position, _ = spice.spkpos(target, et, "J2000", "NONE", primary)
    return math.sqrt(position[0] ** 2 + position[1] ** 2 + position[2] ** 2)


def find_apsides(body_id: int, target: str, primary: str,
                 step_days: float, start_et: float, end_et: float):
    """
    Scan distances, find sampled local minima/maxima, then refine each
    candidate with bounded scalar minimization.

    Return tuples (type, distance_km, ET), where type 0=periapsis,
    type 1=apoapsis. Events outside the requested UTC window are discarded.
    """
    step = step_days * 86400.0
    scan_start = start_et - step
    scan_end = end_et + step

    times = []
    distances = []
    t = scan_start
    while t < scan_end:
        times.append(t)
        distances.append(distance_km(target, primary, t))
        t += step
    if not times or times[-1] < scan_end:
        times.append(scan_end)
        distances.append(distance_km(target, primary, scan_end))

    candidates = []
    for i in range(1, len(times) - 1):
        if distances[i] < distances[i - 1] and distances[i] < distances[i + 1]:
            result = minimize_scalar(
                lambda et: distance_km(target, primary, et),
                bounds=(times[i - 1], times[i + 1]),
                method="bounded",
                options={"xatol": ROOT_TOLERANCE_SECONDS},
            )
            candidates.append((0, result.fun, result.x))

        if distances[i] > distances[i - 1] and distances[i] > distances[i + 1]:
            result = minimize_scalar(
                lambda et: -distance_km(target, primary, et),
                bounds=(times[i - 1], times[i + 1]),
                method="bounded",
                options={"xatol": ROOT_TOLERANCE_SECONDS},
            )
            candidates.append((1, -result.fun, result.x))

    candidates.sort(key=lambda event: event[2])
    filtered = []
    for event_type, dist, et in candidates:
        if start_et <= et < end_et:
            if not filtered or abs(et - filtered[-1][2]) > 1.0:
                filtered.append((event_type, dist, et))
    return filtered


def main():
    for kernel_name in KERNELS:
        kernel_path = KERNEL_DIR / kernel_name
        if not kernel_path.is_file():
            raise FileNotFoundError(f"Kernel file not found: {kernel_path}")
        spice.furnsh(str(kernel_path))

    try:
        start_et = utc_to_et(START_UTC)
        end_et = utc_to_et(END_UTC)

        rows = []
        for body_id, target, primary, step_days in BODY_CONFIG:
            print(f"Calculating apsides: body ID {body_id} ({target}) around {primary}...")
            events = find_apsides(body_id, target, primary, step_days, start_et, end_et)
            print(f"  Found {len(events)} events.")
            for event_type, dist_km, et in events:
                utc_dt = et_to_utc_datetime(et)
                rows.append((
                    body_id, event_type, int(round(dist_km)),
                    utc_dt.strftime("%Y-%m-%d %H:%M:%S"),
                ))

        rows.sort(key=lambda row: (row[0], row[3], row[1]))

        with OUTPUT_FILE.open("w", encoding="utf-8") as sql_file:
            sql_file.write("-- Apsis events, 1900-2199 UTC\n")
            sql_file.write("-- type=0 periapsis (minimum distance); type=1 apoapsis (maximum distance)\n")
            sql_file.write("-- distance is center-to-center distance in km, rounded to nearest km\n")
            sql_file.write("-- Geometric positions (NONE), DE440; outer planet system barycenters used\n\n")
            if rows:
                sql_file.write(
                    "INSERT INTO `astro_apsides` (`body`, `type`, `distance`, `time`) VALUES\n"
                )
                sql_file.write(",\n".join(
                    f"({body_id}, {event_type}, {distance}, '{time_utc}')"
                    for body_id, event_type, distance, time_utc in rows
                ))
                sql_file.write(";\n")
            else:
                sql_file.write("-- No apsis rows found.\n")

        print(f"\nTotal events: {len(rows)}")
        print(f"SQL output file: {OUTPUT_FILE.resolve()}")
    finally:
        spice.kclear()


if __name__ == "__main__":
    main()
