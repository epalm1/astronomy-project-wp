import { useState } from '@wordpress/element';
import * as Astronomy from 'astronomy-engine';
import { timeformat, bodies_params } from './common';

const MIN_YEAR = 1900;
const MAX_YEAR = 2199;

const PLANETS = [
  { name: 'Marss', body: 'Mars' },
  { name: 'Merkuur', body: 'Mercury' },
  { name: 'Veenus', body: 'Venus' },
  { name: 'Maa', body: 'Earth' },
  { name: 'Jupiter', body: 'Jupiter' },
  { name: 'Saturn', body: 'Saturn' },
  { name: 'Uraan', body: 'Uranus' },
  { name: 'Neptuun', body: 'Neptune' },
  { name: 'Päike', body: 'Sun' },
];

function clamp(value, min, max) {
  const num = Number(value);
  if (Number.isNaN(num)) {
    return min;
  }
  return Math.min(Math.max(num, min), max);
}

function getApsisData(planet, startYear, endYear, tz) {
  // Siia saad hiljem lisada kas astronomy-engine arvutuse
  // või REST API / andmebaasi andmed vastavalt (planet, startYear, endYear, tz).
  return {
    maxDate: '-',
    maxTime: '',
    minDate: '-',
    minTime: '',
  };
}

export default function ApsiididTable({
  initialStartYear = 2000,
  initialEndYear = 2020,
  initialTz = 'loc',
}) {
  const [startYear, setStartYear] = useState(
    clamp(initialStartYear, MIN_YEAR, MAX_YEAR)
  );
  const [endYear, setEndYear] = useState(
    clamp(initialEndYear, clamp(initialStartYear, MIN_YEAR, MAX_YEAR), MAX_YEAR)
  );
  const [tz, setTz] = useState(initialTz);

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

      <div className="eas-apsiidid__table-wrap">
        <table className="eas-apsiidid__table">
          <thead>
            <tr>
              <th className="eas-apsiidid__th eas-apsiidid__th--planet">
                Planeet
              </th>
              <th className="eas-apsiidid__th">Maksimum</th>
              <th className="eas-apsiidid__th">Miinimum</th>
            </tr>
          </thead>
          <tbody>
            {PLANETS.map((planet) => {
              const data = getApsisData(planet, startYear, endYear, tz);

              return (
                <tr key={planet.body} className="eas-apsiidid__row">
                  <th className="eas-apsiidid__planet">{planet.name}</th>
                  <td className="eas-apsiidid__cell">
                    <span className="datefield_normal">{data.maxDate}</span>{' '}
                    <span className="timefield_normal">{data.maxTime}</span>
                  </td>
                  <td className="eas-apsiidid__cell">
                    <span className="datefield_normal">{data.minDate}</span>{' '}
                    <span className="timefield_normal">{data.minTime}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}