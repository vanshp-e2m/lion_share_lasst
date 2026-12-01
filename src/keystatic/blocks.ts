// The page-builder blocks. One entry per ROAR block LASST uses (plus an HTML
// embed). Each becomes a choice in the "Add block" menu; editors drag blocks
// to reorder them. The Astro component for each lives in
// src/components/blocks/<Name>.astro and is picked by BlockRenderer.astro.
import { fields } from '@keystatic/core';
import {
	anchor, button, buttons, columns, headingText, HEADING_LEVELS, image, layout, link, richText, CONTAINER_TYPES,
} from './fields';

const plain = (s: string | null | undefined, fallback: string) => (s || '').replace(/[*<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || fallback;

// ---------------------------------------------------------------- Hero
const hero = fields.object({
	anchor: anchor(),
	design: fields.multiselect({
		label: 'Design (one or more style presets)',
		options: [
			{ value: 'home-hero', label: 'Home hero' },
			{ value: 'side-by-side', label: 'Side by side' },
			{ value: 'about-hero', label: 'About hero' },
			{ value: 'what-we-do-hero', label: 'What we do hero' },
			{ value: 'documents-hero', label: 'Documents hero' },
			{ value: 'landing-hero', label: 'Landing hero' },
			{ value: 'img-content-team', label: 'Image + content (team)' },
		],
		defaultValue: ['side-by-side'],
	}),
	width: fields.select({ label: 'Width', options: CONTAINER_TYPES, defaultValue: 'container' }),
	content: fields.blocks(
		{
			heading: {
				label: 'Heading',
				itemLabel: (p) => `Heading: ${plain(p.fields.text.value, '…')}`,
				schema: fields.object({
					level: fields.select({ label: 'Level', options: HEADING_LEVELS, defaultValue: 'h1' }),
					text: headingText(),
				}),
			},
			paragraph: {
				label: 'Paragraph',
				itemLabel: (p) => `Paragraph: ${plain(p.fields.text.value, '…')}`,
				schema: fields.object({ text: fields.text({ label: 'Text', multiline: true }) }),
			},
			list: {
				label: 'Bullet list',
				itemLabel: () => 'Bullet list',
				schema: fields.object({ text: richText('List (bold text is highlighted)') }),
			},
			buttons: {
				label: 'Buttons',
				itemLabel: (p) => `Buttons: ${p.fields.buttons.elements.map((b) => b.fields.label.value).join(', ')}`,
				schema: fields.object({ buttons: buttons() }),
			},
			icon: {
				label: 'Icon',
				itemLabel: (p) => `Icon: ${p.fields.icon.value}`,
				schema: fields.object({ icon: fields.text({ label: 'Bootstrap icon name' }) }),
			},
		},
		{ label: 'Hero content' },
	),
	media: fields.object(
		{
			position: fields.select({
				label: 'Media position',
				options: [
					{ value: 'none', label: 'No media' },
					{ value: 'left', label: 'Left of text' },
					{ value: 'right', label: 'Right of text' },
					{ value: 'top', label: 'Above text' },
					{ value: 'bottom', label: 'Below text' },
					{ value: 'background', label: 'Background' },
					{ value: 'parallax', label: 'Parallax background' },
				],
				defaultValue: 'none',
			}),
			type: fields.select({ label: 'Media type', options: [{ value: 'image', label: 'Image' }, { value: 'video', label: 'Video' }], defaultValue: 'image' }),
			image: image(),
			videoUrl: fields.text({ label: 'MP4 video URL' }),
			videoEmbed: fields.text({ label: 'YouTube/Vimeo embed code', multiline: true }),
			overlay: fields.select({
				label: 'Background overlay',
				options: [{ value: '', label: 'None' }, { value: '_darkOL', label: 'Dark' }, { value: '_whiteOL', label: 'Light' }, { value: '_NOL', label: 'No overlay' }],
				defaultValue: '',
			}),
		},
		{ label: 'Image or video' },
	),
});

// ---------------------------------------------------------------- Text columns (ROAR "Feature Text")
const textColumns = fields.object({
	anchor: anchor(),
	heading: headingText('Heading (optional)'),
	headingLevel: fields.select({ label: 'Heading level', options: HEADING_LEVELS, defaultValue: 'h2' }),
	columns: fields.array(
		fields.object({
			text: richText(),
			button: button(),
			columnClass: fields.text({ label: 'Column CSS class (advanced)' }),
		}),
		{ label: 'Text columns', itemLabel: (p) => `Column${p.fields.columnClass.value ? ' · ' + p.fields.columnClass.value : ''}` },
	),
	perRow: columns(),
	layout: layout(),
});

// ---------------------------------------------------------------- Feature boxes
const featureItem = fields.object({
	icon: fields.text({ label: 'Bootstrap icon name (optional)' }),
	iconSvg: fields.text({ label: 'Custom SVG icon (optional)', multiline: true }),
	iconPosition: fields.select({ label: 'Icon position', options: [{ value: 'top', label: 'Top' }, { value: 'left', label: 'Left' }], defaultValue: 'top' }),
	heading: fields.text({ label: 'Heading' }),
	text: fields.text({ label: 'Text', multiline: true }),
	button: button(),
});

const features = fields.object({
	anchor: anchor(),
	design: fields.select({
		label: 'Design',
		options: [{ value: '', label: 'Default' }, { value: 'about-features', label: 'About (values)' }, { value: 'get-involved', label: 'Get involved' }],
		defaultValue: '',
	}),
	intro: fields.object(
		{
			show: fields.checkbox({ label: 'Show intro', defaultValue: true }),
			position: fields.select({ label: 'Intro position', options: [{ value: 'Top', label: 'Above the boxes' }, { value: 'Left', label: 'Left of the boxes' }], defaultValue: 'Top' }),
			caption: fields.text({ label: 'Caption (small text above heading)' }),
			heading: fields.text({ label: 'Heading' }),
			text: fields.text({ label: 'Text', multiline: true }),
			icon: fields.text({ label: 'Bootstrap icon name (optional)' }),
			iconSvg: fields.text({ label: 'Custom SVG icon (optional)', multiline: true }),
			button: button(),
		},
		{ label: 'Intro' },
	),
	items: fields.array(featureItem, { label: 'Feature boxes', itemLabel: (p) => p.fields.heading.value || 'Box' }),
	perRow: columns(),
	layout: fields.object(
		{
			sectionClass: fields.text({ label: 'Section CSS class' }),
			containerClass: fields.text({ label: 'Container CSS class' }),
			leftColumnClass: fields.text({ label: 'Left column class (intro on left)' }),
			rightColumnClass: fields.text({ label: 'Right column class (intro on left)' }),
		},
		{ label: 'Layout & styling (advanced)' },
	),
});

// ---------------------------------------------------------------- Team
const team = fields.object({
	anchor: anchor(),
	heading: fields.text({ label: 'Heading' }),
	text: fields.text({ label: 'Text', multiline: true }),
	source: fields.select({
		label: 'Which people to show',
		options: [{ value: 'group', label: 'Everyone in a group' }, { value: 'pick', label: 'Pick people' }],
		defaultValue: 'group',
	}),
	group: fields.select({
		label: 'Group',
		options: [{ value: 'staff', label: 'Staff' }, { value: 'board-members', label: 'Board members' }],
		defaultValue: 'staff',
	}),
	people: fields.multiRelationship({ label: 'People (when picking)', collection: 'team' }),
	limit: fields.integer({ label: 'Max people (0 = all)', defaultValue: 0 }),
	perRow: columns(),
	layout: layout(),
});

// ---------------------------------------------------------------- Cards
const cards = fields.object({
	anchor: anchor(),
	intro: fields.object(
		{
			show: fields.checkbox({ label: 'Show heading area', defaultValue: false }),
			caption: fields.text({ label: 'Caption' }),
			heading: fields.text({ label: 'Heading' }),
			column1: richText('Text column 1'),
			column2: richText('Text column 2'),
			rowClass: fields.text({ label: 'Row CSS class (advanced)' }),
		},
		{ label: 'Heading area' },
	),
	cards: fields.array(
		fields.object({
			heading: fields.text({ label: 'Heading' }),
			headingLevel: fields.select({ label: 'Heading level', options: HEADING_LEVELS, defaultValue: 'h3' }),
			style: fields.select({ label: 'Card style', options: [{ value: 'Detailed', label: 'Detailed (image, text, button, popup)' }, { value: 'Simple', label: 'Simple (image + heading link)' }], defaultValue: 'Detailed' }),
			text: fields.text({ label: 'Text', multiline: true }),
			image: image(),
			videoUrl: fields.text({ label: 'MP4 video URL (instead of image)' }),
			videoEmbed: fields.text({ label: 'Video embed code (instead of image)', multiline: true }),
			link: link('Card link (simple cards)'),
			button: button('Button (detailed cards)'),
			popup: fields.object(
				{
					id: fields.text({ label: 'Popup ID', description: 'Point the button URL at #<this id> to open the popup' }),
					heading: fields.text({ label: 'Popup heading' }),
					body: richText('Popup text'),
				},
				{ label: 'Popup (detailed cards)' },
			),
		}),
		{ label: 'Cards', itemLabel: (p) => p.fields.heading.value || 'Card' },
	),
	perRow: columns(),
	layout: layout(),
});

// ---------------------------------------------------------------- Call to action
const cta = fields.object({
	anchor: anchor(),
	heading: fields.text({ label: 'Heading' }),
	text: fields.text({ label: 'Text', multiline: true }),
	image: image(),
	buttons: buttons(),
	layout: layout({
		imageClass: fields.text({ label: 'Image column class' }),
		textClass: fields.text({ label: 'Text column class' }),
		actionClass: fields.text({ label: 'Button column class' }),
	}),
});

// ---------------------------------------------------------------- Latest posts
const latestPosts = fields.object({
	anchor: anchor(),
	caption: fields.text({ label: 'Caption' }),
	heading: fields.text({ label: 'Heading' }),
	text: fields.text({ label: 'Text', multiline: true }),
	button: button(),
	count: fields.integer({ label: 'Number of posts', defaultValue: 2 }),
	perRow: columns(),
});

// ---------------------------------------------------------------- Contact form
const contactForm = fields.object({
	anchor: anchor(),
	heading: fields.text({ label: 'Heading' }),
	subheading: fields.text({ label: 'Sub-heading', multiline: true }),
	image: image(),
	formAction: fields.text({
		label: 'Form endpoint',
		description: 'Where submissions are sent, e.g. a Formspree URL (https://formspree.io/f/xxxx). Empty = form shows but cannot be sent.',
	}),
	submitLabel: fields.text({ label: 'Submit button text', defaultValue: 'Send message' }),
	layout: layout(),
});

// ---------------------------------------------------------------- General content (long-form text + resources)
const general = fields.object({
	anchor: anchor(),
	sections: fields.array(
		fields.object({
			heading: fields.text({ label: 'Heading' }),
			subheading: fields.text({ label: 'Sub-heading' }),
			body: richText('Body'),
			links: fields.array(
				fields.object({
					label: fields.text({ label: 'Text' }),
					url: fields.text({ label: 'URL' }),
					newTab: fields.checkbox({ label: 'Open in a new tab', defaultValue: false }),
					icon: fields.text({ label: 'Bootstrap icon name (optional)' }),
				}),
				{ label: 'Links', itemLabel: (p) => p.fields.label.value || 'Link' },
			),
			resourcesHeading: fields.text({ label: 'Downloads heading' }),
			resources: fields.array(
				fields.object({
					label: fields.text({ label: 'Label' }),
					file: fields.file({ label: 'File', directory: 'public/uploads/cms', publicPath: '/uploads/cms/' }),
				}),
				{ label: 'Downloads', itemLabel: (p) => p.fields.label.value || 'File' },
			),
		}),
		{ label: 'Sections', itemLabel: (p) => p.fields.heading.value || 'Section' },
	),
});

// ---------------------------------------------------------------- Raw HTML embed
const html = fields.object({
	label: fields.text({ label: 'Label (only shown in the editor)' }),
	code: fields.text({ label: 'HTML / embed code', multiline: true }),
});

export const pageBlocks = fields.blocks(
	{
		hero: { label: 'Hero', schema: hero, itemLabel: (p) => `Hero · ${plain(p.fields.content.elements.find((e) => e.discriminant === 'heading')?.value.fields.text?.value as string, p.fields.design.value.join(' '))}` },
		textColumns: { label: 'Text columns', schema: textColumns, itemLabel: (p) => `Text · ${plain(p.fields.heading.value, p.fields.anchor.value || `${p.fields.columns.elements.length} column(s)`)}` },
		features: { label: 'Feature boxes', schema: features, itemLabel: (p) => `Features · ${plain(p.fields.intro.fields.heading.value, `${p.fields.items.elements.length} boxes`)}` },
		team: { label: 'Team', schema: team, itemLabel: (p) => `Team · ${p.fields.heading.value || p.fields.group.value}` },
		cards: { label: 'Cards', schema: cards, itemLabel: (p) => `Cards · ${p.fields.intro.fields.heading.value || p.fields.cards.elements.length + ' cards'}` },
		cta: { label: 'Call to action', schema: cta, itemLabel: (p) => `CTA · ${p.fields.heading.value || p.fields.buttons.elements[0]?.fields.label.value || ''}` },
		latestPosts: { label: 'Latest posts', schema: latestPosts, itemLabel: (p) => `Latest posts · ${p.fields.heading.value}` },
		contactForm: { label: 'Contact form', schema: contactForm, itemLabel: (p) => `Contact form · ${p.fields.heading.value}` },
		general: { label: 'Long-form text', schema: general, itemLabel: (p) => `Text · ${p.fields.sections.elements[0]?.fields.heading.value || ''}` },
		html: { label: 'HTML embed', schema: html, itemLabel: (p) => `HTML · ${p.fields.label.value || 'embed'}` },
	},
	{ label: 'Page content' },
);
