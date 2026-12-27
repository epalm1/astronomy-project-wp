import { useState, useEffect } from '@wordpress/element';

// aastate piirangud
const MIN_YEAR = 1800;
const MAX_YEAR = 2200;

// abifunktsioon aastaarvu hoidmiseks vahemikus [min, max]
function clamp(value, min, max) {
  const num = Number(value);

  if (Number.isNaN(num)) {
    return min;
  }

  return Math.min(Math.max(num, min), max);
}

// et kuupäev ja kellaaeg kuvataks ühtlaselt (nagu apsiididTabel.jsx-is)
function formatEventTime(utcTime, timezone) {
  if (!utcTime) {
    return {
      date: '-',
      time: '',
    };
  }

  // tagab, et ajatempel ilma 'Z' või '+' tähiseta tõlgendatakse UTC-na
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

// LISATUD: normaliseerib konstellatsiooni kirje, et andmebaasi tiimikaaslasel oleks lihtne oma välju külge haakida
function normalizeConstellationRecord(item, index, timezone) {
  const constellation =
    item.constellation ||
    item.constellation_name ||
    item.constellationName ||
    item.name ||
    item.body_name ||
    '-';

  const rawStart =
    item.start_time ||
    item.startTime ||
    item.start_date ||
    item.startDate ||
    item.time ||
    item.event_time;

  const rawEnd =
    item.end_time ||
    item.endTime ||
    item.end_date ||
    item.endDate ||
    null;

  const formattedStart = formatEventTime(rawStart, timezone);
  const formattedEnd = formatEventTime(rawEnd, timezone);

  return {
    id:
      item.id ??
      `${constellation}-${formattedStart.date}-${formattedEnd.date}-${index}`,
    constellation,
    startDate: formattedStart.date,
    startTime: formattedStart.time,
    endDate: formattedEnd.date,
    endTime: formattedEnd.time,
  };
}

// MUUDETUD: komponent nimetatud KonstellatsioonidTable-iks ja vaikimisi vahemik seatud 2020–2026
export default function KonstellatsioonidTable({
  initialStartYear = new Date().getFullYear(),
  initialEndYear = new Date().getFullYear() + 5,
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

  // valitud ajavööndi arvutamine
  const displayTimezone =
    tz === 'utc'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    const controller = new AbortController();

    async function fetchConstellations() {
      setLoading(true);
      setError('');

      const params = new URLSearchParams({
        start_year: String(startYear),
        end_year: String(endYear),
        timezone: displayTimezone,
      });

      try {
        // MUUDETUD: REST API endpoint konstellatsioonide jaoks
        const response = await fetch(
          `/wp-json/eas/v1/constellations?${params.toString()}`,
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(`API päring ebaõnnestus (${response.status})`);
        }

        const data = await response.json();

        // kontroll, et vastus oleks massiiv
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

    fetchConstellations();

    return () => controller.abort();
  }, [startYear, endYear, displayTimezone]);

  // aastate nihutamisele lisatud MIN_YEAR ja MAX_YEAR piirid
  function shiftYears(delta) {
    const safeDelta =
      delta > 0
        ? Math.min(delta, MAX_YEAR - endYear)
        : Math.max(delta, MIN_YEAR - startYear);

    setStartYear((prev) => prev + safeDelta);
    setEndYear((prev) => prev + safeDelta);
  }

  // algusaasta muutmise käitleja koos clamp() kontrolliga
  function handleStartYearChange(e) {
    const nextStart = clamp(e.target.value, MIN_YEAR, endYear);
    setStartYear(nextStart);
  }

  // lõppaasta muutmise käitleja koos clamp() kontrolliga
  function handleEndYearChange(e) {
    const nextEnd = clamp(e.target.value, startYear, MAX_YEAR);
    setEndYear(nextEnd);
  }

  const tableRows = records.map((item, index) =>
    normalizeConstellationRecord(item, index, displayTimezone)
  );

  return (
    // MUUDETUD: ühtlustatud CSS klassinimed (.eas-konstellatsioonid)
    <div className="eas-konstellatsioonid">
      <div className="eas-konstellatsioonid__controls">
        <button
          type="button"
          className="eas-konstellatsioonid__btn"
          title="10 aastat tagasi"
          aria-label="10 aastat tagasi"
          onClick={() => shiftYears(-10)}
        >
          &laquo;
        </button>

        <button
          type="button"
          className="eas-konstellatsioonid__btn"
          title="1 aasta tagasi"
          aria-label="1 aasta tagasi"
          onClick={() => shiftYears(-1)}
        >
          &lsaquo;
        </button>

        <div className="eas-konstellatsioonid__years">
          <span className="eas-konstellatsioonid__label">Aastad:</span>

          <input
            type="number"
            className="eas-konstellatsioonid__input"
            value={startYear}
            min={MIN_YEAR}
            max={endYear}
            step="1"
            aria-label="Algusaasta"
            onChange={handleStartYearChange}
          />

          <span className="eas-konstellatsioonid__dash">&ndash;</span>

          <input
            type="number"
            className="eas-konstellatsioonid__input"
            value={endYear}
            min={startYear}
            max={MAX_YEAR}
            step="1"
            aria-label="Lõppaasta"
            onChange={handleEndYearChange}
          />
        </div>

        <label className="eas-konstellatsioonid__tz">
          <span className="eas-konstellatsioonid__label">Kellaaeg:</span>

          <select
            className="eas-konstellatsioonid__select"
            value={tz}
            onChange={(e) => setTz(e.target.value)}
          >
            <option value="loc">kohalik</option>
            <option value="utc">UTC</option>
          </select>
        </label>

        <button
          type="button"
          className="eas-konstellatsioonid__btn"
          title="1 aasta edasi"
          aria-label="1 aasta edasi"
          onClick={() => shiftYears(1)}
        >
          &rsaquo;
        </button>

        <button
          type="button"
          className="eas-konstellatsioonid__btn"
          title="10 aastat edasi"
          aria-label="10 aastat edasi"
          onClick={() => shiftYears(10)}
        >
          &raquo;
        </button>
      </div>

      {loading && (
        <p className="eas-konstellatsioonid__loading">
          Andmete laadimine...
        </p>
      )}

      {error && (
        <p className="eas-konstellatsioonid__error" role="alert">
          Andmete laadimine ebaõnnestus: {error}
        </p>
      )}

      <div className="eas-konstellatsioonid__table-wrap">
        <table className="eas-konstellatsioonid__table">
          <thead>
            {/* MUUDETUD: kolm veergu: Konstellatsioon, Alguskuupäev, Lõppkuupäev */}
            <tr>
              <th className="eas-konstellatsioonid__th eas-konstellatsioonid__th--planet">
                Konstellatsioon
              </th>
              <th className="eas-konstellatsioonid__th">Alguskuupäev</th>
              <th className="eas-konstellatsioonid__th">Lõppkuupäev</th>
            </tr>
          </thead>

          <tbody>
            {tableRows.length > 0 ? (
              tableRows.map((row) => (
                <tr key={row.id} className="eas-konstellatsioonid__row">
                  <th className="eas-konstellatsioonid__planet">
                    {row.constellation}
                  </th>
                  <td className="eas-konstellatsioonid__cell">
                    <span className="datefield_normal">{row.startDate}</span>{' '}
                    {row.startTime && (
                      <span className="timefield_normal">{row.startTime}</span>
                    )}
                  </td>
                  <td className="eas-konstellatsioonid__cell">
                    <span className="datefield_normal">{row.endDate}</span>{' '}
                    {row.endTime && (
                      <span className="timefield_normal">{row.endTime}</span>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              // teade juhuks, kui valitud vahemikus andmeid pole
              !loading && (
                <tr className="eas-konstellatsioonid__row">
                  <td colSpan="3" className="eas-konstellatsioonid__cell">
                    Valitud ajavahemikus konstellatsioone ei leitud.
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