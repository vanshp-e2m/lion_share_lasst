// Reusable Keystatic field builders shared by every block.
// Option lists mirror ROAR's custom ACF field types (inc/acf-fields.php) so the
// same design choices exist in the editor.
import { fields } from '@keystatic/core';

const opts = (pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));

export const BUTTON_STYLES = opts([
	['btn-primary', 'Primary'], ['btn-secondary', 'Secondary'], ['btn-link', 'Simple link'],
	['btn-light', 'Light'], ['btn-dark', 'Dark'], ['btn-success', 'Success'], ['btn-danger', 'Danger'],
	['btn-warning', 'Warning'], ['btn-info', 'Info'],
	['btn-outline-primary', 'Primary outline'], ['btn-outline-secondary', 'Secondary outline'],
	['btn-outline-light', 'Light outline'], ['btn-outline-dark', 'Dark outline'],
]);
export const BUTTON_SIZES = opts([['btn-normal', 'Normal'], ['btn-sm', 'Small'], ['btn-lg', 'Large']]);
export const HEADING_LEVELS = opts([['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['h4', 'Heading 4'], ['h5', 'Heading 5'], ['h6', 'Heading 6']]);
export const CONTAINER_TYPES = opts([['container', 'Boxed'], ['container-fluid', 'Full width']]);
const COLUMN_COUNTS = opts([['', 'Default'], ...Array.from({ length: 6 }, (_, i): [string, string] => [String(i + 1), `${i + 1} per row`])]);

export const HIGHLIGHT_HELP = 'Wrap words in *asterisks* to show them in the highlight colour. Press Enter for a line break.';

export const headingText = (label = 'Heading') =>
	fields.text({ label, description: HIGHLIGHT_HELP, multiline: true });

export const richText = (label = 'Text') =>
	fields.markdoc.inline({
		label,
		options: { image: false, table: false },
	});

export const link = (label = 'Link') =>
	fields.object(
		{
			label: fields.text({ label: 'Text' }),
			url: fields.text({ label: 'URL', description: 'A page path like /contact-us/, a full https:// link, or mailto:' }),
			newTab: fields.checkbox({ label: 'Open in a new tab', defaultValue: false }),
		},
		{ label, layout: [6, 4, 2] },
	);

export const button = (label = 'Button') =>
	fields.object(
		{
			label: fields.text({ label: 'Text' }),
			url: fields.text({ label: 'URL', description: 'Leave empty to hide the button.' }),
			newTab: fields.checkbox({ label: 'Open in a new tab', defaultValue: false }),
			style: fields.select({ label: 'Style', options: BUTTON_STYLES, defaultValue: 'btn-primary' }),
			size: fields.select({ label: 'Size', options: BUTTON_SIZES, defaultValue: 'btn-normal' }),
			icon: fields.text({ label: 'Bootstrap icon name (optional)', description: 'e.g. arrow-right — see icons.getbootstrap.com' }),
			iconSvg: fields.text({ label: 'Custom SVG icon (optional)', multiline: true }),
		},
		{ label },
	);

export const buttons = (label = 'Buttons') =>
	fields.array(button(), { label, itemLabel: (p) => p.fields.label.value || 'Button' });

export const image = (label = 'Image') =>
	fields.object(
		{
			src: fields.image({ label, directory: 'public/uploads/cms', publicPath: '/uploads/cms/' }),
			alt: fields.text({ label: 'Alt text (describe the image for screen readers)' }),
		},
		{ label },
	);

/** Columns per row at each screen size → Bootstrap row-cols-* classes. */
export const columns = () =>
	fields.object(
		{
			mobile: fields.select({ label: 'Mobile', options: COLUMN_COUNTS, defaultValue: '1' }),
			tablet: fields.select({ label: 'Tablet', options: COLUMN_COUNTS, defaultValue: '' }),
			laptop: fields.select({ label: 'Laptop', options: COLUMN_COUNTS, defaultValue: '' }),
			desktop: fields.select({ label: 'Desktop', options: COLUMN_COUNTS, defaultValue: '' }),
		},
		{ label: 'Columns per row', layout: [3, 3, 3, 3] },
	);

/**
 * Designer-level layout controls (ROAR's "Classes" field groups). Editors can
 * leave these alone; they carry the CSS hooks the design depends on.
 */
export const layout = <Extra extends Record<string, ReturnType<typeof fields.text>> = Record<never, never>>(extra?: Extra) =>
	fields.object(
		{
			sectionClass: fields.text({ label: 'Section CSS class' }),
			container: fields.select({ label: 'Width', options: CONTAINER_TYPES, defaultValue: 'container' }),
			containerClass: fields.text({ label: 'Container CSS class' }),
			rowClass: fields.text({ label: 'Row CSS class' }),
			...(extra ?? ({} as Extra)),
		},
		{ label: 'Layout & styling (advanced)' },
	);

export const anchor = () =>
	fields.text({ label: 'Section ID (optional)', description: 'Lets links jump here, e.g. "get-involved" → /page/#get-involved' });
