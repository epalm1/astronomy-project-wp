import { createRoot } from '@wordpress/element';
import MoonPhases from './moonPhases';

function mountMoonPhases() {
	document.querySelectorAll( '.moon-phases-mount' ).forEach( ( container ) => {
		if ( container.dataset.mounted === '1' ) {
			return;
		}

		container.dataset.mounted = '1';
		createRoot( container ).render( <MoonPhases /> );
	} );
}

if ( document.readyState === 'loading' ) {
	document.addEventListener( 'DOMContentLoaded', mountMoonPhases );
} else {
	mountMoonPhases();
}