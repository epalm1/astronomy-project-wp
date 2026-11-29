#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Calculate global solar/lunar eclipses and Tartu observability for 1900-2199
using SPICE, then write MySQL INSERT statements to an SQL output file.

Dependencies:
    pip install spiceypy scipy

Required SPICE kernels (paths configurable below):
    - long-span planetary ephemeris covering 1900-2200, e.g. DE441
    - planetary constants kernel (PCK)
    - leap-seconds kernel (LSK)

Run:
    python calculate_eclipses_1900_2199.py

Review the generated SQL file before importing it into MySQL.
Times are written as UTC-naive MySQL DATETIME values (UTC convention).
"""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from math import asin, acos, pi, sqrt, sin, cos, tan

from scipy.optimize import minimize_scalar
from spiceypy import (
    furnsh, str2et, et2utc, spkpos, bodvrd, georec, dpr, rpd,
    azlcpo, vsep, vcrss, vdist, vnorm, latrec, kclear
)

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

START_YEAR = 1900
END_YEAR = 2199                     # inclusive
UTC_SCAN_START = f"{START_YEAR}-01-01 00:00:00 UTC"
UTC_SCAN_END = f"{END_YEAR + 1}-01-01 00:00:00 UTC"

# Change these paths to match where you keep the kernels.
# DE441 is a long-span ephemeris. Ensure your chosen kernel covers the full
# requested interval (including the small search margins).
KERNELS = [
    "de440.bsp",
    "pck00011.tpc",
    "naif0012.tls.pc",
]

OUTPUT_SQL = "astro_eclipses_1900_2199.sql"

# Tartu observer coordinates used in the original code:
TARTU_LON_DEG = 26.73
TARTU_LAT_DEG = 58.38
TARTU_ALT_KM = 0.035

# Candidate phase-angle search and event detection:
PHASE_SCAN_STEP_DAYS = 1.0
PHASE_CANDIDATE_THRESHOLD_DEG = 2.0
EVENT_WINDOW_DAYS = 1.0
EVENT_SCAN_STEP_SECONDS = 300.0      # 5 minutes
BOUNDARY_TOL_SECONDS = 1.0
VISIBILITY_STEP_SECONDS = 300.0      # 5 minutes

# ---------------------------------------------------------------------------
# SPICE setup / conversion
# ---------------------------------------------------------------------------

def load_kernels():
    """Load configured SPICE kernels. Raises if a kernel is missing/invalid."""
    for kernel in KERNELS:
        furnsh(kernel)


def utc_string_to_et(utc_string: str) -> float:
    return str2et(utc_string)


def datetime_utc_to_et(dt: datetime) -> float:
    if dt.tzinfo is None:
        raise ValueError("datetime must be timezone-aware")
    dt = dt.astimezone(timezone.utc)
    return str2et(dt.strftime("%Y-%m-%d %H:%M:%S UTC"))


def et_to_utc_datetime(et: float) -> datetime:
    # ISOC with 0 decimal places yields YYYY-MM-DDTHH:MM:SS
    text = et2utc(et, "ISOC", 0)
    return datetime.fromisoformat(text).replace(tzinfo=timezone.utc)


def mysql_datetime_literal(et: float) -> str:
    """Format ET as quoted UTC datetime for MySQL DATETIME (UTC convention)."""
    dt = et_to_utc_datetime(et)
    return dt.strftime("'%Y-%m-%d %H:%M:%S'")


def make_tartu_xyz():
    _, (r_e, _, r_p) = bodvrd("EARTH", "RADII", 3)
    return georec(
        TARTU_LON_DEG * rpd(),
        TARTU_LAT_DEG * rpd(),
        TARTU_ALT_KM,
        r_e,
        (r_e - r_p) / r_e,
    )


# ---------------------------------------------------------------------------
# Reused calculation functions from the user's original file
# ---------------------------------------------------------------------------

def refract_h(h_t, P=101, T=10):
    """Apparent altitude (radians), approximate atmospheric refraction."""
    if h_t < -0.0871:  # below approximately -5 degrees
        R = 0
    else:
        R = 0.0003 / tan(h_t + 0.00314 / (h_t + 0.089)) + 5.6754e-7
        R *= 283 / (273 + T) * P / 101
    return h_t + R


def solareclipse_global(et):
    """Global solar-eclipse classification and signed distances (km)."""
    sun_pos, _ = spkpos("SUN", et, "J2000", "CN+S", "EARTH")
    moon_pos, _ = spkpos("MOON", et, "J2000", "CN+S", "EARTH")
    moon_dist = vnorm(moon_pos)
    sun_moon_dist = vdist(sun_pos, moon_pos)
    axisdist = vnorm(vcrss(sun_pos, moon_pos)) / sun_moon_dist

    if vsep(sun_pos, moon_pos) > pi / 60:
        return {
            "type": "none", "centraldist": None,
            "partialdist": None, "axisdist": axisdist,
        }

    moon_radius = bodvrd("MOON", "RADII", 3)[1][0]
    sun_radius = bodvrd("SUN", "RADII", 3)[1][0]
    earth_radius = 6371.0

    partial_angle = asin((sun_radius + moon_radius) / sun_moon_dist)
    central_angle = asin((sun_radius - moon_radius) / sun_moon_dist)
    c2 = sun_moon_dist * moon_radius / (sun_radius - moon_radius)

    x = sqrt(max(0.0, moon_dist**2 - axisdist**2))
    p = axisdist * cos(partial_angle) - (x + c2) * sin(partial_angle) - earth_radius
    t = axisdist * cos(central_angle) + (x - c2) * sin(central_angle) - earth_radius

    if t < 0 and (x < c2 or sqrt((x - c2)**2 + axisdist**2) < earth_radius):
        return {"type": "total", "centraldist": t, "partialdist": p, "axisdist": axisdist}

    a = axisdist * cos(central_angle) - (x - c2) * sin(central_angle) - earth_radius
    if a < 0:
        return {"type": "annular", "centraldist": a, "partialdist": p, "axisdist": axisdist}
    if p < 0:
        return {"type": "partial", "centraldist": min(t, a), "partialdist": p, "axisdist": axisdist}
    return {"type": "none", "centraldist": min(t, a), "partialdist": p, "axisdist": axisdist}


def solareclipse_local(et, loc):
    """Local solar eclipse result; visibility includes refraction/horizon test."""
    (moon_dist, moon_azm, moon_elev, _, _, _), _ = azlcpo(
        "ELLIPSOID", "MOON", et, "CN+S", False, True, loc, "EARTH", "IAU_EARTH"
    )
    (sun_dist, sun_azm, sun_elev, _, _, _), _ = azlcpo(
        "ELLIPSOID", "SUN", et, "CN+S", False, True, loc, "EARTH", "IAU_EARTH"
    )

    moon_radius = asin(bodvrd("MOON", "RADII", 3)[1][0] / moon_dist)
    sun_radius = asin(bodvrd("SUN", "RADII", 3)[1][0] / sun_dist)

    above_horizon = (
        refract_h(sun_elev + sun_radius) > 0
        and refract_h(moon_elev + moon_radius) > 0
    )

    angdist = vsep(
        latrec(moon_dist, moon_azm, moon_elev),
        latrec(sun_dist, sun_azm, sun_elev),
    )
    edgesep = angdist - sun_radius - moon_radius

    if angdist > pi / 60:
        return {
            "type": "none", "magnitude": None, "obscuration": None,
            "edgesep": edgesep, "visible": above_horizon,
        }

    m = (sun_radius + moon_radius - angdist) / (2 * sun_radius)

    if m < 1:
        if m < 0:
            return {
                "type": "none", "magnitude": 0, "obscuration": 0,
                "edgesep": edgesep, "visible": above_horizon,
            }
        if angdist < sun_radius - moon_radius:
            factor = moon_radius / sun_radius
            return {
                "type": "annular", "magnitude": factor,
                "obscuration": factor**2, "edgesep": edgesep,
                "visible": above_horizon,
            }
        f1 = 2 * acos((angdist**2 + sun_radius**2 - moon_radius**2) / (2 * angdist * sun_radius))
        f2 = 2 * acos((angdist**2 - sun_radius**2 + moon_radius**2) / (2 * angdist * moon_radius))
        S1 = sun_radius**2 * (f1 - sin(f1)) / 2
        S2 = moon_radius**2 * (f2 - sin(f2)) / 2
        return {
            "type": "partial", "magnitude": m,
            "obscuration": (S1 + S2) / (pi * sun_radius**2),
            "edgesep": edgesep, "visible": above_horizon,
        }

    return {
        "type": "total", "magnitude": m, "obscuration": 1,
        "edgesep": edgesep, "visible": above_horizon,
    }


def lunareclipse_global(et):
    """Global lunar-eclipse classification and signed distances (km)."""
    sun_pos, _ = spkpos("SUN", et, "J2000", "CN+S", "MOON")
    earth_pos, _ = spkpos("EARTH", et, "J2000", "CN+S", "MOON")
    moon_dist = vnorm(earth_pos)
    sun_earth_dist = vdist(sun_pos, earth_pos)
    axisdist = vnorm(vcrss(sun_pos, earth_pos)) / sun_earth_dist

    if vsep(sun_pos, earth_pos) > pi / 60:
        return {
            "type": "none", "totaldist": None,
            "partialdist": None, "penumbraldist": None,
            "axisdist": axisdist,
        }

    moon_radius = bodvrd("MOON", "RADII", 3)[1][0]
    sun_radius = bodvrd("SUN", "RADII", 3)[1][0]
    earth_radius = 6371.0

    partial_angle = asin((sun_radius + earth_radius) / sun_earth_dist)
    central_angle = asin((sun_radius - earth_radius) / sun_earth_dist)
    c2 = sun_earth_dist * earth_radius / (sun_radius - earth_radius)

    x = sqrt(max(0.0, moon_dist**2 - axisdist**2))
    pu = axisdist * cos(partial_angle) - (x + c2) * sin(partial_angle) - moon_radius
    p = axisdist * cos(central_angle) + (x - c2) * sin(central_angle) - moon_radius
    t = axisdist * cos(central_angle) + (x - c2) * sin(central_angle) + moon_radius

    if t < 0:
        return {"type": "total", "totaldist": t, "partialdist": p, "penumbraldist": pu, "axisdist": axisdist}
    if p < 0:
        return {"type": "partial", "totaldist": t, "partialdist": p, "penumbraldist": pu, "axisdist": axisdist}
    if pu < 0:
        return {"type": "penumbral", "totaldist": t, "partialdist": p, "penumbraldist": pu, "axisdist": axisdist}
    return {"type": "none", "totaldist": t, "partialdist": p, "penumbraldist": pu, "axisdist": axisdist}


def lunareclipse_local(et, loc):
    """Lunar global eclipse data plus local Moon-above-horizon visibility."""
    data = lunareclipse_global(et)
    (moon_dist, _, moon_elev, _, _, _), _ = azlcpo(
        "ELLIPSOID", "MOON", et, "CN+S", False, True, loc, "EARTH", "IAU_EARTH"
    )
    moon_radius = asin(bodvrd("MOON", "RADII", 3)[1][0] / moon_dist)
    data["visible"] = refract_h(moon_elev + moon_radius) > 0
    return data


# ---------------------------------------------------------------------------
# Candidate alignment search
# ---------------------------------------------------------------------------

def phase_angle(et, eclipse_type):
    """
    Angular separation around new Moon (solar eclipse) or full Moon
    (lunar eclipse), computed using geometric (NONE) positions.
    """
    if eclipse_type == 0:
        sun, _ = spkpos("SUN", et, "J2000", "NONE", "EARTH")
        moon, _ = spkpos("MOON", et, "J2000", "NONE", "EARTH")
        return vsep(sun, moon)
    sun, _ = spkpos("SUN", et, "J2000", "NONE", "MOON")
    earth, _ = spkpos("EARTH", et, "J2000", "NONE", "MOON")
    return vsep(sun, earth)


def find_phase_candidates(et_start, et_end, eclipse_type):
    """
    Find local minima of phase separation using a daily grid, then refine.
    The angular threshold is a broad candidate filter, not an eclipse test.
    """
    step = PHASE_SCAN_STEP_DAYS * 86400.0
    threshold = PHASE_CANDIDATE_THRESHOLD_DEG * rpd()

    samples = []
    et = et_start
    while et <= et_end:
        samples.append((et, phase_angle(et, eclipse_type)))
        et += step
    if samples[-1][0] < et_end:
        samples.append((et_end, phase_angle(et_end, eclipse_type)))

    candidates = []
    for i in range(1, len(samples) - 1):
        left_et, left_angle = samples[i - 1]
        mid_et, mid_angle = samples[i]
        right_et, right_angle = samples[i + 1]

        if mid_angle <= left_angle and mid_angle <= right_angle:
            opt = minimize_scalar(
                lambda x: phase_angle(x, eclipse_type),
                bounds=(left_et, right_et),
                method="bounded",
                options={"xatol": 0.1},
            )
            if opt.fun <= threshold:
                candidates.append(float(opt.x))

    # Minima are expected about one synodic month apart; deduplicate cautiously.
    candidates.sort()
    deduped = []
    for candidate in candidates:
        if not deduped or candidate - deduped[-1] > 10 * 86400:
            deduped.append(candidate)
        elif phase_angle(candidate, eclipse_type) < phase_angle(deduped[-1], eclipse_type):
            deduped[-1] = candidate
    return deduped


# ---------------------------------------------------------------------------
# Eclipse interval detection and peak
# ---------------------------------------------------------------------------

def eclipse_active(global_func, et):
    return global_func(et)["type"] != "none"


def refine_boundary(global_func, left, right, is_start):
    """Bisection; input bracket must have a state transition."""
    while right - left > BOUNDARY_TOL_SECONDS:
        mid = (left + right) / 2
        active = eclipse_active(global_func, mid)
        if is_start:
            # left outside; right inside
            if active:
                right = mid
            else:
                left = mid
        else:
            # left inside; right outside
            if active:
                left = mid
            else:
                right = mid
    return (left + right) / 2


def intervals_near_candidate(candidate, global_func):
    """Scan +/- window around candidate and refine detected transitions."""
    half_window = EVENT_WINDOW_DAYS * 86400.0
    left_limit = candidate - half_window
    right_limit = candidate + half_window
    step = EVENT_SCAN_STEP_SECONDS

    intervals = []
    prev_et = left_limit
    prev_active = eclipse_active(global_func, prev_et)
    event_start = prev_et if prev_active else None

    et = min(left_limit + step, right_limit)
    while et <= right_limit:
        active = eclipse_active(global_func, et)

        if not prev_active and active:
            event_start = refine_boundary(global_func, prev_et, et, True)
        elif prev_active and not active:
            event_end = refine_boundary(global_func, prev_et, et, False)
            if event_start is not None:
                intervals.append((event_start, event_end))
            event_start = None

        prev_et, prev_active = et, active
        if et == right_limit:
            break
        et = min(et + step, right_limit)

    if prev_active and event_start is not None:
        intervals.append((event_start, right_limit))

    return intervals


def calculate_peak(global_func, start_et, end_et):
    """Peak is defined here as minimum axisdist within the eclipse interval."""
    opt = minimize_scalar(
        lambda et: global_func(et)["axisdist"],
        bounds=(start_et, end_et),
        method="bounded",
        options={"xatol": 0.1},
    )
    return float(opt.x)


def find_eclipses(year_start, year_end, eclipse_type, global_func):
    """
    Find events whose peak UTC time falls in [year_start, year_end).
    Dates are padded to avoid losing candidates at year edges.
    """
    padded_start = datetime(year_start.year - 1, 12, 30, tzinfo=timezone.utc)
    padded_end = datetime(year_end.year, 1, 3, tzinfo=timezone.utc)
    et_start = datetime_utc_to_et(padded_start)
    et_end = datetime_utc_to_et(padded_end)

    candidates = find_phase_candidates(et_start, et_end, eclipse_type)
    found = []

    for candidate in candidates:
        for start_et, end_et in intervals_near_candidate(candidate, global_func):
            if end_et <= start_et:
                continue
            peak_et = calculate_peak(global_func, start_et, end_et)
            peak_dt = et_to_utc_datetime(peak_et)

            if year_start <= peak_dt < year_end:
                found.append({
                    "type": eclipse_type,
                    "start": start_et,
                    "peak": peak_et,
                    "end": end_et,
                })

    found.sort(key=lambda e: e["peak"])
    deduped = []
    for event in found:
        if not deduped or abs(event["peak"] - deduped[-1]["peak"]) > 3600:
            deduped.append(event)
        elif event["end"] - event["start"] > deduped[-1]["end"] - deduped[-1]["start"]:
            deduped[-1] = event
    return deduped


# ---------------------------------------------------------------------------
# Local visibility and SQL output
# ---------------------------------------------------------------------------

def observable_from_tartu(event, local_func, loc):
    et = event["start"]
    end_et = event["end"]
    step = VISIBILITY_STEP_SECONDS

    while et <= end_et:
        data = local_func(et, loc)
        if data.get("type") != "none" and data.get("visible", False):
            return True
        if et == end_et:
            break
        et = min(et + step, end_et)

    # Explicit end test (also handles any interval shorter than the sampling step)
    data = local_func(end_et, loc)
    return data.get("type") != "none" and data.get("visible", False)


def make_insert_statement(event, observable):
    return (
        "INSERT INTO `astro_eclipses` "
        "(`type`, `start`, `peak`, `end`, `observable_in_est`) VALUES "
        f"({int(event['type'])}, "
        f"{mysql_datetime_literal(event['start'])}, "
        f"{mysql_datetime_literal(event['peak'])}, "
        f"{mysql_datetime_literal(event['end'])}, "
        f"{1 if observable else 0});"
    )


def write_sql(events, loc, output_path):
    """Write all SQL inserts into a UTF-8 file, with transaction statements."""
    events = sorted(events, key=lambda e: e["peak"])
    lines = [
        "-- Generated eclipse data; timestamps are UTC stored as MySQL DATETIME.",
        "-- type=0 solar, type=1 lunar; observable_in_est=1 means visible from Tartu.",
        "START TRANSACTION;",
    ]

    for idx, event in enumerate(events, 1):
        local_func = solareclipse_local if event["type"] == 0 else lunareclipse_local
        observable = observable_from_tartu(event, local_func, loc)
        lines.append(make_insert_statement(event, observable))
        if idx % 100 == 0:
            print(f"Visibility checked for {idx}/{len(events)} events...")

    lines.append("COMMIT;")
    Path(output_path).write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {len(events)} INSERT statements to: {output_path}")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    print("Loading SPICE kernels...")
    load_kernels()

    try:
        tartu_xyz = make_tartu_xyz()

        year_start = datetime(START_YEAR, 1, 1, tzinfo=timezone.utc)
        year_end = datetime(END_YEAR + 1, 1, 1, tzinfo=timezone.utc)

        print(f"Searching {START_YEAR}-{END_YEAR}...")
        print("Finding solar eclipse candidates/events...")
        solar = find_eclipses(year_start, year_end, 0, solareclipse_global)
        print(f"Solar events found: {len(solar)}")

        print("Finding lunar eclipse candidates/events...")
        lunar = find_eclipses(year_start, year_end, 1, lunareclipse_global)
        print(f"Lunar events found: {len(lunar)}")

        events = solar + lunar
        events.sort(key=lambda e: e["peak"])

        print("Checking Tartu observability and writing SQL...")
        write_sql(events, tartu_xyz, OUTPUT_SQL)

        print("\nSummary:")
        print(f"Solar eclipses: {len(solar)}")
        print(f"Lunar eclipses: {len(lunar)}")
        print(f"Total: {len(events)}")
        print(f"SQL output: {Path(OUTPUT_SQL).resolve()}")

    finally:
        kclear()


if __name__ == "__main__":
    main()
