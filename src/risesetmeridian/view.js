/**
 * Front-end script for the rise, meridian and set block.
 */

import { createRoot } from '@wordpress/element';
import RiseSetMeridianTable from './tousud-loojangud-meridiaan';

function mountRiseSetMeridian() {
	document.querySelectorAll( '.eas-risesetmeridian-mount' ).forEach( ( container ) => {
		if ( container.dataset.mounted === '1' ) {
			return;
		}

		container.dataset.mounted = '1';
		createRoot( container ).render( <RiseSetMeridianTable /> );
	} );
}

if ( document.readyState === 'loading' ) {
	document.addEventListener( 'DOMContentLoaded', mountRiseSetMeridian );
} else {
	mountRiseSetMeridian();
}