
import { useBlockProps } from '@wordpress/block-editor';
import EarthSeasons from './earthSeasons';
import './editor.scss';

export default function Edit() {
	return (
		<div { ...useBlockProps() }>
			<EarthSeasons />
		</div>
	);
}
