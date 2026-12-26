import { useState, useEffect } from '@wordpress/element';

// LISATUD: aastate piirangud, et sisestatud aastad püsiksid mõistlikus vahemikus
const MIN_YEAR = 1800;
const MAX_YEAR = 2200;

// LISATUD: elongatsioonides esinevad siseplaneedid (võti = kanooniline nimi, silt = eestikeelne nimi)
const PLANET_OPTIONS = [
  { key: 'Mercury', label: 'Merkuur' },
  { key: 'Venus', label: 'Veenus' },
];

const PLANET_NAMES_ET = {
  Mercury: 'Merkuur',
  Merkuur: 'Merkuur',
  Venus: 'Veenus',
  Veenus: 'Veenus',
};

const ESTONIAN_TO_KEY = {
  merkuur: 'Mercury',
  veenus: 'Venus',
};

// LISATUD: abifunktsioon aastaarvu hoidmiseks vahemikus [min, max]
function clamp(value, min, max) {
  const num = Number(value);

  if (Number.isNaN(num)) {
    return min;
  }

  return Math.min(Math.max(num, min), max);
}

function normalizePlanetKey(rawPlanet) {
  if (!rawPlanet) {
    return '';
  }

  const trimmed = String(rawPlanet).trim();
  const lower = trimmed.toLowerCase();

  if (ESTONIAN_TO_KEY[lower]) {
    return ESTONIAN_TO_KEY[lower];
  }

  const matchedOption = PLANET_OPTIONS.find(
    (p) => p.key.toLowerCase() === lower
  );

  return matchedOption ? matchedOption.key : trimmed;
}

// Format a UTC timestamp into the selected timezone (nagu apsiididTabel.jsx-is).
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

// LISATUD: vormindab elongatsiooni nurga (nt "18,5" või säilitab teksti, kui on juba vormindatud)
function formatElongationValue(rawValue) {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return '-';
  }

  const str = String(rawValue).trim();
  const num = Number(str.replace(',', '.'));
  if (!Number.isNaN(num)) {
    return `${String(num).replace('.', ',')}`;
  }

  return str;
}

// LISATUD: normaliseerib elongatsioonide kirjed, et andmebaasi tiimikaaslasel oleks lihtne oma välju külge haakida
function normalizeElongationRecord(item, index, timezone) {
  const originalPlanet =
    item.body_name ||
    item.planet_name ||
    item.planetName ||
    item.planet ||
    '-';

  const planetKey = normalizePlanetKey(originalPlanet);
  const planet = PLANET_NAMES_ET[originalPlanet] || originalPlanet;

  const formattedTime = formatEventTime(
    item.time || item.event_time || item.start_time || item.date,
    timezone
  );

  const rawElongation =
    item.elongation ??
    item.elongation_angle ??
    item.elongationAngle ??
    item.angle ??
    item.phaseAngle ??
    item.phase_angle ??
    null;

  return {
    id:
      item.id ??
      `${planetKey}-${formattedTime.date}-${formattedTime.time}-${index}`,
    planetKey,
    planet,
    date: formattedTime.date,
    time: formattedTime.time,
    elongation: formatElongationValue(rawElongation),
  };
}

