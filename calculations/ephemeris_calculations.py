import argparse
import json
import os
import sys
import math
import calendar
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import spiceypy as spice
from astropy.coordinates import SkyCoord, FK5, get_constellation
from astropy.time import Time
import astropy.units as u

# Force UTF-8 output when Python is launched by PHP on Windows.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")


# --------------------------------------------------
# 1. Planet and celestial body definitions
# --------------------------------------------------

BODIES = {
    "sun": {"name": "Päike", "target": "SUN"},
    "moon": {"name": "Kuu", "target": "MOON"},
    "mercury": {"name": "Merkuur", "target": "MERCURY BARYCENTER"},
    "venus": {"name": "Veenus", "target": "VENUS BARYCENTER"},
    "mars": {"name": "Marss", "target": "MARS BARYCENTER"},
    "jupiter": {"name": "Jupiter", "target": "JUPITER BARYCENTER"},
    "saturn": {"name": "Saturn", "target": "SATURN BARYCENTER"},
    "uranus": {"name": "Uraan", "target": "URANUS BARYCENTER"},
    "neptune": {"name": "Neptuun", "target": "NEPTUNE BARYCENTER"},
}

AU_KM = 149597870.7


# --------------------------------------------------
# 2. Load SPICE kernels
# --------------------------------------------------

def load_kernels():
    kernel_dir = Path(
        os.environ.get(
            "SPICE_KERNEL_DIR",
            Path(__file__).resolve().parent / "kernels"
        )
    )

    kernel_names = ["naif0012.tls.pc", "de442.bsp", "pck00011.tpc"]

    for name in kernel_names:
        kernel_path = kernel_dir / name
        if not kernel_path.exists():
            raise FileNotFoundError(f"SPICE kernel not found: {kernel_path}")
        spice.furnsh(str(kernel_path))

    print(f"Loaded {len(kernel_names)} SPICE kernels.", file=sys.stderr)


# --------------------------------------------------
# 3. Time conversion and generation
# --------------------------------------------------

def local_datetime_to_utc(value, zone):
    """Interpret a timezone-aware local datetime and return UTC."""
    return value.replace(tzinfo=zone).astimezone(timezone.utc)


def build_month_times(year, month, fixed_time, zone):
    """One local-time sample per calendar day at the same wall-clock time."""
    hour, minute = map(int, fixed_time.split(":"))
    day_count = calendar.monthrange(year, month)[1]
    result = []

    for day in range(1, day_count + 1):
        local_value = datetime(year, month, day, hour, minute)
        result.append(local_datetime_to_utc(local_value, zone))

    return result


def build_date_times(date_text, zone):
    """Hourly instants across the selected local calendar day.

    Most dates produce 24 samples. DST transition dates can correctly produce
    23 or 25 samples because the local day itself is shorter or longer.
    """
    selected_date = datetime.strptime(date_text, "%Y-%m-%d").date()
    next_date = selected_date + timedelta(days=1)

    local_start = datetime(
        selected_date.year, selected_date.month, selected_date.day
    ).replace(tzinfo=zone)
    local_end = datetime(
        next_date.year, next_date.month, next_date.day
    ).replace(tzinfo=zone)

    current = local_start.astimezone(timezone.utc)
    end_utc = local_end.astimezone(timezone.utc)
    result = []

    while current < end_utc:
        result.append(current)
        current += timedelta(hours=1)

    return result


def datetime_to_et(dt):
    spice_time = dt.strftime("%Y-%m-%d %H:%M:%S.%f UTC")
    return spice.str2et(spice_time)


# --------------------------------------------------
# 4. Atmospheric refraction
# --------------------------------------------------

def refract_altitude(altitude_deg):
    # Bennett approximation. Geometric altitude below -1 degrees is unchanged.
    if altitude_deg < -1.0 or altitude_deg > 89.9:
        return altitude_deg

    correction = (
        1.02 /
        math.tan(
            math.radians(
                altitude_deg + 10.3 / (altitude_deg + 5.11)
            )
        )
    ) / 60.0

    return altitude_deg + correction


# --------------------------------------------------
# 5. Geocentric ephemeris
# --------------------------------------------------

def calculate_geocentric(target, et):
    from spiceypy import reclat

    position, _ = spice.spkezr(target, et, "J2000", "CN+S", "EARTH")
    radius, ra, dec = reclat(position[:3])

    ra_deg = (ra * spice.dpr()) % 360.0
    dec_deg = dec * spice.dpr()
    distance_au = radius / AU_KM

    coordinate = SkyCoord(
        ra=ra_deg * u.deg,
        dec=dec_deg * u.deg,
        frame=FK5(equinox=Time("J2000"))
    )
    constellation = get_constellation(coordinate, short_name=False)

    return {
        "right_ascension": round(ra_deg, 6),
        "declination": round(dec_deg, 6),
        "distance_au": round(distance_au, 8),
        "constellation": constellation
    }


# --------------------------------------------------
# 6. Observer location
# --------------------------------------------------

