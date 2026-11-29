import { useState, useEffect } from '@wordpress/element';

// LISATUD: aastate piirangud, et sisestatud väärtused püsiksid mõistlikus vahemikus
const MIN_YEAR = 1900;
const MAX_YEAR = 2199;

// LISATUD: abifunktsioon aastaarvu hoidmiseks vahemikus [min, max]
function clamp(value, min, max) {
  const num = Number(value);

  if (Number.isNaN(num)) {
    return min;
  }

  return Math.min(Math.max(num, min), max);
}

// MUUDETUD: asendasime vana toLocaleString() loogika formatEventTime() funktsiooniga,
// et kuupäev ja kellaaeg kuvataks ühtlaselt (.datefield_normal ja .timefield_normal)
function formatEventTime(utcTime, timezone) {
  if (!utcTime) {
    return {
      date: '-',
      time: '',
    };
  }

  // LISATUD: tagab, et ajatempel ilma 'Z' või '+' tähiseta tõlgendatakse UTC-na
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

// LISATUD: vormindab protsendiväärtuse (nt "85%" või säilitab olemasoleva teksti)
function formatPercent(rawPercent) {
  if (rawPercent === null || rawPercent === undefined || rawPercent === '') {
    return '-';
  }

  const str = String(rawPercent).trim();
  return str.includes('%') ? str : `${str}%`;
}

// LISATUD: normaliseerib varjutuste kirjed, et andmebaasi tiimikaaslasel oleks lihtne oma välju külge haakida
function normalizeEclipseRecord(item, index, timezone) {
  const eclipseType =
    item.eclipse ||
    item.eclipse_type ||
    item.eclipseType ||
    item.type_name ||
    item.name ||
    '-';

  const startFormatted = formatEventTime(
    item.start || item.start_time || item.startTime,
    timezone
  );
  const peakFormatted = formatEventTime(
    item.peak || item.peak_time || item.peakTime,
    timezone
  );
  const endFormatted = formatEventTime(
    item.end || item.end_time || item.endTime,
    timezone
  );

  const duration =
    item.dur ||
    item.duration ||
    item.kestus ||
    '-';

  const location =
    item.loc ||
    item.location ||
    item.asukoht ||
    '-';

  const percent = formatPercent(
    item.percent ??
      item.visibility_percent ??
      item.visibilityPercent ??
      item.magnitude ??
      null
  );

  return {
    id:
      item.id ??
      `${eclipseType}-${startFormatted.date}-${peakFormatted.date}-${index}`,
    eclipseType,
    start: startFormatted,
    peak: peakFormatted,
    end: endFormatted,
    duration,
    location,
    percent,
  };
}

// MUUDETUD: nimetasime komponendi ümber VarjutusedTable-iks ja lisasime vaikimisi prop-id
export default function VarjutusedTable({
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

  // MUUDETUD: 'data' -> 'records' ja error-i algväärtus tühjaks sõneks
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // LISATUD: valitud ajavööndi arvutamine (toetab nii 'utc' kui ka 'UTC')
  const displayTimezone =
    String(tz).toLowerCase() === 'utc'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    // LISATUD: väldime vigase vahemiku korral asjatut päringut
    if (Number(startYear) > Number(endYear)) {
      return;
    }

    const controller = new AbortController();

    async function fetchEclipses() {
      setLoading(true);
      setError('');

      // MUUDETUD: päringu parameetrid snake_case kujule (start_year, end_year, timezone)
      const params = new URLSearchParams({
        start_year: String(startYear),
        end_year: String(endYear),
        timezone: displayTimezone,
      });

      try {
        // MUUDETUD: asendasime localhost:8080 aadressi WordPressi REST API endpointiga
        const response = await fetch(
          `/wp-json/eas/v1/eclipses?${params.toString()}`,
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(`API päring ebaõnnestus (${response.status})`);
        }

        const data = await response.json();

        // LISATUD: kontroll, et vastus oleks massiiv
        if (!Array.isArray(data)) {
          throw new Error('Ootamatu API vastus.');
        }

        setRecords(data);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Varjutuste laadimine ebaõnnestus.');
          setRecords([]);
        }
      } finally {
        // LISATUD: loading olek lähtestatakse vaid siis, kui päringut ei katkestatud
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchEclipses();

    return () => controller.abort();
  }, [startYear, endYear, displayTimezone]);

  // MUUDETUD: aastate nihutamisele lisatud MIN_YEAR ja MAX_YEAR piirid
  function shiftYears(delta) {
    const safeDelta =
      delta > 0
        ? Math.min(delta, MAX_YEAR - endYear)
        : Math.max(delta, MIN_YEAR - startYear);

    setStartYear((prev) => prev + safeDelta);
    setEndYear((prev) => prev + safeDelta);
  }

  // LISATUD: algusaasta muutmise käitleja koos clamp() kontrolliga
  function handleStartYearChange(e) {
    const nextStart = clamp(e.target.value, MIN_YEAR, endYear);
    setStartYear(nextStart);
  }

  // LISATUD: lõppaasta muutmise käitleja koos clamp() kontrolliga
  function handleEndYearChange(e) {
    const nextEnd = clamp(e.target.value, startYear, MAX_YEAR);
    setEndYear(nextEnd);
  }

  // MUUDETUD: ridade vormindamine normalizeEclipseRecord() abil
  const tableRows = records.map((item, index) =>
    normalizeEclipseRecord(item, index, displayTimezone)
  );

  return (
    // MUUDETUD: ühtlustatud CSS klassinimed (.eas-varjutused)
    <div className="eas-varjutused">
      {/* MUUDETUD: asendasime välise DateFilterHeader komponendi sisseehitatud juhtribaga */}
      <div className="eas-varjutused__controls">
        <button
          type="button"
          className="eas-varjutused__btn"
          title="10 aastat tagasi"
          aria-label="10 aastat tagasi"
          onClick={() => shiftYears(-10)}
        >
          &laquo;
        </button>

        <button
          type="button"
          className="eas-varjutused__btn"
          title="1 aasta tagasi"
          aria-label="1 aasta tagasi"
          onClick={() => shiftYears(-1)}
        >
          &lsaquo;
        </button>

        <div className="eas-varjutused__years">
          <span className="eas-varjutused__label">Aastad:</span>

          <input
            type="number"
            className="eas-varjutused__input"
            value={startYear}
            min={MIN_YEAR}
            max={endYear}
            step="1"
            aria-label="Algusaasta"
            onChange={handleStartYearChange}
          />

          <span className="eas-varjutused__dash">&ndash;</span>

          <input
            type="number"
            className="eas-varjutused__input"
            value={endYear}
            min={startYear}
            max={MAX_YEAR}
            step="1"
            aria-label="Lõppaasta"
            onChange={handleEndYearChange}
          />
        </div>

        <label className="eas-varjutused__tz">
          <span className="eas-varjutused__label">Kellaaeg:</span>

          <select
            className="eas-varjutused__select"
            value={tz}
            onChange={(e) => setTz(e.target.value)}
          >
            <option value="loc">kohalik</option>
            <option value="utc">UTC</option>
          </select>
        </label>

        <button
          type="button"
          className="eas-varjutused__btn"
          title="1 aasta edasi"
          aria-label="1 aasta edasi"
          onClick={() => shiftYears(1)}
        >
          &rsaquo;
        </button>

        <button
          type="button"
          className="eas-varjutused__btn"
          title="10 aastat edasi"
          aria-label="10 aastat edasi"
          onClick={() => shiftYears(10)}
        >
          &raquo;
        </button>
      </div>

      {loading && (
        <p className="eas-varjutused__loading">
          Andmete laadimine...
        </p>
      )}

      {error && (
        <p className="eas-varjutused__error" role="alert">
          Andmete laadimine ebaõnnestus: {error}
        </p>
      )}

      {/* MUUDETUD: asendasime välise DataTable komponendi natiivse HTML tabeliga (7 veergu) */}
      <div className="eas-varjutused__table-wrap">
        <table className="eas-varjutused__table">
          <thead>
            <tr>
              <th className="eas-varjutused__th eas-varjutused__th--planet">
                Varjutuse tüüp
              </th>
              <th className="eas-varjutused__th">Algus</th>
              <th className="eas-varjutused__th">Tipp</th>
              <th className="eas-varjutused__th">Lõpp</th>
              <th className="eas-varjutused__th">Kestus</th>
              <th className="eas-varjutused__th">Asukoht</th>
              <th className="eas-varjutused__th">Nähtavuse protsent</th>
            </tr>
          </thead>

          <tbody>
            {tableRows.length > 0 ? (
              tableRows.map((row) => (
                <tr key={row.id} className="eas-varjutused__row">
                  <th className="eas-varjutused__planet">
                    {row.eclipseType}
                  </th>

                  <td className="eas-varjutused__cell">
                    <span className="datefield_normal">{row.start.date}</span>{' '}
                    {row.start.time && (
                      <span className="timefield_normal">{row.start.time}</span>
                    )}
                  </td>

                  <td className="eas-varjutused__cell">
                    <span className="datefield_normal">{row.peak.date}</span>{' '}
                    {row.peak.time && (
                      <span className="timefield_normal">{row.peak.time}</span>
                    )}
                  </td>

                  <td className="eas-varjutused__cell">
                    <span className="datefield_normal">{row.end.date}</span>{' '}
                    {row.end.time && (
                      <span className="timefield_normal">{row.end.time}</span>
                    )}
                  </td>

                  <td className="eas-varjutused__cell">
                    <span className="datefield_normal">{row.duration}</span>
                  </td>

                  <td className="eas-varjutused__cell">
                    <span className="datefield_normal">{row.location}</span>
                  </td>

                  <td className="eas-varjutused__cell">
                    <span className="datefield_normal">{row.percent}</span>
                  </td>
                </tr>
              ))
            ) : (
              // LISATUD: teade juhuks, kui valitud vahemikus andmeid pole (colSpan="7" kõigi veergude ulatuses)
              !loading && (
                <tr className="eas-varjutused__row">
                  <td colSpan="7" className="eas-varjutused__cell">
                    Valitud ajavahemikus varjutusi ei leitud.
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