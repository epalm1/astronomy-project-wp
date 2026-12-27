
import { useState, useEffect } from '@wordpress/element';

const MIN_DATE = '1800-01-01';
const MAX_DATE = '2199-12-31';
const MAX_RANGE_MONTHS = 3;

const addMonths = (dateString, months) => {
    const date = new Date(`${dateString}T12:00:00`);
    const originalDay = date.getDate();

    date.setDate(1);
    date.setMonth(date.getMonth() + months);

    const lastDay = new Date(
        date.getFullYear(),
        date.getMonth() + 1,
        0
    ).getDate();

    date.setDate(Math.min(originalDay, lastDay));

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
    ].join('-');
};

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
    azimuth: item.meridian_azimuth != null
      ? `${item.meridian_azimuth}`
      : '-',
    altitude: item.meridian_altitude != null
      ? `${item.meridian_altitude}`
      : '-',
  };
}


export default function TousudLoojangudMeridiaan({
  initialBody = 'sun',
  initialStartDate = getLocalDateString(),
  initialEndDate = getLocalDateString(),
  initialTz = 'loc',
  initialLocationId = 16,
}) {

  const [body, setBody] = useState(initialBody);

  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);

  const [tz, setTz] = useState(initialTz);

  // Vaatluskohtade andmed.
  const [locations, setLocations] = useState([]);
  const [locationId, setLocationId] = useState(
    String(initialLocationId)
  );

  const [locationsLoading, setLocationsLoading] = useState(true);
  const [locationsError, setLocationsError] = useState('');

  // Tulemuste olek.
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const displayTimezone =
    tz === 'utc'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;


  // Laeme vaatluskohad andmebaasist.
  useEffect(() => {
    const controller = new AbortController();

    async function fetchLocations() {
      setLocationsLoading(true);
      setLocationsError('');

      try {
        const response = await fetch(
          '/wp-json/eas/v1/locations',
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(
            `Vaatluskohtade laadimine ebaõnnestus (${response.status})`
          );
        }

        const data = await response.json();

        if (!Array.isArray(data) || data.length === 0) {
          throw new Error('Vaatluskohti ei leitud.');
        }

        setLocations(data);

        // Säilitame algse asukoha, kui see andmebaasis eksisteerib.
        const initialExists = data.some(
          (location) =>
            String(location.id) === String(initialLocationId)
        );

        // Kui algset asukohta ei leita, valime esimese olemasoleva.
        if (!initialExists) {
          setLocationId(String(data[0].id));
        }

      } catch (err) {
        if (err.name !== 'AbortError') {
          setLocationsError(
            err.message || 'Vaatluskohtade laadimine ebaõnnestus.'
          );
          setLocations([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLocationsLoading(false);
        }
      }
    }

    fetchLocations();

    return () => controller.abort();

  }, [initialLocationId]);


  // Laeme tõusu, meridiaani ja loojangu andmed.
  
  // Laeme tõusu, meridiaani ja loojangu andmed.
  useEffect(() => {
    const controller = new AbortController();

    async function fetchEvents() {

      const params = new URLSearchParams({
        location_id: String(locationId),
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
            // Use the general error message.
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

          setError(
            err.message || 'Andmete laadimine ebaõnnestus.'
          );

          setRecords([]);
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }


    if (
      locationsLoading ||
      locations.length === 0 ||
      !locationId ||
      !startDate ||
      !endDate ||
      startDate > endDate
    ) {

      setRecords([]);
      setLoading(false);

      return () => controller.abort();
    }


    setLoading(true);
    setError('');

    const timeout = setTimeout(() => {
      fetchEvents();
    }, 350);


    return () => {
      clearTimeout(timeout);
      controller.abort();
    };

  }, [
    body,
    startDate,
    endDate,
    locationId,
    locations,
    locationsLoading,
  ]);



  // Nihutab kuupäevavahemikku.
  function shiftDates(delta) {
    setStartDate((prev) => shiftDate(prev, delta));
    setEndDate((prev) => shiftDate(prev, delta));
  }


 
  const handleStartDateChange = (event) => {
    const nextStart = event.target.value;

    if (!nextStart || nextStart < MIN_DATE || nextStart > MAX_DATE) {
        return;
    }

    const latestEnd = addMonths(nextStart, MAX_RANGE_MONTHS);

    setStartDate(nextStart);

    if (endDate < nextStart) {
        setEndDate(nextStart);
    } else if (endDate > latestEnd) {
        setEndDate(latestEnd);
    }
};

const handleEndDateChange = (event) => {
    const nextEnd = event.target.value;

    if (!nextEnd || nextEnd < MIN_DATE || nextEnd > MAX_DATE) {
        return;
    }

    const earliestStart = addMonths(nextEnd, -MAX_RANGE_MONTHS);

    setEndDate(nextEnd);

    if (startDate > nextEnd) {
        setStartDate(nextEnd);
    } else if (startDate < earliestStart) {
        setStartDate(earliestStart);
    }
};


  // Tabeli read.
  const tableRows = records.map((item, index) =>
    normalizeRecord(item, index, displayTimezone)
  );


  return (
    <div className="eas-risesetmeridian">

      {/* Juhtribad */}
      <div className="eas-risesetmeridian__header">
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
            <span className="eas-risesetmeridian__label">
              Alates:
            </span>

            <input
              type="date"
              className="eas-risesetmeridian__input"
              value={startDate}
              min={MIN_DATE}
              max={MAX_DATE}
              onChange={handleStartDateChange}
              aria-label="Alguskuupäev"
            />
          </label>

          <label className="eas-risesetmeridian__date-control">
            <span className="eas-risesetmeridian__label">
              Kuni:
            </span>

            <input
              type="date"
              className="eas-risesetmeridian__input"
              value={endDate}
              min={MIN_DATE}
              max={MAX_DATE}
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
          className="eas-risesetmeridian__btn eas-risesetmeridian__btn--today"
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
          <span className="eas-risesetmeridian__label">
            Kellaaeg:
          </span>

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


      {/* Astronoomilise objekti ja vaatluskoha valik */}
      <div className="eas-risesetmeridian__settings">

        <label className="eas-risesetmeridian__field">
          <span className="eas-risesetmeridian__label">
            Taevakeha:
          </span>

          <select
            className="eas-risesetmeridian__select"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          >
            {BODY_OPTIONS.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>
        </label>


        {/* Vaatluskoha valik andmebaasist */}
        <label className="eas-risesetmeridian__field">
          <span className="eas-risesetmeridian__label">
            Vaatluskoht:
          </span>

          <select
            className="eas-risesetmeridian__select"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            disabled={
              locationsLoading ||
              locations.length === 0
            }
          >

            {locationsLoading && (
              <option value="">
                Laadin vaatluskohti...
              </option>
            )}

            {!locationsLoading && locations.map((location) => (
              <option
                key={location.id}
                value={String(location.id)}
              >
                {location.name}
              </option>
            ))}

          </select>
        </label>

      </div>
      </div>


      {/* Vaatluskohtade laadimise veateade */}
      {locationsError && (
        <p
          className="eas-risesetmeridian__error"
          role="alert"
        >
          {locationsError}
        </p>
      )}


      {/* Laadimise ja vea olek */}
      {loading && (
        <p className="eas-risesetmeridian__loading">
          Andmete laadimine...
        </p>
      )}

      {error && (
        <p
          className="eas-risesetmeridian__error"
          role="alert"
        >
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
              <th className="eas-risesetmeridian__th">
                Asimuut (kraadid)
              </th>

              <th className="eas-risesetmeridian__th">
                Meridiaani nurkkõrgus (kraadid)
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
                  <td className="eas-risesetmeridian__cell">
                    <span className="timefield_normal">
                      {row.azimuth}
                    </span>
                  </td>

                  <td className="eas-risesetmeridian__cell">
                    <span className="timefield_normal">
                      {row.altitude}
                    </span>
                  </td>

                </tr>
              ))

            ) : (

              !loading &&
              !locationsLoading &&
              !locationsError && (

                <tr className="eas-risesetmeridian__row">
                  <td
                    colSpan="6"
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
