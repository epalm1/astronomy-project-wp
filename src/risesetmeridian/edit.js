/**
 * Retrieves the translation of text.
 */
import { __ } from '@wordpress/i18n';

/**
 * React hook that is used to mark the block wrapper element.
 */
import { useBlockProps } from '@wordpress/block-editor';

/**
 * Editor styles.
 */
import './editor.scss';

import RiseSetMeridianTable from './tousud-loojangud-meridiaan';

/**
 * The edit function describes the structure of the block in the editor.
 *
 * @return {Element} Element to render.
 */
export default function Edit() {
	return (
		<div { ...useBlockProps() }>
			<RiseSetMeridianTable />
		</div>
	);
}