/**
 * React hook that is used to mark the block wrapper element.
 *
 * @see https://developer.wordpress.org/reference/packages/packages-block-editor/
 */
import { useBlockProps } from '@wordpress/block-editor';

/**
 * The save function defines the markup saved into post_content.
 *
 * @return {Element} Element to render.
 */
export default function save() {
	return (
		<div
			{ ...useBlockProps.save( {
				className: 'eas-risesetmeridian-mount',
			} ) }
		/>
	);
}