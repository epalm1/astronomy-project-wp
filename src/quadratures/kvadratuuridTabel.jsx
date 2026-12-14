import { useState, useEffect } from '@wordpress/element';

const MIN_YEAR = 1900;
const MAX_YEAR = 2199;

const PLANET_NAMES_ET = {
  Mercury: 'Merkuur',
  Venus: 'Veenus',
  Earth: 'Maa',
  Mars: 'Marss',
  Jupiter: 'Jupiter',
  Saturn: 'Saturn',
  Uranus: 'Uraan',
  Neptune: 'Neptuun',
  Pluto: 'Pluuto',
};

function clamp(value, min, max) {
  const num = Number(value);

  if (Number.isNaN(num)) {
    return min;
  }

  return Math.min(Math.max(num, min), max);
}

function formatEventTime(utcTime, timezone) {
  if (!utcTime) {
    return {
      date: '-',
      time: '',
    };
  }

  // Tagame, et UTC ajatempel tõlgendatakse alati UTC-na (ka siis, kui 'Z' lõpust puudub)
  const normalizedUtc =
    typeof utcTime === 'string' && !utcTime.endsWith('Z') && !utcTime.includes('+')
      ? `${utcTime}Z`
      : utcTime;

  const date = new Date(normalizedUtc);

  if (Number.isNaN(date.getTime())) {
    return {
      date: '-',
      time: '',
    };
  }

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

// LISATUD: normaliseerib API kirjed, et andmebaasi tiimikaaslasel oleks lihtne oma välju külge haakida
// (toetab nii vana camelCase kuju kui ka apsiidide API snake_case kuju)
function normalizeQuadratureRecord(item, index, timezone) {
  const originalPlanet =
    item.planetName || item.planet_name || item.body_name || '-';

  const planet = PLANET_NAMES_ET[originalPlanet] || originalPlanet;
  const rawAngle = item.phaseAngle ?? item.phase_angle ?? item.angle ?? item.type ?? '-';

const angle =
  Number(rawAngle) === 90
    ? 'ida'
    : Number(rawAngle) === 270
      ? 'lääne'
      : rawAngle;
  const formattedTime = formatEventTime(item.time || item.event_time, timezone);

  return {
    id: item.id ?? `${planet}-${angle}-${index}`,
    planet,
    angle,
    date: formattedTime.date,
    time: formattedTime.time,
  };
}

export default function QuadraturesTable({
  initialStartYear = 2020,
  initialEndYear = 2026,
  initialTz = 'loc',
}) {
  const safeInitialStart = clamp(initialStartYear, MIN_YEAR, MAX_YEAR);

  const [startYear, setStartYear] = useState(safeInitialStart);
  const [endYear, setEndYear] = useState(
    clamp(initialEndYear, safeInitialStart, MAX_YEAR)
  );

  const [tz, setTz] = useState(initialTz);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const displayTimezone =
    tz === 'utc'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    const controller = new AbortController();

    async function fetchQuadratures() {
      setLoading(true);
      setError('');

      const params = new URLSearchParams({
        start_year: String(startYear),
        end_year: String(endYear),
        timezone: displayTimezone,
      });

      try {
        const response = await fetch(
          `/wp-json/eas/v1/quadratures?${params.toString()}`,
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(`API päring ebaõnnestus (${response.status})`);
        }

        const data = await response.json();

        // LISATUD: kontrollime, et server tagastaks massiivi (kaitseb vigase JSON-vastuse eest)
        if (!Array.isArray(data)) {
          throw new Error('Ootamatu API vastus.');
        }

        setRecords(data);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Andmete laadimine ebaõnnestus.');
          setRecords([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchQuadratures();

    return () => controller.abort();
  }, [startYear, endYear, displayTimezone]);

  function shiftYears(delta) {
    const safeDelta =
      delta > 0
        ? Math.min(delta, MAX_YEAR - endYear)
        : Math.max(delta, MIN_YEAR - startYear);

    setStartYear((prev) => prev + safeDelta);
    setEndYear((prev) => prev + safeDelta);
  }

  //eraldi käitlejad algus- ja lõppaasta muutmiseks koos clamp() kontrolliga
  function handleStartYearChange(e) {
    const nextStart = clamp(e.target.value, MIN_YEAR, endYear);
    setStartYear(nextStart);
  }

  function handleEndYearChange(e) {
    const nextEnd = clamp(e.target.value, startYear, MAX_YEAR);
    setEndYear(nextEnd);
  }

  // MUUDETUD: vormindame read uue normalizeQuadratureRecord() funktsiooniga
  const tableRows = records.map((item, index) =>
    normalizeQuadratureRecord(item, index, displayTimezone)
  );

  return (
    <div className="eas-kvadratuurid">
      <div className="eas-kvadratuurid__controls">
        <button
          type="button"
          className="eas-kvadratuurid__btn"
          title="10 aastat tagasi"
          aria-label="10 aastat tagasi"
          onClick={() => shiftYears(-10)}
        >
          &laquo;
        </button>

        <button
          type="button"
          className="eas-kvadratuurid__btn"
          title="1 aasta tagasi"
          aria-label="1 aasta tagasi"
          onClick={() => shiftYears(-1)}
        >
          &lsaquo;
        </button>

        <div className="eas-kvadratuurid__years">
          <span className="eas-kvadratuurid__label">Aastad:</span>

          <input
            type="number"
            className="eas-kvadratuurid__input"
            value={startYear}
            min={MIN_YEAR}
            max={endYear}
            step="1"
            aria-label="Algusaasta"
            onChange={handleStartYearChange}
          />

          <span className="eas-kvadratuurid__dash">&ndash;</span>

          <input
            type="number"
            className="eas-kvadratuurid__input"
            value={endYear}
            min={startYear}
            max={MAX_YEAR}
            step="1"
            aria-label="Lõppaasta"
            onChange={handleEndYearChange}
          />
        </div>

        <label className="eas-kvadratuurid__tz">
          <span className="eas-kvadratuurid__label">Kellaaeg:</span>

          <select
            className="eas-kvadratuurid__select"
            value={tz}
            onChange={(e) => setTz(e.target.value)}
          >
            <option value="loc">kohalik</option>
            <option value="utc">UTC</option>
          </select>
        </label>

        <button
          type="button"
          className="eas-kvadratuurid__btn"
          title="1 aasta edasi"
          aria-label="1 aasta edasi"
          onClick={() => shiftYears(1)}
        >
          &rsaquo;
        </button>

        <button
          type="button"
          className="eas-kvadratuurid__btn"
          title="10 aastat edasi"
          aria-label="10 aastat edasi"
          onClick={() => shiftYears(10)}
        >
          &raquo;
        </button>
      </div>

      {loading && (
        <p className="eas-kvadratuurid__loading">
          Andmete laadimine...
        </p>
      )}

      {error && (
        <p className="eas-kvadratuurid__error" role="alert">
          Andmete laadimine ebaõnnestus: {error}
        </p>
      )}

      <div className="eas-kvadratuurid__table-wrap">
        <table className="eas-kvadratuurid__table">
          <thead>
            <tr>
              <th className="eas-kvadratuurid__th eas-kvadratuurid__th--planet">
                Planeet
              </th>
              <th className="eas-kvadratuurid__th">Kvadratuur</th>
              <th className="eas-kvadratuurid__th">Kuupäev</th>
            </tr>
          </thead>

          <tbody>
            {tableRows.length > 0 ? (
              tableRows.map((row) => (
                <tr key={row.id} className="eas-kvadratuurid__row">
                  <th className="eas-kvadratuurid__planet">{row.planet}</th>
                  <td className="eas-kvadratuurid__cell">{row.angle}</td>
                  <td className="eas-kvadratuurid__cell">
                    <span className="datefield_normal">{row.date}</span>{' '}
                    {row.time && (
                      <span className="timefield_normal">{row.time}</span>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              // LISATUD: tühi olek juhuks, kui valitud aastate kohta pole andmeid või API pole veel ühendatud
              !loading && (
                <tr className="eas-kvadratuurid__row">
                  <td colSpan="3" className="eas-kvadratuurid__cell">
                    Valitud ajavahemikus kvadratuure ei leitud.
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