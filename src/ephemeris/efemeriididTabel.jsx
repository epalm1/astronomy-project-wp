
import { useState, useEffect } from '@wordpress/element';

const MIN_YEAR = 1800;
const MAX_YEAR = 2200;

const BODIES = [
  { value: 'moon', label: 'Kuu' },
  { value: 'mercury', label: 'Merkuur' },
  { value: 'venus', label: 'Veenus' },
  { value: 'mars', label: 'Marss' },
  { value: 'jupiter', label: 'Jupiter' },
  { value: 'saturn', label: 'Saturn' },
  { value: 'uranus', label: 'Uraan' },
  { value: 'neptune', label: 'Neptuun' },
];

const CONSTELLATION_NAMES = {
    "Fornax": "Ahi",
    "Puppis": "Ahter",
    "Ara": "Altar",
    "Sagittarius": "Ambur",
    "Andromeda": "Andromeeda",
    "Coma Berenices": "Bereniike Juuksed",
    "Delphinus": "Delfiin",
    "Eridanus": "Eriidanus",
    "Phoenix": "Fööniks",
    "Hercules": "Herkules",
    "Equuleus": "Hobu",
    "Lupus": "Hunt",
    "Hydra": "Hüdra",
    "Lynx": "Ilves",
    "Indus": "Indiaanlane",
    "Canes Venatici": "Jahipenid",
    "Lepus": "Jänes",
    "Aries": "Jäär",
    "Libra": "Kaalud",
    "Corvus": "Kaaren",
    "Camelopardalis": "Kaelkirjak",
    "Gemini": "Kaksikud",
    "Pisces": "Kalad",
    "Capricornus": "Kaljukits",
    "Chamaeleon": "Kameeleon",
    "Crater": "Karikas",
    "Boötes": "Karjane",
    "Cassiopeia": "Kassiopeia",
    "Cepheus": "Kefeus",
    "Horologium": "Kell",
    "Centaurus": "Kentaur",
    "Carina": "Kiil",
    "Scutum": "Kilp",
    "Triangulum": "Kolmnurk",
    "Pyxis": "Kompass",
    "Aquila": "Kotkas",
    "Sculptor": "Kujur",
    "Dorado": "Kuldkala",
    "Grus": "Kurg",
    "Musca": "Kärbes",
    "Mensa": "Lavamägi",
    "Volans": "Lendkala",
    "Draco": "Lohe",
    "Cygnus": "Luik",
    "Hydrus": "Lõunahüdra",
    "Piscis Austrinus": "Lõunakala",
    "Triangulum Australe": "Lõunakolmnurk",
    "Corona Australis": "Lõunakroon",
    "Crux": "Lõunarist",
    "Leo": "Lõvi",
    "Lyra": "Lüüra",
    "Pictor": "Maalija",
    "Serpens": "Madu",
    "Ophiucus": "Maokandja",
    "Microscopium": "Mikroskoop",
    "Virgo": "Neitsi",
    "Sagitta": "Nool",
    "Octans": "Oktant",
    "Orion": "Orion",
    "Pavo": "Paabulind",
    "Apus": "Paradiisilind",
    "Pegasus": "Pegasus",
    "Perseus": "Perseus",
    "Antlia": "Pump",
    "Vela": "Purjed",
    "Corona Borealis": "Põhjakroon",
    "Vulpecula": "Rebane",
    "Sextans": "Sekstant",
    "Circinus": "Sirkel",
    "Lacerta": "Sisalik",
    "Scorpius": "Skorpion",
    "Canis Major": "Suur Peni",
    "Ursa Major": "Suur Karu",
    "Taurus": "Sõnn",
    "Telescopium": "Teleskoop",
    "Tucana": "Tuukan",
    "Columba": "Tuvi",
    "Caelum": "Uurits",
    "Cetus": "Vaal",
    "Aquarius": "Veevalaja",
    "Auriga": "Veomees",
    "Norma": "Vinkel",
    "Cancer": "Vähk",
    "Leo Minor": "Väike Lõvi",
    "Canis Minor": "Väike Peni",
    "Ursa Minor": "Väike Karu",
    "Reticulum": "Võrk",
    "Monoceros": "Ükssarvik"
};

