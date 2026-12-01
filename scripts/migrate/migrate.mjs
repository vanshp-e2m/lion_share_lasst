// WordPress (ROAR theme) → Astro/Keystatic content importer.
//
//   node scripts/migrate/migrate.mjs [path/to/wp-export.json] [path/to/wp/uploads]
//
// Reads the JSON written by scripts/export/wp-export.php, and writes:
//   src/content/pages/*.yaml      pages with a `blocks:` list
//   src/content/posts/*.mdoc      blog posts (frontmatter + Markdown)
//   src/content/team/*.yaml       team members
//   src/content/settings/site.yaml
//   public/uploads/cms/*          only the media files the content references
//   public/_redirects             redirects from the Redirection plugin
//   .wp-export/migration-report.md   everything that could not be mapped
//
// Block mapping is per ROAR block (see BLOCKS below); un-flattening the ACF
// data is generic (acf.mjs), so new blocks only need a small mapper.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parse as parseBlocks } from '@wordpress/block-serialization-default-parser';
import YAML from 'yaml';
import { fieldsForBlock, leftoverKeys, unflatten } from './acf.mjs';
import { decode, headingToText, toMarkdown } from './html.mjs';

const EXPORT = process.argv[2] || '.wp-export/wp-export.json';
const UPLOADS = process.argv[3] || 'C:/Users/Vansh Patel/Local Sites/lionshare/app/public/wp-content/uploads';
const OUT = 'src/content';
// Image/file FIELDS must sit where Keystatic looks for them: in a collection
// entry that is <directory>/<entry-slug>/<file> with the value
// "<publicPath>/<entry-slug>/<file>"; in a singleton just <directory>/<file>.
// (Get this wrong and the editor silently saves the field back as empty.)
const FIELD_DIR = 'public/uploads/cms';
const FIELD_URL = '/uploads/cms/';
// Plain links to uploaded files (PDFs in text, button URLs) aren't fields.
const LINK_DIR = 'public/uploads/files';
const LINK_URL = '/uploads/files/';

const wp = JSON.parse(readFileSync(EXPORT, 'utf8'));
const report = { unmappedBlocks: [], leftovers: [], missingMedia: new Set(), notes: [] };
const origins = [wp.site.url, 'https://lasst.org', 'http://lasst.org', 'https://www.lasst.org'].map((o) => o.replace(/\/$/, ''));

// ------------------------------------------------------------------ media + urls
const copied = new Map(); // "<scope>|<uploads path>" → public url
let entry = undefined; // slug of the collection entry being written; undefined = singleton

