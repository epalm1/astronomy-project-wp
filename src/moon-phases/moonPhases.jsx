import { useState, useEffect } from '@wordpress/element';

const PHASES = [
	{ id: 0, label: 'New Moon', estonian: 'Kuuloomine' },
	{ id: 1, label: 'First Quarter', estonian: 'I veerand' },
	{ id: 2, label: 'Full Moon', estonian: 'Täiskuu' },
	{ id: 3, label: 'Last Quarter', estonian: 'III veerand' },
];

const getLocalTimezone = () => {
	return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
};

// Format the date and time according to the selected timezone.
const formatEvent = (dateString, timezone) => {
	const date = new Date(dateString);

	const dateFormatter = new Intl.DateTimeFormat('et-EE', {
		timeZone: timezone,
		day: '2-digit',
		month: '2-digit',
		weekday: 'short',
	});

	const timeFormatter = new Intl.DateTimeFormat('et-EE', {
		timeZone: timezone,
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
	});

	return {
		date: dateFormatter.format(date),
		time: timeFormatter.format(date),
	};
};

// Group phases into lunar cycles.
// If the year starts before the first New Moon, those events
// are displayed in a partial row above the first New Moon.
const getTableRows = (events) => {
	const sortedEvents = [...events].sort(
		(a, b) => new Date(a.time_UTC) - new Date(b.time_UTC)
	);

	const rows = [];
	let currentRow = [null, null, null, null];

	const rowHasEvents = (row) => row.some((event) => event !== null);

	sortedEvents.forEach((event) => {
		const phase = Number(event.phase);

		// Start a new row when a New Moon occurs,
		// unless the current row is still empty.
		if (phase === 0 && rowHasEvents(currentRow)) {
			rows.push(currentRow);
			currentRow = [null, null, null, null];
		}

		currentRow[phase] = event;
	});

	if (rowHasEvents(currentRow)) {
		rows.push(currentRow);
	}

	return rows;
};

export default function MoonPhases() {
	const [year, setYear] = useState(new Date().getFullYear());
	const [yearInput, setYearInput] = useState(String(year));

	const [timezoneMode, setTimezoneMode] = useState('local');
	const [events, setEvents] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');

	const timezone = timezoneMode === 'utc' ? 'UTC' : getLocalTimezone();

	// Keep the input field synchronized when the year changes
	// using the arrow buttons or after the input is committed.
	useEffect(() => {
		setYearInput(String(year));
	}, [year]);

	// Fetch Moon phase data for the selected year and timezone.
	useEffect(() => {
		let cancelled = false;

		const fetchMoonPhases = async () => {
			setLoading(true);
			setError('');

			try {
				const url = new URL(
					'/wp-json/eas/v1/moon-phases',
					window.location.origin
				);

				url.searchParams.set('year', year);
				url.searchParams.set('timezone', timezone);

				const response = await fetch(url.toString());

				if (!response.ok) {
					throw new Error(
						`API request failed (${response.status})`
					);
				}

				const data = await response.json();

				if (!cancelled) {
					setEvents(Array.isArray(data) ? data : data.events || []);
				}
			} catch (err) {
				if (!cancelled) {
					setEvents([]);
					setError(
						err.message || 'Moon phase data could not be loaded.'
					);
				}
			} finally {
				if (!cancelled) {
					setLoading(false);
				}
			}
		};

		fetchMoonPhases();

		return () => {
			cancelled = true;
		};
	}, [year, timezone]);

	const rows = getTableRows(events);

	// Commit the typed year when the user leaves the input field.
	const commitYear = () => {
		if (yearInput.trim() === '') {
			setYearInput(String(year));
			return;
		}

		const value = Number(yearInput);

		if (!Number.isFinite(value)) {
			setYearInput(String(year));
			return;
		}

		const newYear = Math.min(2199, Math.max(1900, Math.floor(value)));

		setYear(newYear);
		setYearInput(String(newYear));
	};

	return (
		<div className="moon-phases-widget">

			{/* Navigation, year input and timezone selector */}
			<div className="moon-phases-controls">

				<button
					type="button"
					className="moon-phases-nav hoverblock"
					title="Eelmine aasta"
					onClick={() =>
						setYear((current) => Math.max(1900, current - 1))
					}
					disabled={year <= 1900}
					aria-label="Previous year"
				>
					<svg
						width="10"
						height="16"
						viewBox="0 0 10 16"
					>
						<polygon
							points="10,0 10,16 0,8"
							fill="currentColor"
						/>
					</svg>
				</button>

				<div className="moon-phases-center">

					<label
						className="moon-phases-year-label"
						htmlFor="moonphases-year"
					>
						Aasta:
						<input
							id="moonphases-year"
							type="number"
							min="1900"
							max="2199"
							step="1"
							value={yearInput}
							onChange={(event) =>
								setYearInput(event.target.value)
							}
							onBlur={commitYear}
							onKeyDown={(event) => {
								if (event.key === 'Enter') {
									event.currentTarget.blur();
								}
							}}
						/>
					</label>

					<label
						className="moon-phases-tz-label"
						htmlFor="moonphases-tz"
					>
						Kellaaeg:
						<select
							id="moonphases-tz"
							value={timezoneMode}
							onChange={(event) =>
								setTimezoneMode(event.target.value)
							}
						>
							<option value="local">kohalik</option>
							<option value="utc">UTC</option>
						</select>
					</label>

				</div>

				<button
					type="button"
					className="moon-phases-nav hoverblock"
					title="Järgmine aasta"
					onClick={() =>
						setYear((current) => Math.min(2199, current + 1))
					}
					disabled={year >= 2199}
					aria-label="Next year"
				>
					<svg
						width="10"
						height="16"
						viewBox="0 0 10 16"
					>
						<polygon
							points="0,0 0,16 10,8"
							fill="currentColor"
						/>
					</svg>
				</button>

			</div>

			{/* Moon phase table */}
			<div className="moon-phases-table-wrapper">

				{loading && (
					<div className="moon-phases-status">
						Loading...
					</div>
				)}

				{error && (
					<div className="moon-phases-error">
						{error}
					</div>
				)}

				<table className="moon-phases-table">
					<thead>
						<tr>
							{PHASES.map((phase) => (
								<th
									key={phase.id}
									className="moon-phases-heading"
								>
									{phase.estonian}
								</th>
							))}
						</tr>

						<tr>
							{PHASES.map((phase) => (
								<th
									key={phase.id}
									className="moon-phases-icon-heading"
								>
									<span className="moon-phases-icon">
										{['●', '◐', '○', '◑'][phase.id]}
									</span>
								</th>
							))}
						</tr>
					</thead>

					<tbody>
						{rows.map((row, rowIndex) => (
							<tr key={rowIndex}>
								{row.map((event, phaseIndex) => (
									<td key={phaseIndex}>
										{event && (
											<span className="moon-phase-event">
												<span className="moon-phase-date">
													{
														formatEvent(
															event.time_UTC,
															timezone
														).date
													}
												</span>

												<span className="moon-phase-time">
													{
														formatEvent(
															event.time_UTC,
															timezone
														).time
													}
												</span>
											</span>
										)}
									</td>
								))}
							</tr>
						))}

						{!loading && !error && rows.length === 0 && (
							<tr>
								<td colSpan={4}>
									No Moon phase data available.
								</td>
							</tr>
						)}
					</tbody>
				</table>

			</div>
		</div>
	);
}