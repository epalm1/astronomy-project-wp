import { useState, useEffect } from '@wordpress/element';

// aastate piirangud
const MIN_YEAR = 1900;
const MAX_YEAR = 2199;

// abifunktsioon aastaarvu hoidmiseks vahemikus [min, max]
function clamp(value, min, max) {
  const num = Number(value);

  if (Number.isNaN(num)) {
    return min;
  }

  return Math.min(Math.max(num, min), max);
}

// et kuupäev ja kellaaeg kuvataks ühtlaselt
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

// MUUDETUD: toetab kahte planeeti (Planeet 1 ja Planeet 2) ning algus- ja lõppkuupäeva
function normalizeConjunctionRecord(item, index, timezone) {
  const planet1 =
    item.planet1 ||
    item.planet_1 ||
    item.body1 ||
    item.body_1 ||
    item.body_name ||
    item.planet_name ||
    item.planetName ||
    item.planet ||
    '-';

  const planet2 =
    item.planet2 ||
    item.planet_2 ||
    item.body2 ||
    item.body_2 ||
    item.target_body ||
    item.second_body ||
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
      `${planet1}-${planet2}-${formattedStart.date}-${formattedEnd.date}-${index}`,
    planet1,
    planet2,
    startDate: formattedStart.date,
    startTime: formattedStart.time,
    endDate: formattedEnd.date,
    endTime: formattedEnd.time,
  };
}

export default function KonjunktsioonidTable({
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

  // valitud ajavööndi arvutamine
  const displayTimezone =
    tz === 'utc'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    const controller = new AbortController();

    async function fetchConjunctions() {
      setLoading(true);
      setError('');

      const params = new URLSearchParams({
        start_year: String(startYear),
        end_year: String(endYear),
        timezone: displayTimezone,
      });

      try {
        const response = await fetch(
          `/wp-json/eas/v1/conjunctions?${params.toString()}`,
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

    fetchConjunctions();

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
    normalizeConjunctionRecord(item, index, displayTimezone)
  );

  return (
    <div className="eas-konjunktsioonid">
      <div className="eas-konjunktsioonid__controls">
        <button
          type="button"
          className="eas-konjunktsioonid__btn"
          title="10 aastat tagasi"
          aria-label="10 aastat tagasi"
          onClick={() => shiftYears(-10)}
        >
          &laquo;
        </button>

        <button
          type="button"
          className="eas-konjunktsioonid__btn"
          title="1 aasta tagasi"
          aria-label="1 aasta tagasi"
          onClick={() => shiftYears(-1)}
        >
          &lsaquo;
        </button>

        <div className="eas-konjunktsioonid__years">
          <span className="eas-konjunktsioonid__label">Aastad:</span>

          <input
            type="number"
            className="eas-konjunktsioonid__input"
            value={startYear}
            min={MIN_YEAR}
            max={endYear}
            step="1"
            aria-label="Algusaasta"
            onChange={handleStartYearChange}
          />

          <span className="eas-konjunktsioonid__dash">&ndash;</span>

          <input
            type="number"
            className="eas-konjunktsioonid__input"
            value={endYear}
            min={startYear}
            max={MAX_YEAR}
            step="1"
            aria-label="Lõppaasta"
            onChange={handleEndYearChange}
          />
        </div>

        <label className="eas-konjunktsioonid__tz">
          <span className="eas-konjunktsioonid__label">Kellaaeg:</span>

          <select
            className="eas-konjunktsioonid__select"
            value={tz}
            onChange={(e) => setTz(e.target.value)}
          >
            <option value="loc">kohalik</option>
            <option value="utc">UTC</option>
          </select>
        </label>

        <button
          type="button"
          className="eas-konjunktsioonid__btn"
          title="1 aasta edasi"
          aria-label="1 aasta edasi"
          onClick={() => shiftYears(1)}
        >
          &rsaquo;
        </button>

        <button
          type="button"
          className="eas-konjunktsioonid__btn"
          title="10 aastat edasi"
          aria-label="10 aastat edasi"
          onClick={() => shiftYears(10)}
        >
          &raquo;
        </button>
      </div>

      {loading && (
        <p className="eas-konjunktsioonid__loading">
          Andmete laadimine...
        </p>
      )}

      {error && (
        <p className="eas-konjunktsioonid__error" role="alert">
          Andmete laadimine ebaõnnestus: {error}
        </p>
      )}

      <div className="eas-konjunktsioonid__table-wrap">
        <table className="eas-konjunktsioonid__table">
          <thead>
            {/* MUUDETUD: neli veergu: Planeet 1, Planeet 2, Alguskuupäev, Lõppkuupäev */}
            <tr>
              <th className="eas-konjunktsioonid__th eas-konjunktsioonid__th--planet">
                Planeet 1
              </th>
              <th className="eas-konjunktsioonid__th eas-konjunktsioonid__th--planet">
                Planeet 2
              </th>
              <th className="eas-konjunktsioonid__th">Alguskuupäev</th>
              <th className="eas-konjunktsioonid__th">Lõppkuupäev</th>
            </tr>
          </thead>

          <tbody>
            {tableRows.length > 0 ? (
              tableRows.map((row) => (
                <tr key={row.id} className="eas-konjunktsioonid__row">
                  <th className="eas-konjunktsioonid__planet">
                    {row.planet1}
                  </th>
                  <td className="eas-konjunktsioonid__cell">
                    {row.planet2}
                  </td>
                  <td className="eas-konjunktsioonid__cell">
                    <span className="datefield_normal">{row.startDate}</span>{' '}
                    {row.startTime && (
                      <span className="timefield_normal">{row.startTime}</span>
                    )}
                  </td>
                  <td className="eas-konjunktsioonid__cell">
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
                <tr className="eas-konjunktsioonid__row">
                  <td colSpan="4" className="eas-konjunktsioonid__cell">
                    Valitud ajavahemikus konjunktsioone ei leitud.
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