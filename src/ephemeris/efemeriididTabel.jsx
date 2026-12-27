import { useState, useEffect } from '@wordpress/element';

const MIN_YEAR = 1800;
const MAX_YEAR = 2200;

const BODIES = [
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

const CONSTELLATION_NAMES = {
  "Fornax": "Ahi", "Puppis": "Ahter", "Ara": "Altar",
  "Sagittarius": "Ambur", "Andromeda": "Andromeeda",
  "Coma Berenices": "Bereniike Juuksed", "Delphinus": "Delfiin",
  "Eridanus": "Eriidanus", "Phoenix": "Fööniks", "Hercules": "Herkules",
  "Equuleus": "Hobu", "Lupus": "Hunt", "Hydra": "Hüdra",
  "Lynx": "Ilves", "Indus": "Indiaanlane", "Canes Venatici": "Jahipenid",
  "Lepus": "Jänes", "Aries": "Jäär", "Libra": "Kaalud",
  "Corvus": "Kaaren", "Camelopardalis": "Kaelkirjak", "Gemini": "Kaksikud",
  "Pisces": "Kalad", "Capricornus": "Kaljukits", "Chamaeleon": "Kameeleon",
  "Crater": "Karikas", "Boötes": "Karjane", "Cassiopeia": "Kassiopeia",
  "Cepheus": "Kefeus", "Horologium": "Kell", "Centaurus": "Kentaur",
  "Carina": "Kiil", "Scutum": "Kilp", "Triangulum": "Kolmnurk",
  "Pyxis": "Kompass", "Aquila": "Kotkas", "Sculptor": "Kujur",
  "Dorado": "Kuldkala", "Grus": "Kurg", "Musca": "Kärbes",
  "Mensa": "Lavamägi", "Volans": "Lendkala", "Draco": "Lohe",
  "Cygnus": "Luik", "Hydrus": "Lõunahüdra", "Piscis Austrinus": "Lõunakala",
  "Triangulum Australe": "Lõunakolmnurk", "Corona Australis": "Lõunakroon",
  "Crux": "Lõunarist", "Leo": "Lõvi", "Lyra": "Lüüra",
  "Pictor": "Maalija", "Serpens": "Madu", "Ophiucus": "Maokandja",
  "Microscopium": "Mikroskoop", "Virgo": "Neitsi", "Sagitta": "Nool",
  "Octans": "Oktant", "Orion": "Orion", "Pavo": "Paabulind",
  "Apus": "Paradiisilind", "Pegasus": "Pegasus", "Perseus": "Perseus",
  "Antlia": "Pump", "Vela": "Purjed", "Corona Borealis": "Põhjakroon",
  "Vulpecula": "Rebane", "Sextans": "Sekstant", "Circinus": "Sirkel",
  "Lacerta": "Sisalik", "Scorpius": "Skorpion", "Canis Major": "Suur Peni",
  "Ursa Major": "Suur Karu", "Taurus": "Sõnn", "Telescopium": "Teleskoop",
  "Tucana": "Tuukan", "Columba": "Tuvi", "Caelum": "Uurits",
  "Cetus": "Vaal", "Aquarius": "Veevalaja", "Auriga": "Veomees",
  "Norma": "Vinkel", "Cancer": "Vähk", "Leo Minor": "Väike Lõvi",
  "Canis Minor": "Väike Peni", "Ursa Minor": "Väike Karu",
  "Reticulum": "Võrk", "Monoceros": "Ükssarvik"
};

const translateConstellation = (name) =>
  name ? (CONSTELLATION_NAMES[name] || name) : '—';

function formatEventTime(utcTime, timezoneMode) {
  if (!utcTime) return { date: '-', time: '' };
  const normalizedUtc =
    typeof utcTime === 'string' && !/(Z|[+-]\d{2}:\d{2})$/i.test(utcTime)
      ? `${utcTime}Z`
      : utcTime;
  const date = new Date(normalizedUtc);
  if (Number.isNaN(date.getTime())) return { date: '-', time: '' };

  const timezone = timezoneMode === 'utc'
    ? 'UTC'
    : Intl.DateTimeFormat().resolvedOptions().timeZone;

  return {
    date: new Intl.DateTimeFormat('et-EE', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(date),
    time: new Intl.DateTimeFormat('et-EE', {
      timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(date),
  };
}

function formatNumber(value, digits = 2) {
  if (value === null || value === undefined || value === '') return '-';
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(digits) : String(value);
}

function normalizeEphemerisRecord(item, index, timezoneMode) {
  const rawTime = item.time_utc || item.time || item.datetime ||
    item.timestamp || item.date_time;
  const formattedTime = formatEventTime(rawTime, timezoneMode);
  return {
    id: item.id ?? `${rawTime || 'ephemeris'}-${index}`,
    date: formattedTime.date,
    time: formattedTime.time,
    rightAscension: item.right_ascension ?? item.ra_deg ?? item.ra ?? null,
    declination: item.declination ?? item.dec_deg ?? item.dec ?? null,
    distance: item.distance_au ?? item.distance ?? null,
    constellation: item.constellation ?? '-',
    azimuth: item.azimuth ?? null,
    altitude: item.altitude ?? item.elevation ?? null,
  };
}

export default function EphemerisTable({
  initialYear = new Date().getFullYear(),
  initialMonth = new Date().getMonth() + 1,
  initialDate = new Date().toISOString().split('T')[0],
  initialTz = 'loc',
  initialBody = 'sun',
  initialMode = 'month',
  initialFixedTime = '12:00',
  initialObserver = 'geocentric',
  initialLocationId = 16,
}) {
  const today = new Date();
  const localDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');

  const [mode, setMode] = useState(initialMode);
  const [year, setYear] = useState(String(initialYear));
  const [month, setMonth] = useState(String(initialMonth));
  const [selectedDate, setSelectedDate] = useState(initialDate || localDate);
  const [fixedTime, setFixedTime] = useState(initialFixedTime);
  const [tz, setTz] = useState(initialTz);
  const [body, setBody] = useState(initialBody);
  const [observer, setObserver] = useState(initialObserver);

  const [locations, setLocations] = useState([]);
  const [locationId, setLocationId] = useState(String(initialLocationId));
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [locationsError, setLocationsError] = useState('');

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function fetchLocations() {
      setLocationsLoading(true);
      setLocationsError('');
      try {
        const response = await fetch('/wp-json/eas/v1/locations', {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Vaatluskohtade laadimine ebaõnnestus (${response.status})`);
        }
        const data = await response.json();
        const locationArray = Array.isArray(data)
          ? data : data.locations || data.data || data.results;
        if (!Array.isArray(locationArray)) {
          throw new Error('Vaatluskohtade API tagastas vigase vastuse.');
        }
        setLocations(locationArray);
        const initialExists = locationArray.some(
          (location) => String(location.id) === String(initialLocationId)
        );
        if (initialExists) setLocationId(String(initialLocationId));
        else if (locationArray.length) setLocationId(String(locationArray[0].id));
        else setLocationId('');
      } catch (err) {
        if (err.name !== 'AbortError') {
          setLocationsError(err.message || 'Vaatluskohtade laadimine ebaõnnestus.');
          setLocations([]);
        }
      } finally {
        if (!controller.signal.aborted) setLocationsLoading(false);
      }
    }
    fetchLocations();
    return () => controller.abort();
  }, [initialLocationId]);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchEphemeris() {
      if (observer === 'topocentric') {
        if (locationsLoading) return;
        if (locationsError) {
          setRecords([]);
          setLoading(false);
          setError(locationsError);
          return;
        }
        if (!locationId || locations.length === 0) {
          setRecords([]);
          setLoading(false);
          setError('Vali arvutamiseks vaatluskoht.');
          return;
        }
      }

      if (mode === 'month') {
        const y = Number(year);
        const m = Number(month);
        if (!Number.isInteger(y) || y < 1800 || y > 2200 ||
            !Number.isInteger(m) || m < 1 || m > 12 ||
            !/^([01]\d|2[0-3]):[0-5]\d$/.test(fixedTime)) {
          setRecords([]);
          setError('Kontrolli aasta, kuu ja kellaaja väärtusi.');
          return;
        }
      } else if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate) ||
                 Number(selectedDate.slice(0, 4)) < 1800 ||
                 Number(selectedDate.slice(0, 4)) > 2200) {
        setRecords([]);
        setError('Vali kehtiv kuupäev vahemikus 1800–2200.');
        return;
      }

      setLoading(true);
      setError('');

      const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const params = new URLSearchParams({
        mode,
        body,
        observer,
        timezone: tz === 'utc' ? 'UTC' : browserTimezone,
      });

      if (mode === 'month') {
        params.set('year', year);
        params.set('month', month);
        params.set('time', fixedTime);
      } else {
        params.set('date', selectedDate);
      }

      if (observer === 'topocentric') params.set('location_id', locationId);

      try {
        const response = await fetch(
          `/wp-json/eas/v1/ephemeris?${params.toString()}`,
          { signal: controller.signal }
        );
        if (!response.ok) {
          let message = `API päring ebaõnnestus (${response.status})`;
          try {
            const errorData = await response.json();
            if (errorData.message) message = errorData.message;
          } catch (_) {}
          throw new Error(message);
        }
        const data = await response.json();
        const resultArray = Array.isArray(data) ? data : data.results || data.data;
        if (!Array.isArray(resultArray)) throw new Error('Ootamatu API vastus.');
        setRecords(resultArray);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Andmete laadimine ebaõnnestus.');
          setRecords([]);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    fetchEphemeris();
    return () => controller.abort();
  }, [
    mode, year, month, selectedDate, fixedTime, tz, body, observer,
    locationId, locations, locationsLoading, locationsError,
  ]);

  const tableRows = records.map((item, index) =>
    normalizeEphemerisRecord(item, index, tz)
  );
  const selectedLocation = locations.find(
    (location) => String(location.id) === String(locationId)
  );

  return (
    <div className="eas-ephemeris">
      <div className="eas-ephemeris__controls">
        <label className="eas-ephemeris__option">
          <span className="eas-ephemeris__label">Arvutusviis:</span>
          <select className="eas-ephemeris__select" value={mode}
            onChange={(e) => setMode(e.target.value)}>
            <option value="month">Kuu kaupa (1 päev)</option>
            <option value="date">Kuupäeva kaupa (1 tund)</option>
          </select>
        </label>

        {mode === 'month' ? (
          <>
            <label className="eas-ephemeris__option">
              <span className="eas-ephemeris__label">Aasta:</span>
              <input className="eas-ephemeris__input" type="number"
                min={MIN_YEAR} max={MAX_YEAR} step="1" value={year}
                onChange={(e) => setYear(e.target.value)} />
            </label>
            <label className="eas-ephemeris__option">
              <span className="eas-ephemeris__label">Kuu:</span>
              <select className="eas-ephemeris__select" value={month}
                onChange={(e) => setMonth(e.target.value)}>
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={String(i + 1)}>
                    {new Intl.DateTimeFormat('et-EE', { month: 'long' }).format(new Date(2020, i, 1))}
                  </option>
                ))}
              </select>
            </label>
            <label className="eas-ephemeris__option">
              <span className="eas-ephemeris__label">Kellaaeg:</span>
              <input className="eas-ephemeris__input" type="time"
                value={fixedTime} onChange={(e) => setFixedTime(e.target.value)} />
            </label>
          </>
        ) : (
          <label className="eas-ephemeris__option">
            <span className="eas-ephemeris__label">Kuupäev:</span>
            <input className="eas-ephemeris__input" type="date"
              min="1800-01-01" max="2200-12-31" value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)} />
          </label>
        )}

        <label className="eas-ephemeris__tz">
          <span className="eas-ephemeris__label">Ajatsoon:</span>
          <select className="eas-ephemeris__select" value={tz}
            onChange={(e) => setTz(e.target.value)}>
            <option value="loc">kohalik</option>
            <option value="utc">UTC</option>
          </select>
        </label>
      </div>

      <div className="eas-ephemeris__options">
        <label className="eas-ephemeris__option">
          <span className="eas-ephemeris__label">Taevakeha:</span>
          <select className="eas-ephemeris__select" value={body}
            onChange={(e) => setBody(e.target.value)}>
            {BODIES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>

        <label className="eas-ephemeris__option">
          <span className="eas-ephemeris__label">Vaatleja:</span>
          <select className="eas-ephemeris__select" value={observer}
            onChange={(e) => setObserver(e.target.value)}>
            <option value="geocentric">Geotsentriline</option>
            <option value="topocentric">Topotsentriline</option>
          </select>
        </label>
      </div>

      {observer === 'topocentric' && (
        <div className="eas-ephemeris__location">
          <label className="eas-ephemeris__option">
            <span className="eas-ephemeris__label">Vaatluskoht:</span>
            <select className="eas-ephemeris__select" value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              disabled={locationsLoading || locations.length === 0}>
              {locationsLoading && <option value="">Laadin vaatluskohti...</option>}
              {!locationsLoading && locations.length === 0 &&
                <option value="">Vaatluskohti ei leitud</option>}
              {locations.map((location) => (
                <option key={location.id} value={String(location.id)}>
                  {location.name}
                </option>
              ))}
            </select>
          </label>
          {selectedLocation && (
            <span className="eas-ephemeris__location-name">{selectedLocation.name}</span>
          )}
          {locationsLoading && <p className="eas-ephemeris__loading">Vaatluskohtade laadimine...</p>}
          {locationsError && <p className="eas-ephemeris__error" role="alert">{locationsError}</p>}
        </div>
      )}

      {loading && <p className="eas-ephemeris__loading">Andmete laadimine...</p>}
      {error && <p className="eas-ephemeris__error" role="alert">
        Andmete laadimine ebaõnnestus: {error}
      </p>}

      <div className="eas-ephemeris__table-wrap">
        <table className="eas-ephemeris__table">
          <thead>
            <tr>
              <th className="eas-ephemeris__th">Aeg</th>
              {observer === 'geocentric' ? (
                <>
                  <th className="eas-ephemeris__th">Otsetõus (°)</th>
                  <th className="eas-ephemeris__th">Kääne (°)</th>
                  <th className="eas-ephemeris__th">Kaugus (AU)</th>
                  <th className="eas-ephemeris__th">Tähtkuju</th>
                </>
              ) : (
                <>
                  <th className="eas-ephemeris__th">Asimuut (°)</th>
                  <th className="eas-ephemeris__th">Kõrgus (°)</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {tableRows.length > 0 ? tableRows.map((row) => (
              <tr key={row.id} className="eas-ephemeris__row">
                <td className="eas-ephemeris__cell">
                  <span className="datefield_normal">{row.date}</span>{' '}
                  <span className="timefield_normal">{row.time}</span>
                </td>
                {observer === 'geocentric' ? (
                  <>
                    <td className="eas-ephemeris__cell">{formatNumber(row.rightAscension, 1)}</td>
                    <td className="eas-ephemeris__cell">{formatNumber(row.declination, 1)}</td>
                    <td className="eas-ephemeris__cell">{formatNumber(row.distance, 1)}</td>
                    <td className="eas-ephemeris__cell">{translateConstellation(row.constellation)}</td>
                  </>
                ) : (
                  <>
                    <td className="eas-ephemeris__cell">{formatNumber(row.azimuth, 1)}</td>
                    <td className="eas-ephemeris__cell">{formatNumber(row.altitude, 1)}</td>
                  </>
                )}
              </tr>
            )) : (!loading && !error && (
              <tr className="eas-ephemeris__row">
                <td colSpan={observer === 'geocentric' ? 5 : 3}
                  className="eas-ephemeris__cell">
                  Valitud ajavahemikus andmeid ei leitud.
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
