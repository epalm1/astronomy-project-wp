import { useState, useEffect } from '@wordpress/element';

const MIN_YEAR = 1800;
const MAX_YEAR = 2200;

const PLANETS = [
  { name: 'Marss', body: 'Mars' },
  { name: 'Merkuur', body: 'Mercury' },
  { name: 'Veenus', body: 'Venus' },
  { name: 'Maa', body: 'Earth' },
  { name: 'Jupiter', body: 'Jupiter' },
  { name: 'Saturn', body: 'Saturn' },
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

// Format a UTC timestamp into the selected timezone.
function formatEventTime(utcTime, timezone) {
  const date = new Date(utcTime);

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

// Vormindab kauguse (toetab numbreid ja stringe, nt "1,52 AU" või numbrilist väärtust)
function formatDistance(record) {
  const rawDistance =
    record.distance ??
    record.distance_au ??
    record.distance_km ??
    record.dist ??
    null;

  if (rawDistance === null || rawDistance === undefined || rawDistance === '') {
    return '-';
  }

  if (typeof rawDistance === 'number') {
    if (Number.isNaN(rawDistance)) {
      return '-';
    }
    return String(rawDistance).replace('.', ',');
  }

  return String(rawDistance).trim() || '-';
}

// Group API records by celestial body and apsis type.
function getApsisData(records, planet, timezone) {
  const planetRecords = records.filter(
    (record) => record.body_name === planet.body
  );

  const maxima = planetRecords
    .filter((record) => Number(record.type) === 1)
    .sort((a, b) => new Date(a.time) - new Date(b.time));

  const minima = planetRecords
    .filter((record) => Number(record.type) === 0)
    .sort((a, b) => new Date(a.time) - new Date(b.time));

  return {
    maxima: maxima.map((event) => ({
      id: event.id,
      ...formatEventTime(event.time, timezone),
      distance: formatDistance(event),
    })),
    minima: minima.map((event) => ({
      id: event.id,
      ...formatEventTime(event.time, timezone),
      distance: formatDistance(event),
    })),
  };
}

export default function ApsiididTable({
  initialStartYear = 2000,
  initialEndYear = 2020,
  initialTz = 'loc',
  initialSelectedPlanets = PLANETS.map((p) => p.body),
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

  // LISATUD: kasutaja valitud planeetide nimekiri (vaikimisi kõik planeedid)
  const [selectedPlanets, setSelectedPlanets] = useState(initialSelectedPlanets);

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const displayTimezone =
    tz === 'utc'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    const controller = new AbortController();

    async function fetchApsides() {
      setLoading(true);
      setError('');

      const params = new URLSearchParams({
        start_year: String(startYear),
        end_year: String(endYear),
        timezone: displayTimezone,
      });

      try {
        const response = await fetch(
          `/wp-json/eas/v1/apsides?${params.toString()}`,
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(
            `API request failed (${response.status})`
          );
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

    fetchApsides();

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
    <div className="eas-apsiidid">
      <div className="eas-apsiidid__controls">
        <button
          type="button"
          className="eas-apsiidid__btn"
          title="10 aastat tagasi"
          aria-label="10 aastat tagasi"
          onClick={() => shiftYears(-10)}
        >
          &laquo;
        </button>

        <button
          type="button"
          className="eas-apsiidid__btn"
          title="1 aasta tagasi"
          aria-label="1 aasta tagasi"
          onClick={() => shiftYears(-1)}
        >
          &lsaquo;
        </button>

        <div className="eas-apsiidid__years">
          <span className="eas-apsiidid__label">Aastad:</span>

          <input
            type="number"
            className="eas-apsiidid__input"
            value={startYear}
            min={MIN_YEAR}
            max={endYear}
            step="1"
            aria-label="Algusaasta"
            onChange={handleStartYearChange}
          />

          <span className="eas-apsiidid__dash">&ndash;</span>

          <input
            type="number"
            className="eas-apsiidid__input"
            value={endYear}
            min={startYear}
            max={MAX_YEAR}
            step="1"
            aria-label="Lõppaasta"
            onChange={handleEndYearChange}
          />
        </div>

        <label className="eas-apsiidid__tz">
          <span className="eas-apsiidid__label">Kellaaeg:</span>

          <select
            className="eas-apsiidid__select"
            value={tz}
            onChange={(e) => setTz(e.target.value)}
          >
            <option value="loc">kohalik</option>
            <option value="utc">UTC</option>
          </select>
        </label>

        <button
          type="button"
          className="eas-apsiidid__btn"
          title="1 aasta edasi"
          aria-label="1 aasta edasi"
          onClick={() => shiftYears(1)}
        >
          &rsaquo;
        </button>

        <button
          type="button"
          className="eas-apsiidid__btn"
          title="10 aastat edasi"
          aria-label="10 aastat edasi"
          onClick={() => shiftYears(10)}
        >
          &raquo;
        </button>
      </div>

      {/* LISATUD: planeetide filtri riba */}
      <div
        className="eas-apsiidid__filters"
        role="group"
        aria-label="Planeetide filter"
      >
        <div className="eas-apsiidid__filters-items">
          <span className="eas-apsiidid__label">Planeetide filter:</span>

          {PLANETS.map((planet) => {
            const checked = selectedPlanets.includes(planet.body);

            return (
              <label
                key={planet.body}
                className="eas-apsiidid__filter-item"
              >
                <input
                  type="checkbox"
                  className="eas-apsiidid__checkbox"
                  checked={checked}
                  onChange={() => handleTogglePlanet(planet.body)}
                />
                <span>{planet.name}</span>
              </label>
            );
          })}
        </div>

        <div className="eas-apsiidid__filters-actions">
          <button
            type="button"
            className="eas-apsiidid__filter-btn"
            onClick={handleSelectAllPlanets}
          >
            Kõik
          </button>

          <button
            type="button"
            className="eas-apsiidid__filter-btn"
            onClick={handleClearPlanets}
          >
            Tühjenda
          </button>
        </div>
      </div>

      {loading && (
        <p className="eas-apsiidid__loading">
          Andmete laadimine...
        </p>
      )}

      {error && (
        <p className="eas-apsiidid__error" role="alert">
          Andmete laadimine ebaõnnestus: {error}
        </p>
      )}

      <div className="eas-apsiidid__table-wrap">
        <table className="eas-apsiidid__table">
          <thead>
            <tr>
              <th className="eas-apsiidid__th eas-apsiidid__th--planet">Planeet</th>
              <th className="eas-apsiidid__th">Maksimum</th>
              <th className="eas-apsiidid__th">Maksimum kaugus</th>
              <th className="eas-apsiidid__th">Miinimum</th>
              <th className="eas-apsiidid__th">Miinimum kaugus</th>
            </tr>
          </thead>

          <tbody>
            {visiblePlanets.length > 0 ? (
              visiblePlanets.map((planet) => {
                const data = getApsisData(
                  records,
                  planet,
                  displayTimezone
                );

                return (
                  <tr
                    key={planet.body}
                    className="eas-apsiidid__row"
                  >
                    <th className="eas-apsiidid__planet">
                      {planet.name}
                    </th>

                    {/* MAKSIMUM */}
                    <td className="eas-apsiidid__cell">
                      {data.maxima.length > 0 ? (
                        data.maxima.map((event) => (
                          <div
                            key={event.id}
                            className="eas-apsiidid__event"
                          >
                            <span className="datefield_normal">
                              {event.date}
                            </span>{' '}
                            <span className="timefield_normal">
                              {event.time}
                            </span>
                          </div>
                        ))
                      ) : (
                        <span className="datefield_normal">-</span>
                      )}
                    </td>

                    {/* MAKSIMUM KAUGUS */}
                    <td className="eas-apsiidid__cell">
                      {data.maxima.length > 0 ? (
                        data.maxima.map((event) => (
                          <div
                            key={`${event.id}-max-dist`}
                            className="eas-apsiidid__event"
                          >
                            <span className="datefield_normal">
                              {event.distance}
                            </span>
                          </div>
                        ))
                      ) : (
                        <span className="datefield_normal">-</span>
                      )}
                    </td>

                    {/* MIINIMUM */}
                    <td className="eas-apsiidid__cell">
                      {data.minima.length > 0 ? (
                        data.minima.map((event) => (
                          <div
                            key={event.id}
                            className="eas-apsiidid__event"
                          >
                            <span className="datefield_normal">
                              {event.date}
                            </span>{' '}
                            <span className="timefield_normal">
                              {event.time}
                            </span>
                          </div>
                        ))
                      ) : (
                        <span className="datefield_normal">-</span>
                      )}
                    </td>

                    {/* MIINIMUM KAUGUS */}
                    <td className="eas-apsiidid__cell">
                      {data.minima.length > 0 ? (
                        data.minima.map((event) => (
                          <div
                            key={`${event.id}-min-dist`}
                            className="eas-apsiidid__event"
                          >
                            <span className="datefield_normal">
                              {event.distance}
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
              <tr className="eas-apsiidid__row">
                <td colSpan="5" className="eas-apsiidid__cell">
                  Vali vähemalt üks planeet, et apsiide kuvada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}