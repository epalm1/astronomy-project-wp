/**
 * Registers a new block provided a unique name and an object defining its behavior.
 *
 * @see https://developer.wordpress.org/block-editor/reference-guides/packages/packages-blocks/
 */
import { registerBlockType } from '@wordpress/blocks';

/**
 * Block styles.
 */
import './style.scss';

import Edit from './edit';
import save from './save';
import metadata from './block.json';

/**
 * Registers the rise, meridian and set block.
 */
registerBlockType( metadata.name, {
	edit: Edit,
	save,
} );