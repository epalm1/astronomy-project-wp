
import { useState, useEffect } from '@wordpress/element';

const BODY_OPTIONS = [
  { value: 'sun', label: 'Päike' },
  { value: 'moon', label: 'Kuu' },
  { value: 'mercury', label: 'Merkuur' },
  { value: 'venus', label: 'Veenus' },
  { value: 'mars', label: 'Marss' },
  { value: 'jupiter', label: 'Jupiter' },
  { value: 'saturn', label: 'Saturn' },
  { value: 'uranus', label: 'Uraan' },
  { value: 'neptune', label: 'Neptuun' },
];

// Kuupäev kohalikus ajavööndis YYYY-MM-DD kujul.
function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

// Kuupäeva nihutamine UTC alusel, vältimaks DST probleeme.
function shiftDate(dateString, delta) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);

  return date.toISOString().slice(0, 10);
}

// Kuupäeva vormindamine eestikeelselt.
function formatDate(dateString) {
  if (!dateString) {
    return '-';
  }

  const date = new Date(`${dateString}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return dateString;
  }

  return new Intl.DateTimeFormat('et-EE', {
    timeZone: 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

// UTC ajatemplist kellaaja vormindamine valitud ajavööndis.
function formatEventTime(utcTime, timezone) {
  if (!utcTime) {
    return '-';
  }

  const normalizedUtc =
    typeof utcTime === 'string' &&
    !utcTime.endsWith('Z') &&
    !utcTime.includes('+')
      ? `${utcTime}Z`
      : utcTime;

  const date = new Date(normalizedUtc);

  if (Number.isNaN(date.getTime())) {
    return '-';
  }

  return new Intl.DateTimeFormat('et-EE', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

// Mitme tõusu või loojangu vormindamine.
function formatEventList(events, timezone) {
  if (!Array.isArray(events) || events.length === 0) {
    return '-';
  }

  return events
    .map((event) => formatEventTime(event, timezone))
    .join(', ');
}

// API vastuse normaliseerimine tabeli jaoks.
function normalizeRecord(item, index, timezone) {
  const rise = item.rise ?? item.rises ?? [];
  const set = item.set ?? item.sets ?? [];
  const meridian = item.meridian ?? item.transit ?? null;

  return {
    id: `${item.date || 'date'}-${index}`,
    date: formatDate(item.date),
    rise: formatEventList(rise, timezone),
    meridian: formatEventTime(meridian, timezone),
    set: formatEventList(set, timezone),
  };
}

export default function TousudLoojangudMeridiaan({
  initialBody = 'sun',
  initialStartDate = getLocalDateString(),
  initialEndDate = getLocalDateString(),
  initialTz = 'loc',
  initialLatitude = 58.38,
  initialLongitude = 26.73,
  initialHeight = 35,
}) {
  const [body, setBody] = useState(initialBody);

  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);

  const [tz, setTz] = useState(initialTz);

  const [latitude, setLatitude] = useState(String(initialLatitude));
  const [longitude, setLongitude] = useState(String(initialLongitude));
  const [height, setHeight] = useState(String(initialHeight));

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const displayTimezone =
    tz === 'utc'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    const controller = new AbortController();

    async function fetchEvents() {
      setLoading(true);
      setError('');

      const params = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        height: String(Number(height) / 1000),
        body,
        start_date: startDate,
        end_date: endDate,
        pressure: '101',
        temperature: '10',
      });

      try {
        const response = await fetch(
          `/wp-json/eas/v1/risesetmeridian?${params.toString()}`,
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          let message = `API päring ebaõnnestus (${response.status})`;

          try {
            const errorData = await response.json();

            if (errorData.message) {
              message = errorData.message;
            }
          } catch {
            // Kui vastus ei ole JSON, kasutame üldist veateadet.
          }

          throw new Error(message);
        }

        const data = await response.json();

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

    // Kontroll enne päringu tegemist.
    if (
      !startDate ||
      !endDate ||
      startDate > endDate ||
      latitude === '' ||
      longitude === '' ||
      height === ''
    ) {
      setRecords([]);
      setLoading(false);
      return;
    }

    fetchEvents();

    return () => controller.abort();
  }, [
    body,
    startDate,
    endDate,
    tz,
    displayTimezone,
    latitude,
    longitude,
    height,
  ]);

  // Nihutab kuupäevavahemikku.
  function shiftDates(delta) {
    setStartDate((prev) => shiftDate(prev, delta));
    setEndDate((prev) => shiftDate(prev, delta));
  }

  // Alguskuupäeva muutmine.
  function handleStartDateChange(e) {
    const next = e.target.value;

    if (!next) {
      return;
    }

    setStartDate(next);

    if (next > endDate) {
      setEndDate(next);
    }
  }

  // Lõppkuupäeva muutmine.
  function handleEndDateChange(e) {
    const next = e.target.value;

    if (!next) {
      return;
    }

    setEndDate(next);

    if (next < startDate) {
      setStartDate(next);
    }
  }

  const tableRows = records.map((item, index) =>
    normalizeRecord(item, index, displayTimezone)
  );

  return (
    <div className="eas-risesetmeridian">

      {/* Juhtribad */}
      <div className="eas-risesetmeridian__controls">

        <button
          type="button"
          className="eas-risesetmeridian__btn"
          title="Eelmine päev"
          aria-label="Eelmine päev"
          onClick={() => shiftDates(-1)}
        >
          &lsaquo;
        </button>

        <div className="eas-risesetmeridian__dates">
          <label className="eas-risesetmeridian__date-control">
            <span className="eas-risesetmeridian__label">Alates:</span>
            <input
              type="date"
              className="eas-risesetmeridian__input"
              value={startDate}
              onChange={handleStartDateChange}
              aria-label="Alguskuupäev"
            />
          </label>

          <label className="eas-risesetmeridian__date-control">
            <span className="eas-risesetmeridian__label">Kuni:</span>
            <input
              type="date"
              className="eas-risesetmeridian__input"
              value={endDate}
              onChange={handleEndDateChange}
              aria-label="Lõppkuupäev"
            />
          </label>
        </div>

        <button
          type="button"
          className="eas-risesetmeridian__btn"
          title="Järgmine päev"
          aria-label="Järgmine päev"
          onClick={() => shiftDates(1)}
        >
          &rsaquo;
        </button>

        <button
          type="button"
          className="eas-risesetmeridian__btn"
          title="Tänane päev"
          aria-label="Tänane päev"
          onClick={() => {
            const today = getLocalDateString();
            setStartDate(today);
            setEndDate(today);
          }}
        >
          Täna
        </button>

        <label className="eas-risesetmeridian__tz">
          <span className="eas-risesetmeridian__label">Kellaaeg:</span>
          <select
            className="eas-risesetmeridian__select"
            value={tz}
            onChange={(e) => setTz(e.target.value)}
          >
            <option value="loc">kohalik</option>
            <option value="utc">UTC</option>
          </select>
        </label>
      </div>

      {/* Astronoomilise objekti valik */}
      <div className="eas-risesetmeridian__settings">

        <label className="eas-risesetmeridian__field">
          <span className="eas-risesetmeridian__label">Taevakeha:</span>
          <select
            className="eas-risesetmeridian__select"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          >
            {BODY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="eas-risesetmeridian__field">
          <span className="eas-risesetmeridian__label">Laius (°):</span>
          <input
            type="number"
            step="any"
            className="eas-risesetmeridian__input"
            value={latitude}
            onChange={(e) => setLatitude(e.target.value)}
            aria-label="Geograafiline laius"
          />
        </label>

        <label className="eas-risesetmeridian__field">
          <span className="eas-risesetmeridian__label">Pikkus (°):</span>
          <input
            type="number"
            step="any"
            className="eas-risesetmeridian__input"
            value={longitude}
            onChange={(e) => setLongitude(e.target.value)}
            aria-label="Geograafiline pikkus"
          />
        </label>

        <label className="eas-risesetmeridian__field">
          <span className="eas-risesetmeridian__label">Kõrgus (m):</span>
          <input
            type="number"
            step="any"
            className="eas-risesetmeridian__input"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            aria-label="Vaatleja kõrgus merepinnast meetrites"
          />
        </label>

      </div>

      {/* Laadimise ja vea olek */}
      {loading && (
        <p className="eas-risesetmeridian__loading">
          Andmete laadimine...
        </p>
      )}

      {error && (
        <p className="eas-risesetmeridian__error" role="alert">
          Andmete laadimine ebaõnnestus: {error}
        </p>
      )}

      {/* Tabel */}
      <div className="eas-risesetmeridian__table-wrap">
        <table className="eas-risesetmeridian__table">
          <thead>
            <tr>
              <th className="eas-risesetmeridian__th">
                Kuupäev
              </th>
              <th className="eas-risesetmeridian__th">
                Tõus
              </th>
              <th className="eas-risesetmeridian__th">
                Meridiaan
              </th>
              <th className="eas-risesetmeridian__th">
                Loojang
              </th>
            </tr>
          </thead>

          <tbody>
            {tableRows.length > 0 ? (
              tableRows.map((row) => (
                <tr
                  key={row.id}
                  className="eas-risesetmeridian__row"
                >
                  <th className="eas-risesetmeridian__date">
                    <span className="datefield_normal">
                      {row.date}
                    </span>
                  </th>

                  <td className="eas-risesetmeridian__cell">
                    <span className="timefield_normal">
                      {row.rise}
                    </span>
                  </td>

                  <td className="eas-risesetmeridian__cell">
                    <span className="timefield_normal">
                      {row.meridian}
                    </span>
                  </td>

                  <td className="eas-risesetmeridian__cell">
                    <span className="timefield_normal">
                      {row.set}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              !loading && (
                <tr className="eas-risesetmeridian__row">
                  <td
                    colSpan="4"
                    className="eas-risesetmeridian__cell"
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
