
# -*- coding: utf-8 -*-

from spiceypy import (
    furnsh, bodvrd, str2et, et2utc,
    azlcpo, georec, rpd, dpr
)
from math import asin, tan
from datetime import date, datetime, timedelta


import os
from pathlib import Path
from spiceypy import furnsh

KERNEL_DIR = Path(
    os.environ.get(
        'SPICE_KERNEL_DIR',
        Path(__file__).parent / 'kernels'
    )
)

furnsh(str(KERNEL_DIR / 'de442.bsp'))
furnsh(str(KERNEL_DIR / 'pck00011.tpc'))
furnsh(str(KERNEL_DIR / 'naif0012.tls.pc'))


# -------------------------
# 2. Konstandid ja parameetrid
# -------------------------

DAY = 86400.0
STEP = 300.0                 # Ajaline samm sekundites (5 min)
ITERATIONS = 40

PLANETS = {
    'mercury': 'MERCURY BARYCENTER',
    'venus': 'VENUS BARYCENTER',
    'mars': 'MARS BARYCENTER',
    'jupiter': 'JUPITER BARYCENTER',
    'saturn': 'SATURN BARYCENTER',
    'uranus': 'URANUS BARYCENTER',
    'neptune': 'NEPTUNE BARYCENTER'
}

BODIES = {
    'sun': 'SUN',
    'moon': 'MOON',
    **PLANETS
}


# -------------------------
# 3. Atmosfääri refraktsioon
# -------------------------

def refract_h(h_t, P=101, T=10):
    """
    Näiva kõrguse korrektsioon atmosfääri refraktsiooni tõttu.

    h_t: geomeetriline kõrgus radiaanides
    P: õhurõhk kPa
    T: temperatuur Celsiuse kraadides
    """

    if h_t < -0.0871:
        R = 0
    else:
        R = 0.0003 / tan(
            h_t + 0.00314 / (h_t + 0.089)
        ) + 5.6754e-7

        R *= 283 / (273 + T) * P / 101

    return h_t + R


# -------------------------
# 4. Vaatleja asukoht
# -------------------------

def observer_location(latitude, longitude, height=0.035):
    """
    Teisendab geograafilised koordinaadid
    Maa fikseeritud ristkoordinaatideks.

    latitude, longitude: kraadides
    height: kõrgus merepinnast km
    """

    _, (r_e, _, r_p) = bodvrd('EARTH', 'RADII', 3)

    return georec(
        longitude * rpd(),
        latitude * rpd(),
        height,
        r_e,
        (r_e - r_p) / r_e
    )


# -------------------------
# 5. Taevakeha kõrgus
# -------------------------

def body_altitude(et, body, location, P=101, T=10):
    """
    Arvutab taevakeha näiva kõrguse radiaanides.

    Päikese ja Kuu puhul kasutatakse ülemise serva kõrgust.
    Planeetide puhul kasutatakse keskpunkti kõrgust.
    """

    (distance, azm, elev, _, _, _), _ = azlcpo(
        'ELLIPSOID',
        body,
        et,
        'CN+S',
        False,
        True,
        location,
        'EARTH',
        'IAU_EARTH'
    )

    # Päikese ja Kuu näiv nurkraadius
    if body in ('SUN', 'MOON'):
        radius = bodvrd(body, 'RADII', 3)[1][0]
        angular_radius = asin(radius / distance)
    else:
        angular_radius = 0.0

    # Ülemise serva kõrgus või planeedi keskpunkti kõrgus
    geometric_altitude = elev + angular_radius

    # Atmosfääri refraktsioon
    return refract_h(geometric_altitude, P, T)


def body_position(et, body, location, P=101, T=10):
    """
    Arvutab taevakeha asimuudi ja näiva kõrguse
    meridiaaniületuse hetkel.
    """

    (distance, azm, elev, _, _, _), _ = azlcpo(
        'ELLIPSOID',
        body,
        et,
        'CN+S',
        False,
        True,
        location,
        'EARTH',
        'IAU_EARTH'
    )

    # Asimuut kraadides: 0=põhi, 90=ida,
    # 180=lõuna, 270=lääs
    azimuth = (azm * dpr()) % 360

    # Päikese ja Kuu ülemise serva kõrgus
    if body in ('SUN', 'MOON'):
        radius = bodvrd(body, 'RADII', 3)[1][0]
        angular_radius = asin(radius / distance)
    else:
        angular_radius = 0.0

    geometric_altitude = elev + angular_radius

    apparent_altitude = refract_h(
        geometric_altitude, P, T
    )

    return {
        'azimuth': round(azimuth, 1),
        'altitude': round(apparent_altitude * dpr(), 1)
    }

# -------------------------
# 6. Nullpunkti leidmine
# -------------------------