/** Copy an uploads file into the project. scope: 'field' (image/file field) or 'link'. */
function mediaUrl(relPath, scope = 'field') {
	if (!relPath) return null;
	relPath = decodeURIComponent(relPath.replace(/^\/+/, '').replace(/[?#].*$/, ''));
	const sub = scope === 'field' && entry ? `${entry}/` : '';
	const key = `${scope}|${sub}|${relPath}`;
	if (copied.has(key)) return copied.get(key);
	const src = join(UPLOADS, relPath);
	if (!existsSync(src)) {
		report.missingMedia.add(relPath);
		return null;
	}
	// Flatten "2025/10/name.png" → "2025-10-name.png" (Keystatic filenames have no folders).
	const name = relPath.replace(/\//g, '-');
	const [dir, url] = scope === 'field' ? [join(FIELD_DIR, sub), FIELD_URL + sub] : [LINK_DIR, LINK_URL];
	mkdirSync(dir, { recursive: true });
	copyFileSync(src, join(dir, name));
	copied.set(key, url + name);
	return url + name;
}

/** Make site links relative and move linked uploaded files into the project. */
function rewriteUrl(url) {
	if (!url) return '';
	let u = decode(String(url).trim());
	for (const o of origins) if (u.startsWith(o)) u = u.slice(o.length) || '/';
	const up = u.match(/^\/wp-content\/uploads\/(.+)$/);
	if (up) return mediaUrl(up[1], 'link') || u;
	return u;
}

/**
 * Attachment → { src, alt }. `size` is the theme image size the PHP template
 * requests (e.g. 'img-1400-900'); WordPress falls back to the original file
 * when that crop doesn't exist, and so do we.
 */
function image(id, altFallback = '', size = null) {
	if (typeof id === 'object' && id?.url) {
		const m = rewriteUrl(id.url).match(/^\/uploads\/files\/(.+)$/);
		id = id.id ?? id.ID ?? null;
		if (!id && m) report.notes.push(`Image object without attachment id: ${m[1]}`);
	}
	const att = id && (wp.attachments[id] || wp.attachments[String(id)]);
	if (!att) {
		if (id) report.missingMedia.add(`attachment #${id}`);
		return { src: null, alt: '' };
	}
	const sized = size && att.sizes?.[size];
	return { src: (sized && mediaUrl(sized)) || mediaUrl(att.file), alt: att.alt || altFallback };
}

/** A file FIELD (downloads): attachment id or ACF file array → entry-scoped copy. */
function fileField(f) {
	const id = f && typeof f === 'object' ? f.id ?? f.ID : /^\d+$/.test(String(f ?? '')) ? f : null;
	const att = id && (wp.attachments[id] || wp.attachments[String(id)]);
	if (att) return mediaUrl(att.file, 'field');
	return f ? rewriteUrl(typeof f === 'object' ? f.url : f) : null;
}
/** A video URL stored as a text field — a plain link. */
const fileUrl = (f) => (f && typeof f === 'object' ? rewriteUrl(f.url) : /^\d+$/.test(String(f ?? '')) ? (wp.attachments[f] ? mediaUrl(wp.attachments[f].file, 'link') : '') : rewriteUrl(f));

// ------------------------------------------------------------------ field helpers
const s = (v) => (v === null || v === undefined || v === false ? '' : decode(String(v)));
const html = (v) => (v === null || v === undefined || v === false ? '' : String(v).replace(/\r\n?/g, '\n').trim());
const md = (v) => toMarkdown(v, { rewriteUrl });
const num = (v, d = 0) => (v === '' || v === null || v === undefined ? d : Number(v));
const cols = (...classes) => {
	const n = (c) => (s(c).match(/(\d+)$/) || [])[1] || '';
	const [mobile = '', tablet = '', laptop = '', desktop = ''] = classes.map(n);
	return { mobile: mobile || '1', tablet, laptop, desktop };
};
const linkOf = (l) => ({ label: s(l?.title), url: rewriteUrl(l?.url), newTab: l?.target === '_blank' });
const button = (l, style, size, icon, iconSvg) => ({
	...linkOf(l),
	style: s(style) || 'btn-primary',
	size: s(size) || 'btn-normal',
	icon: s(icon),
	iconSvg: html(iconSvg),
});
const layout = (section, container, containerClass, row, extra = {}) => ({
	sectionClass: s(section),
	container: s(container) || 'container',
	containerClass: s(containerClass),
	rowClass: s(row),
	...extra,
});

// ------------------------------------------------------------------ block mappers
const teamTerm = {};
for (const p of wp.posts.filter((p) => p.type === 'team')) for (const t of p.terms['team-type'] || []) teamTerm[t.id] = t.slug;
const teamSlug = {}; // filled when team files are written

const BLOCKS = {
	'acf/heroes-block': (d) => ({
		discriminant: 'hero',
		value: {
			design: [].concat(d.block_design_cb || []).filter(Boolean),
			width: s(d.content_width_cb) || 'container',
			content: (d.add_content_htb || []).map((row) => {
				if (row.layout === 'text') {
					if (row.content_type === 'p') return { discriminant: 'paragraph', value: { text: html(row.paragraph) } };
					if (row.content_type === 'ul') return { discriminant: 'list', value: { text: md(row.unordered_list) } };
					return { discriminant: 'heading', value: { level: row.content_type || 'h1', text: headingToText(row.heading) } };
				}
				if (row.layout === 'icons') return { discriminant: 'icon', value: { icon: s(row.icon) } };
				if (row.layout === 'buttons')
					return {
						discriminant: 'buttons',
						value: { buttons: (row.add_buttons || []).filter((b) => b.button_txt_link).map((b) => button(b.button_txt_link, b.button_style, b.button_size, b.icon, b.icon_svg)) },
					};
				report.notes.push(`Hero: unknown content row "${row.layout}"`);
				return null;
			}).filter(Boolean),
			media: (() => {
				const m = d.image_htb || {};
				const has = m.image || m.mp4_video || m.youtubevimeo;
				return {
					position: has ? s(m.position) || 'right' : 'none',
					type: s(m.type) || 'image',
					image: image(m.image, '', 'img-1400-900'),
					videoUrl: rewriteUrl(m.mp4_video),
					videoEmbed: html(m.youtubevimeo),
					overlay: s(m.overlay_color_x),
				};
			})(),
		},
	}),

	'acf/fet-text-block': (d) => {
		const c = d.classes_ft || {};
		return {
			discriminant: 'textColumns',
			value: {
				heading: headingToText(d.heading_ft),
				headingLevel: s(d.heading_type_ft) || 'h2',
				columns: (d.text_block_ft || []).map((col) => ({
					text: md(col.text),
					button: button(col.buttons?.linklabel, col.buttons?.style, col.buttons?.size, col.buttons?.icon),
					columnClass: s(col.column_class),
				})),
				perRow: cols(c.normal, c.small, c.medium, c.large),
				layout: layout(c.section, c.container_type, c.container, c.row),
			},
		};
	},

	'acf/features-block': (d) => {
		const f = d.featured_block || {};
		const b = d.box_sizing || {};
		return {
			discriminant: 'features',
			value: {
				design: s(d.block_design_fb),
				intro: {
					show: Array.isArray(d.enable_feature_block) && d.enable_feature_block.length > 0,
					position: s(d.block_position) || 'Top',
					caption: s(f.caption),
					heading: s(f.heading),
					text: html(f.text),
					icon: s(f.icon),
					iconSvg: html(f.icon_content),
					button: button(f.linklabel, f.style, f.size, f.button_icon),
				},
				items: (d.features_boxes || []).map((x) => ({
					icon: s(x.icon),
					iconSvg: html(x.icon_content_x),
					iconPosition: s(x.icon_position) || 'top',
					heading: s(x.heading),
					text: html(x.text),
					button: button(x.linklabel, x.style, x.size, x.button_icon2),
				})),
				perRow: cols(b.normal, b.small_screen, b.medium_screen, b.large_screen),
				layout: {
					sectionClass: s(b.section),
					containerClass: s(b.container),
					leftColumnClass: s(d.left_column_class),
					rightColumnClass: s(d.right_column_class),
				},
			},
		};
	},

	'acf/team-block': (d) => ({
		discriminant: 'team',
		value: {
			heading: s(d.heading_tm),
			text: html(d.text_tm),
			source: d.source_type === 'custom' ? 'pick' : 'group',
			group: teamTerm[[].concat(d.select_type || [])[0]] || 'staff',
			people: [].concat(d.select_members || []).map((id) => teamSlug[id]).filter(Boolean),
			limit: Math.max(0, num(d.number_of_members, 0)),
			perRow: cols(d.row_columns_cs, d.row_small_columns_cs, d.row_medium_columns_cs, d.row_large_columns_cs),
			layout: layout(d.section_cs, d.container_type_cs, d.container_cs, d.row_cs),
		},
	}),

	'acf/cards-block': (d) => ({
		discriminant: 'cards',
		value: {
			intro: {
				show: d.enable_top_text === 'Yes',
				caption: s(d.caption_crd),
				heading: s(d.heading_crd),
				column1: md(d.column_1_text),
				column2: md(d.column_2_text),
				rowClass: s(d.row_crd),
			},
			cards: (d.cards_rp || []).map((c) => ({
				heading: s(c.heading),
				headingLevel: s(c.type) || 'h3',
				style: s(c.card_type) || 'Detailed',
				text: html(c.text),
				image: image(c.image, '', c.card_type === 'Simple' ? 'img-725-650' : 'img-900-500'),
				videoUrl: fileUrl(c.video) || '',
				videoEmbed: html(c.iframe),
				link: linkOf(c.link),
				button: button(c.linklabel, c.style, c.size, c.icon, c.svg_icon_cb),
				popup: { id: s(c.popup_id), heading: s(c.popup_heading), body: md(c.popup_editor) },
			})),
			perRow: cols(d.row_columns_cs, d.row_small_columns_cs, d.row_medium_columns_cs, d.row_large_columns_cs),
			layout: layout(d.section_cs, d.container_type_cs, d.container_cs, d.row_cs),
		},
	}),

	'acf/cta-block': (d) => {
		const c = d.classes_cta || {};
		if (d.cta_action === 'Form') report.notes.push('CTA block uses an embedded form shortcode — not migrated (buttons only).');
		return {
			discriminant: 'cta',
			value: {
				heading: s(d.heading_cta),
				text: html(d.text_cta),
				image: image(d.image_cta, '', 'img-300-300'),
				buttons: (d.buttons_cta || []).filter((b) => b.linklabel).map((b) => button(b.linklabel, b.style, b.size, b.icon, b.icon_svg)),
				layout: layout(c.section, c.container_type, c.container, c.row, { imageClass: s(c.image), textClass: s(c.text), actionClass: s(c.action) }),
			},
		};
	},

	'acf/blog-block': (d) => ({
		discriminant: 'latestPosts',
		value: {
			caption: s(d.caption_blg),
			heading: s(d.heading_blg),
			text: html(d.text_blg),
			button: button(d.button_blg?.linklabel, d.button_blg?.style, d.button_blg?.size, d.button_blg?.icon),
			count: num(d.number_of_posts_blg, 2),
			perRow: cols(d.row_columns_csr, d.row_small_columns_csr, d.row_medium_columns_csr, d.row_large_columns_csr),
		},
	}),

	'acf/contact-form-block': (d) => {
		report.notes.push(`Contact form: Gravity Forms shortcode ${s(d.form_shortcode_cnt)} replaced by a static form (fields copied from GF form #2). Set "Form endpoint" (e.g. Formspree) to make it send.`);
		return {
			discriminant: 'contactForm',
			value: {
				heading: s(d.heading_cnt),
				subheading: s(d.sub_heading_cnt),
				image: image(d.form_image_cnt, '', 'img-550-750'),
				formAction: '',
				submitLabel: 'Send message',
				layout: layout(d.section_gl, d.container_type_gl, d.container_gl, d.row_gl),
			},
		};
	},

	'acf/general-x': (d) => ({
		discriminant: 'general',
		value: {
			sections: (d.block_gr || []).map((g) => ({
				heading: s(g.heading_gr),
				subheading: s(g.sub_heading_gr),
				body: md(g.text_gr),
				links: (g.buttons_gr || []).filter((b) => b.linklabel).map((b) => ({ ...linkOf(b.linklabel), icon: s(b.icon) })),
				resourcesHeading: s(g.resource_heading_r),
				resources: (g.resources_gr || []).filter((r) => r.file).map((r) => ({ label: s(r.label), file: fileField(r.file) })),
			})),
		},
	}),
};

function convertBlocks(content, where) {
	const out = [];
	const walk = (blocks) => {
		for (const b of blocks) {
			if (!b.blockName) {
				if (b.innerHTML.trim()) out.push({ discriminant: 'html', value: { label: 'Classic content', code: html(b.innerHTML) } });
				continue;
			}
			const mapper = BLOCKS[b.blockName];
			if (mapper) {
				const used = new Set();
				const data = unflatten(b.attrs.data || {}, fieldsForBlock(wp.field_groups, b.blockName), '', used);
				const left = leftoverKeys(b.attrs.data || {}, used);
				if (left.length) report.leftovers.push(`${where} ${b.blockName}: ${left.join(', ')}`);
				const block = mapper(data);
				block.value = { anchor: s(b.attrs.anchor), ...block.value };
				out.push(block);
			} else if (b.blockName === 'core/html') {
				out.push({ discriminant: 'html', value: { label: 'Embed', code: html(b.innerHTML) } });
			} else {
				report.unmappedBlocks.push(`${where}: ${b.blockName} (kept as HTML)`);
				out.push({ discriminant: 'html', value: { label: b.blockName, code: html(b.innerHTML) } });
			}
		}
	};
	walk(parseBlocks(content || ''));
	// html blocks have no anchor field
	return out.map((b) => (b.discriminant === 'html' ? { discriminant: 'html', value: { label: b.value.label, code: b.value.code } } : b));
}

// ------------------------------------------------------------------ writers
const yaml = (obj) => YAML.stringify(obj, { lineWidth: 0, blockQuote: 'literal' });
const write = (path, text) => {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, text);
};
const seo = (p) => ({ title: s(p.seo.title), description: s(p.seo.description), noindex: !!p.seo.noindex });

for (const dir of ['pages', 'posts', 'team', 'settings']) rmSync(join(OUT, dir), { recursive: true, force: true });
for (const d of [FIELD_DIR, LINK_DIR]) rmSync(d, { recursive: true, force: true });

// Team first (pages reference team slugs). The theme queries by date, but the
// active "Post Types Order" plugin re-sorts every query by menu_order — that is
// the order visitors actually see, so it is the order we keep.
const team = wp.posts.filter((p) => p.type === 'team').sort((a, b) => a.menu_order - b.menu_order || a.date.localeCompare(b.date));
const orderInGroup = {};
const usedSlugs = new Set();
for (const p of team) {
	const group = p.terms['team-type']?.[0]?.slug || 'staff';
	let slug = p.slug;
	if (usedSlugs.has(slug)) slug = `${slug}-${group}`;
	usedSlugs.add(slug);
	teamSlug[p.id] = slug;
	entry = slug;
	orderInGroup[group] = (orderInGroup[group] ?? -1) + 1;
	write(
		join(OUT, 'team', `${slug}.yaml`),
		yaml({
			name: p.title,
			role: s(p.acf.designation_tt),
			group,
			order: orderInGroup[group],
			photo: image(p.featured_image, p.title, 'large'),
			bio: md(p.content_raw),
		}),
	);
}

// Pages
const TEMPLATES = { 'template-builder.php': 'builder', 'tmp-blog.php': 'blog' };
for (const p of wp.posts.filter((p) => p.type === 'page')) {
	const isHome = p.id === wp.site.page_on_front;
	const template = TEMPLATES[p.template] || 'default';
	const a = p.acf || {};
	entry = isHome ? 'home' : p.slug;
	const page = {
		title: p.title,
		path: isHome ? '/' : p.path,
		template,
		hideTitle: a.hide_page_title_gs === 'Yes',
		header: a.header_color_gs === '_transparent' ? '_transparent' : '_solid',
		blog: {
			subheading: s(a.sub_heading_blg),
			heading: s(a.heading_blg),
			text: html(a.text_blg),
			perPage: num(a.number_of_posts_blg, 8),
			perRow: cols(a.row_columns_csr, a.row_small_columns_csr, a.row_medium_columns_csr, a.row_large_columns_csr),
			backgroundImage: template === 'blog' ? image(p.featured_image, '', 'img-1400-900') : { src: null, alt: '' },
		},
		blocks: convertBlocks(p.content_raw, p.path),
		seo: seo(p),
	};
	if (a.blog_categories_blg?.length) report.notes.push(`Blog page filtered by category IDs ${a.blog_categories_blg} — PoC lists all posts.`);
	write(join(OUT, 'pages', `${isHome ? 'home' : p.slug}.yaml`), yaml(page));
}

// Posts
for (const p of wp.posts.filter((p) => p.type === 'post')) {
	entry = p.slug;
	const front = {
		title: p.title,
		date: p.date.replace(/\+00:00$/, '').slice(0, 16),
		excerpt: s(p.excerpt),
		image: image(p.featured_image, p.title),
		externalLink: rewriteUrl(p.acf.external_link || ''),
		categories: (p.terms.category || []).map((c) => c.name).filter((n) => n !== 'Uncategorized'),
		author: s(p.author),
		seo: seo(p),
	};
	// Images in the body belong to the post's Markdoc image field → entry-scoped.
	const rewriteSrc = (u) => {
		const m = decode(u).match(/\/wp-content\/uploads\/(.+)$/);
		return (m && mediaUrl(m[1], 'field')) || rewriteUrl(u);
	};
	const body = toMarkdown(p.content_html, { rewriteUrl, rewriteSrc, raw: false });
	if (/wp-block-footnotes/.test(p.content_html || '')) report.notes.push(`Post "${p.title}": footnotes converted to plain numbered references (no jump links).`);
	write(join(OUT, 'posts', `${p.slug}.mdoc`), `---\n${yaml(front)}---\n${body}\n`);
}

// Site settings (a singleton: no per-entry folder)
entry = undefined;
const o = wp.theme_options;
const menuById = Object.fromEntries(wp.menus.map((m) => [m.id, m]));
const primary = menuById[wp.site.menu_locations['primary-menu']]?.items || [];
const toItem = (i) => ({ label: s(i.title), url: rewriteUrl(i.url), newTab: i.target === '_blank' });
write(
	join(OUT, 'settings', 'site.yaml'),
	yaml({
		siteName: wp.site.name,
		tagline: s(wp.site.description),
		logo: image(o.header_logo, wp.site.name),
		mobileMenuLogo: image(o.header_2nd_logo, wp.site.name),
		footerLogo: image(o.footer_logo, wp.site.name),
		primaryMenu: primary.filter((i) => !i.parent).map((i) => ({ item: toItem(i), children: primary.filter((c) => c.parent === i.id).map(toItem) })),
		footerMenu: (menuById[wp.site.menu_locations['footer-menu']]?.items || []).filter((i) => !i.parent).map(toItem),
		legalMenu: (menuById[wp.site.menu_locations['privacy-menu']]?.items || []).map(toItem),
		copyright: s(o.copyright_text).replace(/<br\s*\/?>/gi, '\n').replace(/©\s*\d{4}/, '© {year}'),
	}),
);

// Redirects (Cloudflare/Netlify _redirects format; also read by astro.config)
const redirects = wp.redirects
	.map((r) => {
		const to = rewriteUrl(r.action_data);
		if (r.regex === '1') {
			const m = r.url.match(/^\/?\^?(\/[^(]*)\(\.\*\)$/);
			return m ? `${m[1].replace(/^\/\//, '/')}* ${to} ${r.action_code}` : null;
		}
		return `${r.url} ${to} ${r.action_code}`;
	})
	.filter(Boolean);
write('public/_redirects', [...new Set(redirects)].join('\n') + '\n');

// Report
const lines = [
	'# Migration report',
	'',
	`Generated ${new Date().toISOString()} from ${EXPORT}`,
	'',
	`- Pages: ${wp.posts.filter((p) => p.type === 'page').length}`,
	`- Posts: ${wp.posts.filter((p) => p.type === 'post').length}`,
	`- Team members: ${team.length}`,
	`- Media files copied: ${copied.size}`,
	`- Redirects: ${redirects.length}`,
	'',
	`## Unmapped blocks (${report.unmappedBlocks.length})`,
	...report.unmappedBlocks.map((x) => `- ${x}`),
	'',
	`## ACF values with no field definition (${report.leftovers.length})`,
	...report.leftovers.map((x) => `- ${x}`),
	'',
	`## Missing media (${report.missingMedia.size})`,
	...[...report.missingMedia].map((x) => `- ${x}`),
	'',
	'## Notes',
	...[...new Set(report.notes)].map((x) => `- ${x}`),
	'',
];
write('.wp-export/migration-report.md', lines.join('\n'));
console.log(lines.slice(0, 12).join('\n'));
console.log(`unmapped=${report.unmappedBlocks.length} leftovers=${report.leftovers.length} missingMedia=${report.missingMedia.size} → see .wp-export/migration-report.md`);
