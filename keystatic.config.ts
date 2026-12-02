// LASST content model — the single source of truth for both the Keystatic
// editor (/keystatic) and the Astro build (which reads content through
// Keystatic's reader, so every file is validated against this schema).
import { collection, config, fields, singleton } from '@keystatic/core';
import { wrapper } from '@keystatic/core/content-components';
import { pageBlocks } from './src/keystatic/blocks';
import { columns, image, richText } from './src/keystatic/fields';

const seo = fields.object(
	{
		title: fields.text({ label: 'SEO title', description: 'Shown in Google and the browser tab. Empty = page title.' }),
		description: fields.text({ label: 'Meta description', multiline: true }),
		noindex: fields.checkbox({ label: 'Hide from search engines', defaultValue: false }),
	},
	{ label: 'SEO' },
);

const menuItem = (label: string) =>
	fields.object(
		{
			label: fields.text({ label: 'Text' }),
			url: fields.text({ label: 'URL' }),
			newTab: fields.checkbox({ label: 'Open in a new tab', defaultValue: false }),
		},
		{ label, layout: [6, 4, 2] },
	);

const menu = (label: string) =>
	fields.array(menuItem('Link'), { label, itemLabel: (p) => p.fields.label.value || 'Link' });

const dropdownMenu = (label: string) =>
	fields.array(
		fields.object({
			item: menuItem('Link'),
			children: fields.array(menuItem('Sub-link'), { label: 'Dropdown links', itemLabel: (p) => p.fields.label.value }),
		}),
		{ label, itemLabel: (p) => p.fields.item.fields.label.value || 'Link' },
	);

export default config({
	storage: { kind: 'local' },
	ui: {
		brand: { name: 'LASST' },
		navigation: { Content: ['pages', 'posts', 'team'], Site: ['settings'] },
	},
	collections: {
		pages: collection({
			label: 'Pages',
			slugField: 'title',
			path: 'src/content/pages/*',
			format: { data: 'yaml' },
			entryLayout: 'form',
			columns: ['title', 'path'],
			schema: {
				title: fields.slug({ name: { label: 'Page title' }, slug: { label: 'File name' } }),
				path: fields.text({
					label: 'URL',
					description: 'Where the page lives, e.g. /who-we-are/ — use / for the home page.',
					validation: { isRequired: true },
				}),
				blocks: pageBlocks,
				template: fields.select({
					label: 'Template',
					options: [
						{ value: 'builder', label: 'Page builder (full-width blocks)' },
						{ value: 'default', label: 'Simple page (title + content in a column)' },
						{ value: 'blog', label: 'Blog listing' },
					],
					defaultValue: 'builder',
				}),
				hideTitle: fields.checkbox({ label: 'Hide page title (simple pages)', defaultValue: false }),
				header: fields.select({
					label: 'Header style',
					options: [{ value: '_solid', label: 'Solid' }, { value: '_transparent', label: 'Transparent (over the hero)' }],
					defaultValue: '_solid',
				}),
				footer: fields.select({
					label: 'Footer style',
					options: [{ value: 'full', label: 'Full (logo, menus, copyright)' }, { value: 'copyright', label: 'Copyright only (landing page)' }],
					defaultValue: 'full',
				}),
				blog: fields.object(
					{
						subheading: fields.text({ label: 'Sub-heading' }),
						heading: fields.text({ label: 'Heading' }),
						text: fields.text({ label: 'Text', multiline: true }),
						perPage: fields.integer({ label: 'Posts per page', defaultValue: 8 }),
						perRow: columns(),
						backgroundImage: image('Header background image'),
					},
					{ label: 'Blog listing settings (Blog listing template only)' },
				),
				seo,
			},
		}),
		posts: collection({
			label: 'Blog posts',
			slugField: 'title',
			path: 'src/content/posts/*',
			format: { contentField: 'content' },
			entryLayout: 'content',
			columns: ['title', 'date'],
			schema: {
				title: fields.slug({ name: { label: 'Title' } }),
				date: fields.datetime({ label: 'Publish date', validation: { isRequired: true } }),
				excerpt: fields.text({ label: 'Excerpt', multiline: true }),
				image: image('Featured image'),
				externalLink: fields.text({ label: 'External link', description: 'If set, the post card links here (e.g. a Substack post) instead of this page.' }),
				categories: fields.array(fields.text({ label: 'Category' }), { label: 'Categories', itemLabel: (p) => p.value }),
				author: fields.text({ label: 'Author' }),
				seo,
				content: fields.markdoc({
					label: 'Content',
					extension: 'mdoc',
					options: { image: { directory: 'public/uploads/cms', publicPath: '/uploads/cms/' } },
					components: {
						// WordPress's "increase indent" button (padding-left 40px per level).
						indent: wrapper({
							label: 'Indent',
							description: 'Indent the paragraphs inside, e.g. for quoted text.',
							schema: {
								level: fields.select({
									label: 'Indent',
									options: [
										{ label: '1 step (40px)', value: '1' },
										{ label: '2 steps (80px)', value: '2' },
										{ label: '3 steps (120px)', value: '3' },
									],
									defaultValue: '1',
								}),
							},
						}),
					},
				}),
			},
		}),
		team: collection({
			label: 'Team members',
			slugField: 'name',
			path: 'src/content/team/*',
			format: { data: 'yaml' },
			columns: ['name', 'role'],
			schema: {
				name: fields.slug({ name: { label: 'Name' } }),
				role: fields.text({ label: 'Role / title' }),
				group: fields.select({
					label: 'Group',
					options: [{ value: 'staff', label: 'Staff' }, { value: 'board-members', label: 'Board members' }],
					defaultValue: 'staff',
				}),
				order: fields.integer({ label: 'Order within group (lower first)', defaultValue: 0 }),
				photo: image('Photo'),
				bio: richText('Bio'),
			},
		}),
	},
	singletons: {
		settings: singleton({
			label: 'Site settings',
			path: 'src/content/settings/site',
			format: { data: 'yaml' },
			schema: {
				siteName: fields.text({ label: 'Site name' }),
				tagline: fields.text({ label: 'Default meta description', multiline: true }),
				logo: image('Header logo'),
				mobileMenuLogo: image('Mobile menu logo'),
				footerLogo: image('Footer logo'),
				primaryMenu: dropdownMenu('Main menu'),
				footerMenu: menu('Footer menu'),
				legalMenu: menu('Footer legal links'),
				copyright: fields.text({ label: 'Footer copyright text', multiline: true, description: 'Use {year} for the current year.' }),
			},
		}),
	},
});