def find_crossing(function, a, b):
    """
    Leiab funktsiooni nullpunkti poolitusmeetodiga.
    Eeldab, et otspunktides on erineva märgiga väärtused.
    """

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


# -------------------------
# 7. Maksimumi leidmine
# -------------------------

def find_maximum(function, a, b):
    """
    Leiab funktsiooni maksimumi kuldlõike meetodil.
    """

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


# -------------------------
# 8. Tõusu ja loojangu leidmine
# -------------------------

def find_rise_set(et_start, body, location, P=101, T=10):
    """
    Leiab ühe ööpäeva jooksul kõik tõusu- ja loojanguhetked.

    Tõus: kõrgus muutub negatiivsest positiivseks.
    Loojang: kõrgus muutub positiivsest negatiivseks.
    """

    altitude = lambda et: body_altitude(
        et, body, location, P, T
    )

    times = [
        et_start + i * STEP
        for i in range(int(DAY / STEP) + 1)
    ]

    heights = [altitude(t) for t in times]

    rises = []
    sets = []

    for i in range(len(times) - 1):

        h1 = heights[i]
        h2 = heights[i + 1]

        if h1 <= 0 and h2 > 0:
            rise = find_crossing(
                altitude, times[i], times[i + 1]
            )
            rises.append(rise)

        elif h1 >= 0 and h2 < 0:
            setting = find_crossing(
                altitude, times[i], times[i + 1]
            )
            sets.append(setting)

    return rises, sets


# -------------------------
# 9. Meridiaaniületuse leidmine
# -------------------------

def find_meridian(et_start, body, location, P=101, T=10):
    """
    Leiab taevakeha kõrguse maksimumi ühe ööpäeva jooksul.
    """

    altitude = lambda et: body_altitude(
        et, body, location, P, T
    )

    times = [
        et_start + i * STEP
        for i in range(int(DAY / STEP) + 1)
    ]

    heights = [altitude(t) for t in times]

    # Kõrgeima proovipunkti indeks
    index = max(
        range(len(heights)),
        key=lambda i: heights[i]
    )

    # Maksimumi otsimispiirkond
    a = times[max(0, index - 1)]
    b = times[min(len(times) - 1, index + 1)]

    if a == b:
        return times[index]

    return find_maximum(altitude, a, b)


# -------------------------
# 10. Aja vormindamine
# -------------------------

def format_time(et):
    if et is None:
        return None

    return et2utc(et, 'ISOC', 3) + 'Z'


# -------------------------
# 11. Kõikide kuupäevade arvutamine
# -------------------------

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
    """
    Arvutab taevakeha tõusu, meridiaaniületuse
    ja loojangu kõikide etteantud kuupäevade jaoks.

    Kuupäevad: YYYY-MM-DD
    Asukoht: laius- ja pikkuskraadides
    """

    body_key = body.lower()

    if body_key not in BODIES:
        raise ValueError(
            'Tundmatu taevakeha. Valikud: ' +
            ', '.join(BODIES.keys())
        )

    body_name = BODIES[body_key]

    start = date.fromisoformat(start_date)
    end = date.fromisoformat(end_date)

    if end < start:
        raise ValueError(
            'Lõppkuupäev peab olema alguskuupäevast hilisem.'
        )

    location = observer_location(
        latitude, longitude, height
    )

    results = []

    current_date = start

    while current_date <= end:

        # Päeva algus UTC-s
        utc_midnight = (
            current_date.isoformat() + ' 00:00:00 UTC'
        )

        et_start = str2et(utc_midnight)

        # Tõus ja loojang
        rises, sets = find_rise_set(
            et_start, body_name, location, P, T
        )

        # Meridiaaniületus
        meridian = find_meridian(
            et_start, body_name, location, P, T
        )

        meridian_position = body_position(
        meridian,
        body_name,
        location,
        P,
        T
        )

        results.append({
        'date': current_date.isoformat(),
        'rise': [format_time(t) for t in rises],
        'meridian': format_time(meridian),
        'meridian_azimuth': meridian_position['azimuth'],
        'meridian_altitude': meridian_position['altitude'],
        'set': [format_time(t) for t in sets]
        })

        current_date += timedelta(days=1)

    return results


# -------------------------
# 12. CLI interface API jaoks
# -------------------------

import argparse
import json


def main():
    parser = argparse.ArgumentParser()

    parser.add_argument('--latitude', type=float, required=True)
    parser.add_argument('--longitude', type=float, required=True)
    parser.add_argument('--height', type=float, default=0.035)

    parser.add_argument('--body', type=str, required=True)

    parser.add_argument('--start_date', type=str, required=True)
    parser.add_argument('--end_date', type=str, required=True)

    parser.add_argument('--pressure', type=float, default=101)
    parser.add_argument('--temperature', type=float, default=10)

    args = parser.parse_args()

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

    print(json.dumps(results, ensure_ascii=False))


if __name__ == '__main__':
    main()