// MUUDETUD: komponent nimetatud ElongatsioonidTable-iks ja vaikimisi vahemik seatud 2020–2026
export default function ElongatsioonidTable({
  initialStartYear = 2020,
  initialEndYear = 2026,
  initialTz = 'loc',
  initialSelectedPlanets = PLANET_OPTIONS.map((p) => p.key),
}) {
  const safeInitialStart = clamp(initialStartYear, MIN_YEAR, MAX_YEAR);

  const [startYear, setStartYear] = useState(safeInitialStart);
  const [endYear, setEndYear] = useState(
    clamp(initialEndYear, safeInitialStart, MAX_YEAR)
  );
  const [tz, setTz] = useState(initialTz);

  // LISATUD: kasutaja valitud planeetide nimekiri (vaikimisi kõik elongatsioonide planeedid)
  const [selectedPlanets, setSelectedPlanets] = useState(initialSelectedPlanets);

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Use the browser's timezone when Local is selected.
  const displayTimezone =
    tz === 'utc'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    const controller = new AbortController();

    async function fetchElongations() {
      setLoading(true);
      setError('');

      const params = new URLSearchParams({
        start_year: String(startYear),
        end_year: String(endYear),
        timezone: displayTimezone,
      });

      try {
        // MUUDETUD: REST API endpoint elongatsioonide jaoks
        const response = await fetch(
          `/wp-json/eas/v1/elongations?${params.toString()}`,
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
          setError(err.message || 'Andmete laadimine ebaõnnestus.');
          setRecords([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchElongations();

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

  // LISATUD: ühe planeedi sisse-/väljalülitamine
  function handleTogglePlanet(planetKey) {
    setSelectedPlanets((prev) =>
      prev.includes(planetKey)
        ? prev.filter((item) => item !== planetKey)
        : [...prev, planetKey]
    );
  }

  // LISATUD: kõik planeedid / valik tühjaks
  function handleSelectAllPlanets() {
    setSelectedPlanets(PLANET_OPTIONS.map((p) => p.key));
  }

  function handleClearPlanets() {
    setSelectedPlanets([]);
  }

  const normalizedRows = records.map((item, index) =>
    normalizeElongationRecord(item, index, displayTimezone)
  );

  // MUUDETUD: filtreerime read valitud planeetide järgi
  const tableRows = normalizedRows.filter((row) =>
    selectedPlanets.includes(row.planetKey)
  );

  const hasAnyPlanetSelected = selectedPlanets.length > 0;

  return (
    // MUUDETUD: ühtlustatud CSS klassinimed (.eas-elongatsioonid)
    <div className="eas-elongatsioonid">
      <div className="eas-elongatsioonid__controls">
        <button
          type="button"
          className="eas-elongatsioonid__btn"
          title="10 aastat tagasi"
          aria-label="10 aastat tagasi"
          onClick={() => shiftYears(-10)}
        >
          &laquo;
        </button>

        <button
          type="button"
          className="eas-elongatsioonid__btn"
          title="1 aasta tagasi"
          aria-label="1 aasta tagasi"
          onClick={() => shiftYears(-1)}
        >
          &lsaquo;
        </button>

      <div className="eas-elongatsioonid__center">
        <div className="eas-elongatsioonid__years">
          <span className="eas-elongatsioonid__label">Aastad:</span>

          <input
            type="number"
            className="eas-elongatsioonid__input"
            value={startYear}
            min={MIN_YEAR}
            max={endYear}
            step="1"
            aria-label="Algusaasta"
            onChange={handleStartYearChange}
          />

          <span className="eas-elongatsioonid__dash">&ndash;</span>

          <input
            type="number"
            className="eas-elongatsioonid__input"
            value={endYear}
            min={startYear}
            max={MAX_YEAR}
            step="1"
            aria-label="Lõppaasta"
            onChange={handleEndYearChange}
          />
        </div>

        <label className="eas-elongatsioonid__tz">
          <span className="eas-elongatsioonid__label">Kellaaeg:</span>

          <select
            className="eas-elongatsioonid__select"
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
          className="eas-elongatsioonid__btn"
          title="1 aasta edasi"
          aria-label="1 aasta edasi"
          onClick={() => shiftYears(1)}
        >
          &rsaquo;
        </button>

        <button
          type="button"
          className="eas-elongatsioonid__btn"
          title="10 aastat edasi"
          aria-label="10 aastat edasi"
          onClick={() => shiftYears(10)}
        >
          &raquo;
        </button>
      </div>

      {/* LISATUD: planeetide filtri riba */}
      <div
        className="eas-elongatsioonid__filters"
        role="group"
        aria-label="Planeetide filter"
      >
        <div className="eas-elongatsioonid__filters-items">
          <span className="eas-elongatsioonid__label">Planeetide filter:</span>

          {PLANET_OPTIONS.map((planet) => {
            const checked = selectedPlanets.includes(planet.key);

            return (
              <label
                key={planet.key}
                className="eas-elongatsioonid__filter-item"
              >
                <input
                  type="checkbox"
                  className="eas-elongatsioonid__checkbox"
                  checked={checked}
                  onChange={() => handleTogglePlanet(planet.key)}
                />
                <span>{planet.label}</span>
              </label>
            );
          })}
        </div>

        <div className="eas-elongatsioonid__filters-actions">
          <button
            type="button"
            className="eas-elongatsioonid__filter-btn"
            onClick={handleSelectAllPlanets}
          >
            Kõik
          </button>

          <button
            type="button"
            className="eas-elongatsioonid__filter-btn"
            onClick={handleClearPlanets}
          >
            Tühjenda
          </button>
        </div>
      </div>

      {loading && (
        <p className="eas-elongatsioonid__loading">
          Andmete laadimine...
        </p>
      )}

      {error && (
        <p className="eas-elongatsioonid__error" role="alert">
          Andmete laadimine ebaõnnestus: {error}
        </p>
      )}

      <div className="eas-elongatsioonid__table-wrap">
        <table className="eas-elongatsioonid__table">
          <thead>
            {/* MUUDETUD: veerud Planeet, Kuupäev ja Elongatsioon */}
            <tr>
              <th className="eas-elongatsioonid__th eas-elongatsioonid__th--planet">
                Planeet
              </th>
              <th className="eas-elongatsioonid__th">Kuupäev</th>
              <th className="eas-elongatsioonid__th">Elongatsioon (kraadid)</th>
            </tr>
          </thead>

          <tbody>
            {tableRows.length > 0 ? (
              tableRows.map((row) => (
                <tr key={row.id} className="eas-elongatsioonid__row">
                  <th className="eas-elongatsioonid__planet">{row.planet}</th>
                  <td className="eas-elongatsioonid__cell">
                    <span className="datefield_normal">{row.date}</span>{' '}
                    {row.time && (
                      <span className="timefield_normal">{row.time}</span>
                    )}
                  </td>
                  <td className="eas-elongatsioonid__cell">
                    <span className="datefield_normal">{row.elongation}</span>
                  </td>
                </tr>
              ))
            ) : (
              // LISATUD: teade juhuks, kui valitud vahemikus või filtris andmeid pole
              !loading && (
                <tr className="eas-elongatsioonid__row">
                  <td colSpan="3" className="eas-elongatsioonid__cell">
                    {hasAnyPlanetSelected
                      ? 'Valitud ajavahemikus elongatsioone ei leitud.'
                      : 'Vali vähemalt üks planeet, et elongatsioone kuvada.'}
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