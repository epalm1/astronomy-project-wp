
import { useState, useEffect } from '@wordpress/element';

const SEASONS = [
	{ id: 0, label: 'Kevad' },
	{ id: 1, label: 'Suvi' },
	{ id: 2, label: 'Sügis' },
	{ id: 3, label: 'Talv' },
];

const MIN_YEAR = 1900;
const MAX_YEAR = 2199;

const getLocalTimezone = () => {
	return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
};

const formatEvent = (dateString, timezone) => {
	const date = new Date(dateString);

	// Round to the nearest minute.
	const roundedDate = new Date(
		Math.round( date.getTime() / 60000 ) * 60000
	);

	const dateFormatter = new Intl.DateTimeFormat( 'et-EE', {
		timeZone: timezone,
		weekday: 'short',
		day: '2-digit',
		month: '2-digit',
	} );

	const timeFormatter = new Intl.DateTimeFormat( 'et-EE', {
		timeZone: timezone,
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
	} );

	return {
		date: dateFormatter.format( roundedDate ),
		time: timeFormatter.format( roundedDate ),
	};
};

const getDefaultStartYear = () => {
	const currentYear = new Date().getFullYear();
	return 5 * Math.floor( ( currentYear - 2 ) / 5 );
};

export default function EarthSeasons() {
	const currentYear = new Date().getFullYear();

	const [ startYear, setStartYear ] = useState( getDefaultStartYear() );
	const [ endYear, setEndYear ] = useState( getDefaultStartYear() + 9 );

	const [ startInput, setStartInput ] = useState( String( getDefaultStartYear() ) );
	const [ endInput, setEndInput ] = useState( String( getDefaultStartYear() + 9 ) );

	const [ timezoneMode, setTimezoneMode ] = useState( 'local' );
	const [ events, setEvents ] = useState( [] );
	const [ loading, setLoading ] = useState( false );
	const [ error, setError ] = useState( '' );

	const timezone = timezoneMode === 'utc' ? 'UTC' : getLocalTimezone();

	// Keep input fields synchronized with navigation buttons.
	useEffect( () => {
		setStartInput( String( startYear ) );
		setEndInput( String( endYear ) );
	}, [ startYear, endYear ] );

	// Fetch seasons for the selected year range.
	useEffect( () => {
		let cancelled = false;

		const fetchSeasons = async () => {
			setLoading( true );
			setError( '' );

			try {
				const url = new URL(
					'/wp-json/eas/v1/earth-seasons',
					window.location.origin
				);

				url.searchParams.set( 'start_year', startYear );
				url.searchParams.set( 'end_year', endYear );
				url.searchParams.set( 'timezone', timezone );

				const response = await fetch( url.toString() );

				if ( ! response.ok ) {
					throw new Error( `API request failed (${ response.status })` );
				}

				const data = await response.json();

				if ( ! cancelled ) {
					setEvents( Array.isArray( data ) ? data : [] );
				}
			} catch ( err ) {
				if ( ! cancelled ) {
					setEvents( [] );
					setError( err.message || 'Season data could not be loaded.' );
				}
			} finally {
				if ( ! cancelled ) {
					setLoading( false );
				}
			}
		};

		fetchSeasons();

		return () => {
			cancelled = true;
		};
	}, [ startYear, endYear, timezone ] );

	// Organize the API events by year and season.
	const seasonsByYear = {};

	events.forEach( ( event ) => {
		const year = Number( event.year );
		const season = Number( event.season );

		if ( ! seasonsByYear[ year ] ) {
			seasonsByYear[ year ] = [ null, null, null, null ];
		}

		if ( season >= 0 && season <= 3 ) {
			seasonsByYear[ year ][ season ] = event;
		}
	} );

	const years = [];

	for ( let year = startYear; year <= endYear; year++ ) {
		years.push( year );
	}

	// Shift the complete year range.
	const shiftYears = ( amount ) => {
		const delta = amount > 0
			? Math.min( amount, MAX_YEAR - endYear )
			: Math.max( amount, MIN_YEAR - startYear );

		setStartYear( startYear + delta );
		setEndYear( endYear + delta );
	};

	// Commit the typed year range.
	const commitYears = () => {
		let newStart = Number( startInput );
		let newEnd = Number( endInput );

		if ( ! Number.isFinite( newStart ) ) {
			newStart = startYear;
		}

		if ( ! Number.isFinite( newEnd ) ) {
			newEnd = endYear;
		}

		newStart = Math.max( MIN_YEAR, Math.min( MAX_YEAR, Math.floor( newStart ) ) );
		newEnd = Math.max( MIN_YEAR, Math.min( MAX_YEAR, Math.floor( newEnd ) ) );

		if ( newStart > newEnd ) {
			newEnd = newStart;
		}

		setStartYear( newStart );
		setEndYear( newEnd );
		setStartInput( String( newStart ) );
		setEndInput( String( newEnd ) );
	};

	return (
		<div className="earth-seasons-widget">

			{/* Year navigation */}
			<div className="earth-seasons-controls">

				<button
					type="button"
					className="earth-seasons-nav"
					title="10 aastat tagasi"
					onClick={ () => shiftYears( -10 ) }
					disabled={ startYear <= MIN_YEAR }
				>
					<svg width="17" height="16" viewBox="0 0 17 16">
						<polygon points="17,0 17,16 7,8" fill="currentColor" />
						<polygon points="10,0 10,16 0,8" fill="currentColor" />
					</svg>
				</button>

				<button
					type="button"
					className="earth-seasons-nav"
					title="1 aasta tagasi"
					onClick={ () => shiftYears( -1 ) }
					disabled={ startYear <= MIN_YEAR }
				>
					<svg width="10" height="16" viewBox="0 0 10 16">
						<polygon points="10,0 10,16 0,8" fill="currentColor" />
					</svg>
				</button>

				<div className="earth-seasons-center">

					<label className="earth-seasons-year-label">
						Aastad:
						<div className="earth-seasons-year-inputs">
							<input
								type="number"
								value={ startInput }
								min={ MIN_YEAR }
								max={ endYear }
								onChange={ ( event ) => setStartInput( event.target.value ) }
								onBlur={ commitYears }
								onKeyDown={ ( event ) => {
									if ( event.key === 'Enter' ) {
										event.currentTarget.blur();
									}
								} }
							/>
							<b>– </b>
							<input
								type="number"
								value={ endInput }
								min={ startYear }
								max={ MAX_YEAR }
								onChange={ ( event ) => setEndInput( event.target.value ) }
								onBlur={ commitYears }
								onKeyDown={ ( event ) => {
									if ( event.key === 'Enter' ) {
										event.currentTarget.blur();
									}
								} }
							/>
						</div>
					</label>

					<label className="earth-seasons-tz-label">
						Kellaaeg:
						<select
							value={ timezoneMode }
							onChange={ ( event ) => setTimezoneMode( event.target.value ) }
						>
							<option value="local">kohalik</option>
							<option value="utc">UTC</option>
						</select>
					</label>

				</div>

				<button
					type="button"
					className="earth-seasons-nav"
					title="1 aasta edasi"
					onClick={ () => shiftYears( 1 ) }
					disabled={ endYear >= MAX_YEAR }
				>
					<svg width="10" height="16" viewBox="0 0 10 16">
						<polygon points="0,0 0,16 10,8" fill="currentColor" />
					</svg>
				</button>

				<button
					type="button"
					className="earth-seasons-nav"
					title="10 aastat edasi"
					onClick={ () => shiftYears( 10 ) }
					disabled={ endYear >= MAX_YEAR }
				>
					<svg width="17" height="16" viewBox="0 0 17 16">
						<polygon points="0,0 0,16 10,8" fill="currentColor" />
						<polygon points="7,0 7,16 17,8" fill="currentColor" />
					</svg>
				</button>

			</div>

			{/* Table */}
			<div className="earth-seasons-table-wrapper">

				{ loading && (
					<div className="earth-seasons-status">
						Loading...
					</div>
				) }

				{ error && (
					<div className="earth-seasons-error">
						{ error }
					</div>
				) }

				<table className="earth-seasons-table">
					<thead>
						<tr>
							<th className="earth-seasons-heading">Aasta</th>
							{ SEASONS.map( ( season ) => (
								<th key={ season.id } className="earth-seasons-heading">
									{ season.label }
								</th>
							) ) }
						</tr>
					</thead>

					<tbody>
						{ years.map( ( year ) => {
							const rowEvents = seasonsByYear[ year ] || [ null, null, null, null ];

							return (
								<tr
									key={ year }
									className={ year === currentYear ? 'currentyear' : '' }
								>
									<th className="earth-seasons-year">
										{ year }
									</th>

									{ rowEvents.map( ( event, seasonIndex ) => (
										<td key={ seasonIndex } className="earth-seasons-cell">
											{ event && (
												<span className="earth-season-event">
													<span className="earth-season-date">
														{ formatEvent( event.time_utc, timezone ).date }
													</span>
													<span className="earth-season-time">
														{ formatEvent( event.time_utc, timezone ).time }
													</span>
												</span>
											) }
										</td>
									) ) }
								</tr>
							);
						} ) }

						{ ! loading && ! error && events.length === 0 && (
							<tr>
								<td colSpan={ 5 }>
									No Earth season data available.
								</td>
							</tr>
						) }
					</tbody>
				</table>

			</div>
		</div>
	);
}