const translateConstellation = (name) => {
    if (!name) return "—";

    return CONSTELLATION_NAMES[name] || name;
};

function clamp(value, min, max) {
  const num = Number(value);

  if (Number.isNaN(num)) {
    return min;
  }

  return Math.min(Math.max(num, min), max);
}


// --------------------------------------------------
// Time formatting
// --------------------------------------------------

function formatEventTime(utcTime, timezoneMode) {
  if (!utcTime) {
    return { date: '-', time: '' };
  }

  // SPICE ISOC timestamps do not contain a timezone suffix.
  // Append Z so JavaScript interprets them as UTC.
  const normalizedUtc =
    typeof utcTime === 'string' &&
    !/(Z|[+-]\d{2}:\d{2})$/i.test(utcTime)
      ? `${utcTime}Z`
      : utcTime;

  const date = new Date(normalizedUtc);

  if (Number.isNaN(date.getTime())) {
    return { date: '-', time: '' };
  }

  const timezone =
    timezoneMode === 'utc'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;

  const dateFormatter = new Intl.DateTimeFormat('et-EE', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const timeFormatter = new Intl.DateTimeFormat('et-EE', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  return {
    date: dateFormatter.format(date),
    time: timeFormatter.format(date),
  };
}


// --------------------------------------------------
// Number formatting
// --------------------------------------------------

function formatNumber(value, digits = 2, suffix = '') {
  if (value === null || value === undefined || value === '') {
    return '-';
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return String(value);
  }

  return `${number.toFixed(digits)}${suffix}`;
}


// --------------------------------------------------
// Normalize API records
// --------------------------------------------------

function normalizeEphemerisRecord(item, index, timezoneMode) {
  const rawTime =
    item.time_utc ||
    item.time ||
    item.datetime ||
    item.timestamp ||
    item.date_time;

  const formattedTime = formatEventTime(
    rawTime,
    timezoneMode
  );

  return {
    id: item.id ?? `${rawTime || 'ephemeris'}-${index}`,

    date: formattedTime.date,
    time: formattedTime.time,

    rightAscension:
      item.right_ascension ??
      item.ra_deg ??
      item.ra ??
      null,

    declination:
      item.declination ??
      item.dec_deg ??
      item.dec ??
      null,

    distance:
      item.distance_au ??
      item.distance ??
      null,

    constellation:
      item.constellation ??
      '-',

    azimuth:
      item.azimuth ??
      null,

    altitude:
      item.altitude ??
      item.elevation ??
      null,
  };
}


// --------------------------------------------------
// Main component
// --------------------------------------------------

export default function EphemerisTable({
  initialStartYear = 2025,
  initialEndYear = 2026,
  initialTz = 'loc',
  initialBody = 'sun',
  initialStep = '1d',
  initialObserver = 'geocentric',
  initialLocationId = 16,
}) {

  const safeInitialStart = clamp(
    initialStartYear,
    MIN_YEAR,
    MAX_YEAR
  );

  const [startYear, setStartYear] = useState(safeInitialStart);

  const [endYear, setEndYear] = useState(
    clamp(initialEndYear, safeInitialStart, MAX_YEAR)
  );

  const [tz, setTz] = useState(initialTz);
  const [body, setBody] = useState(initialBody);
  const [step, setStep] = useState(initialStep);
  const [observer, setObserver] = useState(initialObserver);

  // Observer locations.

  const [locations, setLocations] = useState([]);

  const [locationId, setLocationId] = useState(
    String(initialLocationId)
  );

  const [locationsLoading, setLocationsLoading] = useState(true);
  const [locationsError, setLocationsError] = useState('');

  // Ephemeris data.

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');


  // --------------------------------------------------
  // Load observer locations
  // --------------------------------------------------

  useEffect(() => {
    const controller = new AbortController();

    async function fetchLocations() {
      setLocationsLoading(true);
      setLocationsError('');

      try {
        const response = await fetch(
          '/wp-json/eas/v1/locations',
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(
            `Vaatluskohtade laadimine ebaõnnestus (${response.status})`
          );
        }

        const data = await response.json();

        const locationArray = Array.isArray(data)
          ? data
          : data.locations || data.data || data.results;

        if (!Array.isArray(locationArray)) {
          throw new Error(
            'Vaatluskohtade API tagastas vigase vastuse.'
          );
        }

        setLocations(locationArray);

        const initialExists = locationArray.some(
          (location) =>
            String(location.id) === String(initialLocationId)
        );

        if (initialExists) {
          setLocationId(String(initialLocationId));
        } else if (locationArray.length > 0) {
          setLocationId(String(locationArray[0].id));
        } else {
          setLocationId('');
        }

      } catch (err) {
        if (err.name !== 'AbortError') {
          setLocationsError(
            err.message || 'Vaatluskohtade laadimine ebaõnnestus.'
          );

          setLocations([]);
        }

      } finally {
        if (!controller.signal.aborted) {
          setLocationsLoading(false);
        }
      }
    }

    fetchLocations();

    return () => controller.abort();

  }, [initialLocationId]);


  // --------------------------------------------------
  // Load ephemeris data
  // --------------------------------------------------

  useEffect(() => {
    const controller = new AbortController();

    async function fetchEphemeris() {

      // Wait until observer locations have loaded.

      if (observer === 'topocentric') {

        if (locationsLoading) {
          return;
        }

        if (locationsError) {
          setRecords([]);
          setLoading(false);
          setError(locationsError);
          return;
        }

        if (!locationId || locations.length === 0) {
          setRecords([]);
          setLoading(false);
          setError('Vali arvutamiseks vaatluskoht.');
          return;
        }
      }

      setLoading(true);
      setError('');

      // No timezone parameter is sent.
      // Python always returns UTC timestamps.

      const params = new URLSearchParams({
        start_year: String(startYear),
        end_year: String(endYear),
        body,
        step,
        observer,
      });

      if (observer === 'topocentric') {
        params.set('location_id', String(locationId));
      }

      try {
        const response = await fetch(
          `/wp-json/eas/v1/ephemeris?${params.toString()}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          let message =
            `API päring ebaõnnestus (${response.status})`;

          try {
            const errorData = await response.json();

            if (errorData.message) {
              message = errorData.message;
            }
          } catch (parseError) {
            // Keep the original error message.
          }

          throw new Error(message);
        }

        const data = await response.json();

        const resultArray = Array.isArray(data)
          ? data
          : data.results || data.data;

        if (!Array.isArray(resultArray)) {
          throw new Error('Ootamatu API vastus.');
        }

        setRecords(resultArray);

      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(
            err.message || 'Andmete laadimine ebaõnnestus.'
          );

          setRecords([]);
        }

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchEphemeris();

    return () => controller.abort();

  }, [
    startYear,
    endYear,
    body,
    step,
    observer,
    locationId,
    locations,
    locationsLoading,
    locationsError,
  ]);


  // --------------------------------------------------
  // Year navigation
  // --------------------------------------------------

  function shiftYears(delta) {

    const safeDelta =
      delta > 0
        ? Math.min(delta, MAX_YEAR - endYear)
        : Math.max(delta, MIN_YEAR - startYear);

    setStartYear((prev) => prev + safeDelta);
    setEndYear((prev) => prev + safeDelta);
  }


  function handleStartYearChange(e) {
    setStartYear(
      clamp(e.target.value, MIN_YEAR, endYear)
    );
  }


  function handleEndYearChange(e) {
    setEndYear(
      clamp(e.target.value, startYear, MAX_YEAR)
    );
  }


  // --------------------------------------------------
  // Prepare table data
  // --------------------------------------------------

  const tableRows = records.map((item, index) =>
    normalizeEphemerisRecord(item, index, tz)
  );

  const selectedLocation = locations.find(
    (location) => String(location.id) === String(locationId)
  );


  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <div className="eas-ephemeris">

      {/* Year and timezone controls */}

      <div className="eas-ephemeris__controls">

        <button
          type="button"
          className="eas-ephemeris__btn"
          title="10 aastat tagasi"
          aria-label="10 aastat tagasi"
          onClick={() => shiftYears(-10)}
        >
          &laquo;
        </button>

        <button
          type="button"
          className="eas-ephemeris__btn"
          title="1 aasta tagasi"
          aria-label="1 aasta tagasi"
          onClick={() => shiftYears(-1)}
        >
          &lsaquo;
        </button>

        <div className="eas-ephemeris__years">

          <span className="eas-ephemeris__label">
            Aastad:
          </span>

          <input
            type="number"
            className="eas-ephemeris__input"
            value={startYear}
            min={MIN_YEAR}
            max={endYear}
            step="1"
            aria-label="Algusaasta"
            onChange={handleStartYearChange}
          />

          <span className="eas-ephemeris__dash">
            &ndash;
          </span>

          <input
            type="number"
            className="eas-ephemeris__input"
            value={endYear}
            min={startYear}
            max={MAX_YEAR}
            step="1"
            aria-label="Lõppaasta"
            onChange={handleEndYearChange}
          />

        </div>

        <label className="eas-ephemeris__tz">

          <span className="eas-ephemeris__label">
            Kellaaeg:
          </span>

          <select
            className="eas-ephemeris__select"
            value={tz}
            onChange={(e) => setTz(e.target.value)}
          >
            <option value="loc">kohalik</option>
            <option value="utc">UTC</option>
          </select>

        </label>

        <button
          type="button"
          className="eas-ephemeris__btn"
          title="1 aasta edasi"
          aria-label="1 aasta edasi"
          onClick={() => shiftYears(1)}
        >
          &rsaquo;
        </button>

        <button
          type="button"
          className="eas-ephemeris__btn"
          title="10 aastat edasi"
          aria-label="10 aastat edasi"
          onClick={() => shiftYears(10)}
        >
          &raquo;
        </button>

      </div>


      {/* Calculation options */}

      <div className="eas-ephemeris__options">

        <label className="eas-ephemeris__option">

          <span className="eas-ephemeris__label">
            Taevakeha:
          </span>

          <select
            className="eas-ephemeris__select"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          >
            {BODIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

        </label>


        <label className="eas-ephemeris__option">

          <span className="eas-ephemeris__label">
            Samm:
          </span>

          <select
            className="eas-ephemeris__select"
            value={step}
            onChange={(e) => setStep(e.target.value)}
          >
            <option value="1h">1 tund</option>
            <option value="6h">6 tundi</option>
            <option value="12h">12 tundi</option>
            <option value="1d">1 päev</option>
            <option value="7d">7 päeva</option>
            <option value="30d">30 päeva</option>
          </select>

        </label>


        <label className="eas-ephemeris__option">

          <span className="eas-ephemeris__label">
            Vaatleja:
          </span>

          <select
            className="eas-ephemeris__select"
            value={observer}
            onChange={(e) => setObserver(e.target.value)}
          >
            <option value="geocentric">
              Geotsentriline
            </option>

            <option value="topocentric">
              Topotsentriline
            </option>
          </select>

        </label>

      </div>


      {/* Observer location */}

      {observer === 'topocentric' && (

        <div className="eas-ephemeris__location">

          <label className="eas-ephemeris__option">

            <span className="eas-ephemeris__label">
              Vaatluskoht:
            </span>

            <select
              className="eas-ephemeris__select"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              disabled={
                locationsLoading ||
                locations.length === 0
              }
            >

              {locationsLoading && (
                <option value="">
                  Laadin vaatluskohti...
                </option>
              )}

              {!locationsLoading && locations.length === 0 && (
                <option value="">
                  Vaatluskohti ei leitud
                </option>
              )}

              {locations.map((location) => (
                <option
                  key={location.id}
                  value={String(location.id)}
                >
                  {location.name}
                </option>
              ))}

            </select>

          </label>


          {selectedLocation && (
            <span className="eas-ephemeris__location-name">
              {selectedLocation.name}
            </span>
          )}


          {locationsLoading && (
            <p className="eas-ephemeris__loading">
              Vaatluskohtade laadimine...
            </p>
          )}


          {locationsError && (
            <p className="eas-ephemeris__error" role="alert">
              {locationsError}
            </p>
          )}

        </div>

      )}


      {/* Loading and errors */}

      {loading && (
        <p className="eas-ephemeris__loading">
          Andmete laadimine...
        </p>
      )}

      {error && (
        <p className="eas-ephemeris__error" role="alert">
          Andmete laadimine ebaõnnestus: {error}
        </p>
      )}


      {/* Ephemeris table */}

      <div className="eas-ephemeris__table-wrap">

        <table className="eas-ephemeris__table">

          <thead>
            <tr>

              <th className="eas-ephemeris__th">
                Aeg
              </th>

              {observer === 'geocentric' ? (
                <>
                  <th className="eas-ephemeris__th">
                    Otsetõus (°)
                  </th>

                  <th className="eas-ephemeris__th">
                    Kääne (°)
                  </th>

                  <th className="eas-ephemeris__th">
                    Kaugus (AU)
                  </th>

                  <th className="eas-ephemeris__th">
                    Tähtkuju
                  </th>
                </>
              ) : (
                <>
                  <th className="eas-ephemeris__th">
                    Asimuut (°)
                  </th>

                  <th className="eas-ephemeris__th">
                    Kõrgus (°)
                  </th>
                </>
              )}

            </tr>
          </thead>


          <tbody>

            {tableRows.length > 0 ? (

              tableRows.map((row) => (

                <tr
                  key={row.id}
                  className="eas-ephemeris__row"
                >

                  <td className="eas-ephemeris__cell">
                    <span className="datefield_normal">
                      {row.date}
                    </span>{' '}

                    <span className="timefield_normal">
                      {row.time}
                    </span>
                  </td>


                  {observer === 'geocentric' ? (
                    <>
                      <td className="eas-ephemeris__cell">
                        {formatNumber(
                          row.rightAscension,
                          1
                        )}
                      </td>

                      <td className="eas-ephemeris__cell">
                        {formatNumber(
                          row.declination,
                          1
                        )}
                      </td>

                      <td className="eas-ephemeris__cell">
                        {formatNumber(
                          row.distance,
                          1
                        )}
                      </td>

                      <td className="eas-ephemeris__cell">
                        {translateConstellation(row.constellation)}
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="eas-ephemeris__cell">
                        {formatNumber(
                          row.azimuth,
                          1
                        )}
                      </td>

                      <td className="eas-ephemeris__cell">
                        {formatNumber(
                          row.altitude,
                          1
                        )}
                      </td>
                    </>
                  )}

                </tr>

              ))

            ) : (

              !loading && !error && (

                <tr className="eas-ephemeris__row">

                  <td
                    colSpan={
                      observer === 'geocentric' ? 5 : 3
                    }
                    className="eas-ephemeris__cell"
                  >
                    Valitud ajavahemikus andmeid ei leitud.
                  </td>

                </tr>

              )

            )}

          </tbody>

        </table>

      </div>

    </div>
  );
}
