
import { createRoot } from '@wordpress/element';
import EarthSeasons from './earthSeasons';

function mountEarthSeasons() {
	document.querySelectorAll( '.earth-seasons-mount' ).forEach( ( container ) => {
		if ( container.dataset.mounted === '1' ) {
			return;
		}

		container.dataset.mounted = '1';
		createRoot( container ).render( <EarthSeasons /> );
	} );
}

if ( document.readyState === 'loading' ) {
	document.addEventListener( 'DOMContentLoaded', mountEarthSeasons );
} else {
	mountEarthSeasons();
}
