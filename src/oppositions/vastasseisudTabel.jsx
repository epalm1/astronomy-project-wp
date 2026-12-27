import { useState, useEffect } from '@wordpress/element';

const MIN_YEAR = 1800;
const MAX_YEAR = 2200;

// Vastasseisu planeedid (välisplaneedid)
const PLANETS = [
  { name: 'Marss', body: 'Mars' },
  { name: 'Saturn', body: 'Saturn' },
  { name: 'Jupiter', body: 'Jupiter' },
  { name: 'Uraan', body: 'Uranus' },
  { name: 'Neptuun', body: 'Neptune' },
];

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

  // tagab, et ilma 'Z' või '+' märgita ajatempel tõlgendatakse UTC-na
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

// vormindab faasinurga (nt "0,3" või tagastab "-" kui väärtus puudub)
function formatPhaseAngle(rawAngle) {
  if (rawAngle === null || rawAngle === undefined || rawAngle === '') {
    return '-';
  }

  const str = String(rawAngle).trim();
  const num = Number(str.replace(',', '.'));
  if (!Number.isNaN(num)) {
    return `${num.toFixed(1).replace('.', ',')}`;
  }

  return str;
}

// vormindab heleduse (nt "0,2" või tagastab "-" kui väärtus puudub)
function formatMagnitude(rawMag) {
  if (rawMag === null || rawMag === undefined || rawMag === '') {
    return '-';
  }

  const str = String(rawMag).trim();
  const num = Number(str.replace(',', '.'));
  if (!Number.isNaN(num)) {
    return `${num.toFixed(1).replace('.', ',')}`;
  }

  return str;
}

// koondab ühe planeedi vastasseisude kirjed ja normaliseerib väljad API vastusest
function getOppositionEvents(records, planet, timezone) {
  const planetBodyLower = planet.body.toLowerCase();
  const planetNameLower = planet.name.toLowerCase();

  return records
    .filter((record) => {
      const recordBody = String(record.body_name || '').toLowerCase();

      return (
        recordBody === planetBodyLower ||
        recordBody === planetNameLower
      );
    })
    .sort(
      (a, b) =>
        new Date(a.time_UTC) - new Date(b.time_UTC)
    )
    .map((event, index) => {
      const formattedTime = formatEventTime(
        event.time_UTC,
        timezone
      );

      return {
        id: event.id ?? `${planet.body}-${index}`,
        ...formattedTime,
        angle: formatPhaseAngle(event.phase_angle),
        magnitude: formatMagnitude(event.magnitude),
      };
    });
}

