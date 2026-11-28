
import { useBlockProps } from '@wordpress/block-editor';
import './editor.scss';
import MoonPhases from './moonPhases';

export default function Edit() {
	return (
		<div { ...useBlockProps() }>
			<MoonPhases />
		</div>
	);
}
