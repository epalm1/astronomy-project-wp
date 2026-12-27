// MUUDETUD: kasutame WordPressi standardset '@wordpress/element' teeki ja eemaldasime vanad Vite'i/DataTable impordid
import { useState, useEffect } from '@wordpress/element';

// LISATUD: aastate piirangud, et sisestatud väärtused püsiksid mõistlikus vahemikus
const MIN_YEAR = 1800;
const MAX_YEAR = 2200;
const MAX_YEAR_RANGE = 5;

// LISATUD: retrograadis esinevad planeedid (võti = kanooniline nimi, silt = eestikeelne nimi)
const PLANET_OPTIONS = [
  { key: 'Mercury', label: 'Merkuur' },
  { key: 'Venus', label: 'Veenus' },
  { key: 'Mars', label: 'Marss' },
  { key: 'Jupiter', label: 'Jupiter' },
  { key: 'Saturn', label: 'Saturn' },
  { key: 'Uranus', label: 'Uraan' },
  { key: 'Neptune', label: 'Neptuun' },
];

const PLANET_NAMES_ET = {
  Mercury: 'Merkuur',
  Merkuur: 'Merkuur',
  Venus: 'Veenus',
  Veenus: 'Veenus',
  Earth: 'Maa',
  Maa: 'Maa',
  Mars: 'Marss',
  Marss: 'Marss',
  Jupiter: 'Jupiter',
  Saturn: 'Saturn',
  Uranus: 'Uraan',
  Uraan: 'Uraan',
  Neptune: 'Neptuun',
  Neptuun: 'Neptuun',
};