def get_observer_position(latitude, longitude, altitude):
    radii = spice.bodvrd("EARTH", "RADII", 3)[1]
    equatorial_radius = radii[0]
    flattening = (equatorial_radius - radii[2]) / equatorial_radius

    return spice.georec(
        longitude * spice.rpd(),
        latitude * spice.rpd(),
        altitude / 1000.0,
        equatorial_radius,
        flattening
    )


# --------------------------------------------------
# 7. Topocentric ephemeris
# --------------------------------------------------

def calculate_topocentric(target, et, observer_position):
    result, _ = spice.azlcpo(
        "ELLIPSOID",
        target,
        et,
        "CN+S",
        False,
        True,
        observer_position,
        "EARTH",
        "IAU_EARTH"
    )

    azimuth = result[1] * spice.dpr()
    altitude = result[2] * spice.dpr()
    refracted_altitude = refract_altitude(altitude)

    return {
        "azimuth": round(azimuth % 360.0, 4),
        "altitude": round(refracted_altitude, 4),
        "geometric_altitude": round(altitude, 4)
    }


# --------------------------------------------------
# 8. Calculate ephemeris for supplied sample times
# --------------------------------------------------

def calculate_ephemeris(
    body,
    sample_times,
    latitude=None,
    longitude=None,
    observer_altitude=0,
    location_name=None
):
    if body not in BODIES:
        raise ValueError(f"Unknown celestial body: {body}")

    body_info = BODIES[body]
    target = body_info["target"]
    observer_position = None

    geocentric = latitude is None and longitude is None
    if (latitude is None) != (longitude is None):
        raise ValueError("Latitude and longitude must be supplied together.")

    if not geocentric:
        if not -90 <= latitude <= 90:
            raise ValueError("Latitude must be between -90 and 90.")
        if not -180 <= longitude <= 180:
            raise ValueError("Longitude must be between -180 and 180.")

        observer_position = get_observer_position(
            latitude, longitude, observer_altitude
        )

    results = []

    for current in sample_times:
        et = datetime_to_et(current)
        event = {
            "body": body_info["name"],
            "time_utc": spice.et2utc(et, "ISOC", 3)
        }

        if geocentric:
            event.update(calculate_geocentric(target, et))
        else:
            event.update(calculate_topocentric(target, et, observer_position))
            event["location"] = location_name or "Custom location"

        results.append(event)

    return results


# --------------------------------------------------
# 9. Command-line interface
# --------------------------------------------------

def main():
    parser = argparse.ArgumentParser(
        description="Ephemeris calculator for a selected month or date."
    )

    parser.add_argument("--body", required=True, choices=BODIES.keys())
    parser.add_argument("--mode", required=True, choices=["month", "date"])
    parser.add_argument("--timezone", default="UTC")

    parser.add_argument("--year", type=int)
    parser.add_argument("--month", type=int)
    parser.add_argument("--time", help="Fixed local time in HH:MM format.")
    parser.add_argument("--date", help="Selected local date in YYYY-MM-DD format.")

    parser.add_argument("--latitude", type=float)
    parser.add_argument("--longitude", type=float)
    parser.add_argument("--altitude", type=float, default=0)
    parser.add_argument("--location-name", default=None)

    args = parser.parse_args()

    try:
        zone = ZoneInfo(args.timezone)
    except ZoneInfoNotFoundError as error:
        raise ValueError(f"Unknown timezone: {args.timezone}") from error

    if args.mode == "month":
        if args.year is None or not 1800 <= args.year <= 2200:
            raise ValueError("Year must be between 1800 and 2200.")
        if args.month is None or not 1 <= args.month <= 12:
            raise ValueError("Month must be between 1 and 12.")
        if not args.time or len(args.time) != 5 or args.time[2] != ":":
            raise ValueError("Monthly mode requires --time in HH:MM format.")
        try:
            hour, minute = map(int, args.time.split(":"))
        except ValueError as error:
            raise ValueError("Invalid --time. Use HH:MM.") from error
        if not 0 <= hour <= 23 or not 0 <= minute <= 59:
            raise ValueError("Invalid --time. Use HH:MM.")
        sample_times = build_month_times(args.year, args.month, args.time, zone)
    else:
        if not args.date:
            raise ValueError("Daily mode requires --date in YYYY-MM-DD format.")
        selected = datetime.strptime(args.date, "%Y-%m-%d")
        if not 1800 <= selected.year <= 2200:
            raise ValueError("Date year must be between 1800 and 2200.")
        sample_times = build_date_times(args.date, zone)

    load_kernels()
    try:
        results = calculate_ephemeris(
            body=args.body,
            sample_times=sample_times,
            latitude=args.latitude,
            longitude=args.longitude,
            observer_altitude=args.altitude,
            location_name=args.location_name
        )

        print(json.dumps(results, ensure_ascii=True, indent=2))
    finally:
        spice.kclear()


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(
            f"ERROR: {type(error).__name__}: {error}",
            file=sys.stderr
        )
        sys.exit(1)