export default function VastasseisudTable({
  initialStartYear = new Date().getFullYear(),
  initialEndYear = new Date().getFullYear() + 5,
  initialTz = 'loc',
  initialSelectedPlanets = PLANETS.map((p) => p.body),
}) {
  const safeInitialStart = clamp(initialStartYear, MIN_YEAR, MAX_YEAR);

  const [startYear, setStartYear] = useState(safeInitialStart);
  const [endYear, setEndYear] = useState(
    clamp(initialEndYear, safeInitialStart, MAX_YEAR)
  );
  const [tz, setTz] = useState(initialTz);

  // LISATUD: kasutaja valitud planeetide nimekiri (vaikimisi kõik vastasseisu planeedid)
  const [selectedPlanets, setSelectedPlanets] = useState(initialSelectedPlanets);

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const displayTimezone =
    tz === 'utc'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;

  // Fetch oppositions whenever years or timezone change.
  useEffect(() => {
    const normalizedStart = Number(startYear);
    const normalizedEnd = Number(endYear);

    if (
      Number.isNaN(normalizedStart) ||
      Number.isNaN(normalizedEnd) ||
      normalizedStart < MIN_YEAR ||
      normalizedEnd > MAX_YEAR ||
      normalizedStart > normalizedEnd
    ) {
      setRecords([]);
      setLoading(false);
      setError('');
      return;
    }

    const controller = new AbortController();

    async function fetchOppositions() {
      setLoading(true);
      setError('');

      const params = new URLSearchParams({
        start_year: String(normalizedStart),
        end_year: String(normalizedEnd),
        timezone: displayTimezone,
      });

      try {
        const response = await fetch(
          `/wp-json/eas/v1/oppositions?${params.toString()}`,
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(`API request failed (${response.status})`);
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error('Unexpected API response.');
        }

        setRecords(data);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Data loading failed.');
          setRecords([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchOppositions();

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

  function handleStartYearChange(e) {
    const nextStart = clamp(e.target.value, MIN_YEAR, endYear);
    setStartYear(nextStart);
  }

  function handleEndYearChange(e) {
    const nextEnd = clamp(e.target.value, startYear, MAX_YEAR);
    setEndYear(nextEnd);
  }

  // LISATUD: ühe planeedi sisse-/väljalülitamine
  function handleTogglePlanet(planetBody) {
    setSelectedPlanets((prev) =>
      prev.includes(planetBody)
        ? prev.filter((item) => item !== planetBody)
        : [...prev, planetBody]
    );
  }

  // LISATUD: kõik planeedid / valik tühjaks
  function handleSelectAllPlanets() {
    setSelectedPlanets(PLANETS.map((p) => p.body));
  }

  function handleClearPlanets() {
    setSelectedPlanets([]);
  }

  const visiblePlanets = PLANETS.filter((planet) =>
    selectedPlanets.includes(planet.body)
  );

  return (
    <div className="eas-vastasseisud">
      <div className="eas-vastasseisud__controls">
        <button
          type="button"
          className="eas-vastasseisud__btn"
          title="10 aastat tagasi"
          aria-label="10 aastat tagasi"
          onClick={() => shiftYears(-10)}
        >
          &laquo;
        </button>

        <button
          type="button"
          className="eas-vastasseisud__btn"
          title="1 aasta tagasi"
          aria-label="1 aasta tagasi"
          onClick={() => shiftYears(-1)}
        >
          &lsaquo;
        </button>

      <div className="eas-vastasseisud__center">
        <div className="eas-vastasseisud__years">
          <span className="eas-vastasseisud__label">Aastad:</span>

          <input
            type="number"
            className="eas-vastasseisud__input"
            value={startYear}
            min={MIN_YEAR}
            max={endYear}
            step="1"
            aria-label="Algusaasta"
            onChange={handleStartYearChange}
          />

          <span className="eas-vastasseisud__dash">&ndash;</span>

          <input
            type="number"
            className="eas-vastasseisud__input"
            value={endYear}
            min={startYear}
            max={MAX_YEAR}
            step="1"
            aria-label="Lõppaasta"
            onChange={handleEndYearChange}
          />
        </div>

        <label className="eas-vastasseisud__tz">
          <span className="eas-vastasseisud__label">Kellaaeg:</span>

          <select
            className="eas-vastasseisud__select"
            value={tz}
            onChange={(e) => setTz(e.target.value)}
          >
            <option value="loc">kohalik</option>
            <option value="utc">UTC</option>
          </select>
        </label>
      </div>

        <button
          type="button"
          className="eas-vastasseisud__btn"
          title="1 aasta edasi"
          aria-label="1 aasta edasi"
          onClick={() => shiftYears(1)}
        >
          &rsaquo;
        </button>

        <button
          type="button"
          className="eas-vastasseisud__btn"
          title="10 aastat edasi"
          aria-label="10 aastat edasi"
          onClick={() => shiftYears(10)}
        >
          &raquo;
        </button>
      </div>

      {/* LISATUD: planeetide filtri riba */}
      <div
        className="eas-vastasseisud__filters"
        role="group"
        aria-label="Planeetide filter"
      >
        <div className="eas-vastasseisud__filters-items">
          <span className="eas-vastasseisud__label">Planeetide filter:</span>

          {PLANETS.map((planet) => {
            const checked = selectedPlanets.includes(planet.body);

            return (
              <label
                key={planet.body}
                className="eas-vastasseisud__filter-item"
              >
                <input
                  type="checkbox"
                  className="eas-vastasseisud__checkbox"
                  checked={checked}
                  onChange={() => handleTogglePlanet(planet.body)}
                />
                <span>{planet.name}</span>
              </label>
            );
          })}
        </div>

        <div className="eas-vastasseisud__filters-actions">
          <button
            type="button"
            className="eas-vastasseisud__filter-btn"
            onClick={handleSelectAllPlanets}
          >
            Kõik
          </button>

          <button
            type="button"
            className="eas-vastasseisud__filter-btn"
            onClick={handleClearPlanets}
          >
            Tühjenda
          </button>
        </div>
      </div>

      {loading && (
        <p className="eas-vastasseisud__loading">
          Andmete laadimine...
        </p>
      )}

      {error && (
        <p className="eas-vastasseisud__error" role="alert">
          Andmete laadimine ebaõnnestus: {error}
        </p>
      )}

      <div className="eas-vastasseisud__table-wrap">
        <table className="eas-vastasseisud__table">
          <thead>
            <tr>
              <th className="eas-vastasseisud__th eas-vastasseisud__th--planet">
                Planeet
              </th>
              <th className="eas-vastasseisud__th">Aeg</th>
              <th className="eas-vastasseisud__th">Faasinurk (kraadid)</th>
              <th className="eas-vastasseisud__th">Heledus (mag)</th>
            </tr>
          </thead>

          <tbody>
            {visiblePlanets.length > 0 ? (
              visiblePlanets.map((planet) => {
                const events = getOppositionEvents(
                  records,
                  planet,
                  displayTimezone
                );

                return (
                  <tr
                    key={planet.body}
                    className="eas-vastasseisud__row"
                  >
                    <th className="eas-vastasseisud__planet">
                      {planet.name}
                    </th>

                    {/* AEG */}
                    <td className="eas-vastasseisud__cell">
                      {events.length > 0 ? (
                        events.map((event) => (
                          <div
                            key={`${event.id}-time`}
                            className="eas-vastasseisud__event"
                          >
                            <span className="datefield_normal">
                              {event.date}
                            </span>{' '}
                            {event.time && (
                              <span className="timefield_normal">
                                {event.time}
                              </span>
                            )}
                          </div>
                        ))
                      ) : (
                        <span className="datefield_normal">-</span>
                      )}
                    </td>

                    {/* FAASINURK */}
                    <td className="eas-vastasseisud__cell">
                      {events.length > 0 ? (
                        events.map((event) => (
                          <div
                            key={`${event.id}-angle`}
                            className="eas-vastasseisud__event"
                          >
                            <span className="datefield_normal">
                              {event.angle}
                            </span>
                          </div>
                        ))
                      ) : (
                        <span className="datefield_normal">-</span>
                      )}
                    </td>

                    {/* HELEDUS */}
                    <td className="eas-vastasseisud__cell">
                      {events.length > 0 ? (
                        events.map((event) => (
                          <div
                            key={`${event.id}-mag`}
                            className="eas-vastasseisud__event"
                          >
                            <span className="datefield_normal">
                              {event.magnitude}
                            </span>
                          </div>
                        ))
                      ) : (
                        <span className="datefield_normal">-</span>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr className="eas-vastasseisud__row">
                <td colSpan="4" className="eas-vastasseisud__cell">
                  Vali vähemalt üks planeet, et vastasseise kuvada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}