const ESTONIAN_TO_KEY = {
  merkuur: 'Mercury',
  veenus: 'Venus',
  maa: 'Earth',
  marss: 'Mars',
  jupiter: 'Jupiter',
  saturn: 'Saturn',
  uraan: 'Uranus',
  neptuun: 'Neptune',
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

// MUUDETUD: asendasime vana toLocaleString() loogika formatEventTime() funktsiooniga,
// et kuupäev ja kellaaeg kuvataks ühtlaselt (.datefield_normal ja .timefield_normal)
function formatEventTime(utcTime, timezone) {
  if (!utcTime) {
    return {
      date: '-',
      time: '',
    };
  }

  // LISATUD: tagab, et ilma 'Z' või '+' märgita ajatempel tõlgendatakse UTC-na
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

// arvutab kestuse korrektselt (h tunnid ja min minutid) ning toetab ka algus-/lõpuaja vahet või valmis kestuse välja
function formatDuration(item, rawStart, rawEnd) {
  if (item.duration || item.dur || item.kestus) {
    return String(item.duration || item.dur || item.kestus);
  }

  let totalSeconds = null;

  if (item.duration_seconds != null && item.duration_seconds !== '') {
    const parsedSeconds = Number(item.duration_seconds);
    if (!Number.isNaN(parsedSeconds) && parsedSeconds >= 0) {
      totalSeconds = parsedSeconds;
    }
  } else if (rawStart && rawEnd) {
    const startMs = new Date(rawStart).getTime();
    const endMs = new Date(rawEnd).getTime();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
      totalSeconds = Math.floor((endMs - startMs) / 1000);
    }
  }

  if (totalSeconds == null) {
    return '-';
  }

  // LISATUD: arvutame täistunnid ja ülejäävad minutid
  const totalMinutes = Math.round(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours} h ${minutes} min`;
}

// MUUDETUD: normaliseerib retrograadide kirjed ning toetab algus- ja lõppkuupäeva välju,
// et andmebaasi tiimikaaslasel oleks lihtne oma andmed külge haakida
function normalizeRetrogradeRecord(item, index, timezone) {
  const originalPlanet =
    item.body_name ||
    item.planet_name ||
    item.planetName ||
    item.planet ||
    '-';

  const planetKey = normalizePlanetKey(originalPlanet);
  const planet = PLANET_NAMES_ET[originalPlanet] || originalPlanet;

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
  const duration = formatDuration(item, rawStart, rawEnd);

  return {
    id:
      item.id ??
      `${planetKey}-${formattedStart.date}-${formattedEnd.date}-${index}`,
    planetKey,
    planet,
    startDate: formattedStart.date,
    startTime: formattedStart.time,
    endDate: formattedEnd.date,
    endTime: formattedEnd.time,
    duration,
  };
}

// MUUDETUD: nimetasime komponendi ümber RetrograadidTable-iks ja lisasime vaikimisi prop-id
export default function RetrograadidTable({
  initialStartYear = new Date().getFullYear(),
  initialEndYear = new Date().getFullYear() + 5,
  initialTz = 'loc',
  initialSelectedPlanets = PLANET_OPTIONS.map((p) => p.key),
}) {
  const safeInitialStart = clamp(initialStartYear, MIN_YEAR, MAX_YEAR);

  const [startYear, setStartYear] = useState(safeInitialStart);
  const [endYear, setEndYear] = useState(
    clamp(initialEndYear, safeInitialStart, MAX_YEAR)
  );
  // MUUDETUD: 'local' asemel 'loc', et ajavööndi valik ühtiks ülejäänud tabelitega ('loc' / 'utc')
  const [tz, setTz] = useState(initialTz);

  // LISATUD: kasutaja valitud planeetide nimekiri (vaikimisi kõik retrograadi planeedid)
  const [selectedPlanets, setSelectedPlanets] = useState(initialSelectedPlanets);

  // MUUDETUD: 'data' -> 'records' ja error-i algväärtus tühjaks sõneks
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // LISATUD: kuvatava ajavööndi määramine
  const displayTimezone =
    tz === 'utc'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;

  
useEffect(() => {
  const controller = new AbortController();

  const timeout = setTimeout(async () => {

    async function fetchRetrogrades() {
      setLoading(true);
      setError('');

      const params = new URLSearchParams({
        start_year: String(startYear),
        end_year: String(endYear),
        timezone: displayTimezone,
      });

      try {
        const response = await fetch(
          `/wp-json/eas/v1/retrogrades?${params.toString()}`,
          {
            signal: controller.signal,
          }
        );

        if (response.status === 503) {
          await new Promise(resolve => setTimeout(resolve, 3000));

          if (controller.signal.aborted) return;

          const retryResponse = await fetch(
            `/wp-json/eas/v1/retrogrades?${params.toString()}`,
            {
              signal: controller.signal,
            }
          );

          if (!retryResponse.ok) {
            throw new Error(
              `API päring ebaõnnestus (${retryResponse.status})`
            );
          }

          const data = await retryResponse.json();

          if (!Array.isArray(data)) {
            throw new Error('Ootamatu API vastus.');
          }

          setRecords(data);
          return;
        }

        if (!response.ok) {
          throw new Error(
            `API päring ebaõnnestus (${response.status})`
          );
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

    fetchRetrogrades();

  }, 350);

  return () => {
    clearTimeout(timeout);
    controller.abort();
  };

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

  function handleStartYearChange(e) {
  const nextStart = clamp(
    e.target.value,
    MIN_YEAR,
    MAX_YEAR
  );

  setStartYear(nextStart);

  // End year cannot be earlier than start year.
  if (nextStart > endYear) {
    setEndYear(nextStart);
  }
  // Keep the selected range within 5 years.
  else if (endYear - nextStart > MAX_YEAR_RANGE) {
    setEndYear(nextStart + MAX_YEAR_RANGE);
  }
}

function handleEndYearChange(e) {
  const nextEnd = clamp(
    e.target.value,
    MIN_YEAR,
    MAX_YEAR
  );

  setEndYear(nextEnd);

  // Start year cannot be later than end year.
  if (nextEnd < startYear) {
    setStartYear(nextEnd);
  }
  // Keep the selected range within 5 years.
  else if (nextEnd - startYear > MAX_YEAR_RANGE) {
    setStartYear(nextEnd - MAX_YEAR_RANGE);
  }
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

  // MUUDETUD: ridade vormindamine ja filtreerimine valitud planeetide järgi
  const normalizedRows = records.map((item, index) =>
    normalizeRetrogradeRecord(item, index, displayTimezone)
  );

  const tableRows = normalizedRows.filter((row) =>
    selectedPlanets.includes(row.planetKey)
  );

  const hasAnyPlanetSelected = selectedPlanets.length > 0;

  return (
    // MUUDETUD: ühtlustatud CSS klassinimed (.eas-retrograadid)
    <div className="eas-retrograadid">
      {/* MUUDETUD: asendasime välise DateFilterHeader komponendi sisseehitatud juhtribaga */}
      <div className="eas-retrograadid__controls">
        <button
          type="button"
          className="eas-retrograadid__btn"
          title="10 aastat tagasi"
          aria-label="10 aastat tagasi"
          onClick={() => shiftYears(-10)}
        >
          &laquo;
        </button>

        <button
          type="button"
          className="eas-retrograadid__btn"
          title="1 aasta tagasi"
          aria-label="1 aasta tagasi"
          onClick={() => shiftYears(-1)}
        >
          &lsaquo;
        </button>

       <div className="eas-varjutused__center">
        <div className="eas-retrograadid__years">
          <span className="eas-retrograadid__label">Aastad:</span>

          <input
            type="number"
            className="eas-retrograadid__input"
            value={startYear}
            min={MIN_YEAR}
            max={endYear}
            step="1"
            aria-label="Algusaasta"
            onChange={handleStartYearChange}
          />

          <span className="eas-retrograadid__dash">&ndash;</span>

          <input
            type="number"
            className="eas-retrograadid__input"
            value={endYear}
            min={startYear}
            max={MAX_YEAR}
            step="1"
            aria-label="Lõppaasta"
            onChange={handleEndYearChange}
          />
        </div>

        <label className="eas-retrograadid__tz">
          <span className="eas-retrograadid__label">Kellaaeg:</span>

          <select
            className="eas-retrograadid__select"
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
          className="eas-retrograadid__btn"
          title="1 aasta edasi"
          aria-label="1 aasta edasi"
          onClick={() => shiftYears(1)}
        >
          &rsaquo;
        </button>

        <button
          type="button"
          className="eas-retrograadid__btn"
          title="10 aastat edasi"
          aria-label="10 aastat edasi"
          onClick={() => shiftYears(10)}
        >
          &raquo;
        </button>
      </div>

      {/* LISATUD: planeetide filtri riba */}
      <div
        className="eas-retrograadid__filters"
        role="group"
        aria-label="Planeetide filter"
      >
        <div className="eas-retrograadid__filters-items">
          <span className="eas-retrograadid__label">Planeetide filter:</span>

          {PLANET_OPTIONS.map((planet) => {
            const checked = selectedPlanets.includes(planet.key);

            return (
              <label
                key={planet.key}
                className="eas-retrograadid__filter-item"
              >
                <input
                  type="checkbox"
                  className="eas-retrograadid__checkbox"
                  checked={checked}
                  onChange={() => handleTogglePlanet(planet.key)}
                />
                <span>{planet.label}</span>
              </label>
            );
          })}
        </div>

        <div className="eas-retrograadid__filters-actions">
          <button
            type="button"
            className="eas-retrograadid__filter-btn"
            onClick={handleSelectAllPlanets}
          >
            Kõik
          </button>

          <button
            type="button"
            className="eas-retrograadid__filter-btn"
            onClick={handleClearPlanets}
          >
            Tühjenda
          </button>
        </div>
      </div>

      {loading && (
        <p className="eas-retrograadid__loading">
          Andmete laadimine...
        </p>
      )}

      {error && (
        <p className="eas-retrograadid__error" role="alert">
          Andmete laadimine ebaõnnestus: {error}
        </p>
      )}

      <div className="eas-retrograadid__table-wrap">
        <table className="eas-retrograadid__table">
          <thead>
            <tr>
              <th className="eas-retrograadid__th eas-retrograadid__th--planet">Planeet</th>
              <th className="eas-retrograadid__th">Algus kuupäev</th>
              <th className="eas-retrograadid__th">Lõpp kuupäev</th>
              <th className="eas-retrograadid__th">Kestus</th>
            </tr>
          </thead>

          <tbody>
            {tableRows.length > 0 ? (
              tableRows.map((row) => (
                <tr key={row.id} className="eas-retrograadid__row">
                  <th className="eas-retrograadid__planet">{row.planet}</th>
                  <td className="eas-retrograadid__cell">
                    <span className="datefield_normal">{row.startDate}</span>{' '}
                    {row.startTime && (
                      <span className="timefield_normal">{row.startTime}</span>
                    )}
                  </td>

                  <td className="eas-retrograadid__cell">
                    <span className="datefield_normal">{row.endDate}</span>{' '}
                    {row.endTime && (
                      <span className="timefield_normal">{row.endTime}</span>
                    )}
                  </td>

                  <td className="eas-retrograadid__cell">
                    <span className="datefield_normal">{row.duration}</span>
                  </td>
                </tr>
              ))
            ) : (
              !loading && (
                <tr className="eas-retrograadid__row">
                  <td colSpan="4" className="eas-retrograadid__cell">
                    {hasAnyPlanetSelected
                      ? 'Valitud ajavahemikus retrograade ei leitud.'
                      : 'Vali vähemalt üks planeet, et retrograade kuvada.'}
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