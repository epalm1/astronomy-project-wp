
import argparse
import json
import os
import sys
import math
from datetime import datetime, timedelta, timezone
from pathlib import Path

import spiceypy as spice

from astropy.coordinates import SkyCoord, FK5, get_constellation
from astropy.time import Time
import astropy.units as u


# --------------------------------------------------
# 1. Planet and celestial body definitions
# --------------------------------------------------

BODIES = {
    "sun": {
        "name": "Päike",
        "target": "SUN"
    },
    "moon": {
        "name": "Kuu",
        "target": "MOON"
    },
    "mercury": {
        "name": "Merkuur",
        "target": "MERCURY BARYCENTER"
    },
    "venus": {
        "name": "Veenus",
        "target": "VENUS BARYCENTER"
    },
    "mars": {
        "name": "Marss",
        "target": "MARS BARYCENTER"
    },
    "jupiter": {
        "name": "Jupiter",
        "target": "JUPITER BARYCENTER"
    },
    "saturn": {
        "name": "Saturn",
        "target": "SATURN BARYCENTER"
    },
    "uranus": {
        "name": "Uraan",
        "target": "URANUS BARYCENTER"
    },
    "neptune": {
        "name": "Neptuun",
        "target": "NEPTUNE BARYCENTER"
    }
}


# --------------------------------------------------
# 2. Constants
# --------------------------------------------------

AU_KM = 149597870.7


# --------------------------------------------------
# 3. Load SPICE kernels
# --------------------------------------------------

def load_kernels():

    kernel_dir = Path(
        os.environ.get(
            "SPICE_KERNEL_DIR",
            Path(__file__).resolve().parent / "kernels"
        )
    )

    kernel_names = [
        "naif0012.tls.pc",
        "de442.bsp",
        "pck00011.tpc"
    ]

    for name in kernel_names:

        kernel_path = kernel_dir / name

        if not kernel_path.exists():
            raise FileNotFoundError(
                f"SPICE kernel not found: {kernel_path}"
            )

        spice.furnsh(str(kernel_path))

    print(
        f"Loaded {len(kernel_names)} SPICE kernels.",
        file=sys.stderr
    )


# --------------------------------------------------
# 4. Date and time handling
# --------------------------------------------------

def parse_datetime(value):

    dt = datetime.fromisoformat(
        value.replace("Z", "+00:00")
    )

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)

    return dt.astimezone(timezone.utc)


def parse_step(value):

    unit = value[-1].lower()
    amount = float(value[:-1])

    if amount <= 0:
        raise ValueError("Step must be greater than zero.")

    if unit == "d":
        return timedelta(days=amount)

    if unit == "h":
        return timedelta(hours=amount)

    if unit == "m":
        return timedelta(minutes=amount)

    raise ValueError(
        "Invalid step. Use d (days), h (hours), or m (minutes)."
    )


def datetime_to_et(dt):

    spice_time = dt.strftime(
        "%Y-%m-%d %H:%M:%S.%f UTC"
    )

    return spice.str2et(spice_time)


# --------------------------------------------------
# 5. Atmospheric refraction
# --------------------------------------------------

def refract_altitude(altitude_deg):

    # Bennett approximation.
    # Returns geometric altitude below -1 degrees unchanged.

    if altitude_deg < -1.0 or altitude_deg > 89.9:
        return altitude_deg

    correction = (
        1.02 /
        math.tan(
            math.radians(
                altitude_deg +
                10.3 / (altitude_deg + 5.11)
            )
        )
    ) / 60.0

    return altitude_deg + correction


# --------------------------------------------------
# 6. Geocentric ephemeris
# --------------------------------------------------

def calculate_geocentric(target, et):

    from spiceypy import reclat

    position, _ = spice.spkezr(
        target,
        et,
        "J2000",
        "CN+S",
        "EARTH"
    )

    # Convert rectangular coordinates to spherical coordinates.

    radius, ra, dec = reclat(position[:3])

    ra_deg = (ra * spice.dpr()) % 360.0
    dec_deg = dec * spice.dpr()

    distance_au = radius / AU_KM

    # Identify constellation using J2000 coordinates.
    # Astropy transforms coordinates to B1875 internally
    # for the IAU constellation boundaries.

    coordinate = SkyCoord(
        ra=ra_deg * u.deg,
        dec=dec_deg * u.deg,
        frame=FK5(equinox=Time("J2000"))
    )

    constellation = get_constellation(
        coordinate,
        short_name=False
    )

    return {
        "right_ascension": round(ra_deg, 6),
        "declination": round(dec_deg, 6),
        "distance_au": round(distance_au, 8),
        "constellation": constellation
    }


# --------------------------------------------------
# 7. Observer location
# --------------------------------------------------

def get_observer_position(latitude, longitude, altitude):

    radii = spice.bodvrd(
        "EARTH",
        "RADII",
        3
    )[1]

    equatorial_radius = radii[0]

    flattening = (
        equatorial_radius - radii[2]
    ) / equatorial_radius

    observer_position = spice.georec(
        longitude * spice.rpd(),
        latitude * spice.rpd(),
        altitude / 1000.0,
        equatorial_radius,
        flattening
    )

    return observer_position


# --------------------------------------------------
# 8. Topocentric ephemeris
# --------------------------------------------------

def calculate_topocentric(
    target,
    et,
    observer_position
):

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

    # Azimuth and elevation are returned in radians.

    azimuth = result[1] * spice.dpr()
    altitude = result[2] * spice.dpr()

    refracted_altitude = refract_altitude(altitude)

    return {
        "azimuth": round(azimuth % 360.0, 4),
        "altitude": round(refracted_altitude, 4),
        "geometric_altitude": round(altitude, 4)
    }


# --------------------------------------------------
# 9. Calculate ephemeris for a time range
# --------------------------------------------------

def calculate_ephemeris(
    body,
    start,
    end,
    step,
    latitude=None,
    longitude=None,
    observer_altitude=0,
    location_name=None
):

    if body not in BODIES:
        raise ValueError(f"Unknown celestial body: {body}")

    if start > end:
        raise ValueError("Start date must not exceed end date.")

    body_info = BODIES[body]
    target = body_info["target"]

    observer_position = None

    geocentric = latitude is None and longitude is None

    if (latitude is None) != (longitude is None):
        raise ValueError(
            "Latitude and longitude must be supplied together."
        )

    if not geocentric:

        if not -90 <= latitude <= 90:
            raise ValueError("Latitude must be between -90 and 90.")

        if not -180 <= longitude <= 180:
            raise ValueError("Longitude must be between -180 and 180.")

        observer_position = get_observer_position(
            latitude,
            longitude,
            observer_altitude
        )

    results = []

    current = start

    while current <= end:

        et = datetime_to_et(current)

        # UTC is the only timestamp returned.
        event = {
            "body": body_info["name"],
            "time_utc": spice.et2utc(
                et,
                "ISOC",
                3
            )
        }

        if geocentric:

            coordinates = calculate_geocentric(
                target,
                et
            )

            event.update(coordinates)

        else:

            coordinates = calculate_topocentric(
                target,
                et,
                observer_position
            )

            event.update(coordinates)

            event["location"] = location_name or "Custom location"

        results.append(event)

        current += step

    return results


# --------------------------------------------------
# 10. Command-line interface
# --------------------------------------------------

def main():

    parser = argparse.ArgumentParser(
        description="General astronomical ephemeris calculator."
    )

    parser.add_argument(
        "--body",
        required=True,
        choices=BODIES.keys()
    )

    parser.add_argument(
        "--start",
        required=True,
        help="Start date/time in ISO format, e.g. 2025-01-01T12:00:00Z"
    )

    parser.add_argument(
        "--end",
        required=True,
        help="End date/time in ISO format"
    )

    parser.add_argument(
        "--step",
        default="1d",
        help="Time interval: 1d, 1h, 30m, etc."
    )

    parser.add_argument(
        "--latitude",
        type=float
    )

    parser.add_argument(
        "--longitude",
        type=float
    )

    parser.add_argument(
        "--altitude",
        type=float,
        default=0,
        help="Observer altitude above sea level in metres."
    )

    parser.add_argument(
        "--location-name",
        default=None
    )

    args = parser.parse_args()

    try:

        load_kernels()

        start = parse_datetime(args.start)
        end = parse_datetime(args.end)
        step = parse_step(args.step)

        results = calculate_ephemeris(
            body=args.body,
            start=start,
            end=end,
            step=step,
            latitude=args.latitude,
            longitude=args.longitude,
            observer_altitude=args.altitude,
            location_name=args.location_name
        )

        print(json.dumps(
            results,
            ensure_ascii=False,
            indent=2
        ))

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
