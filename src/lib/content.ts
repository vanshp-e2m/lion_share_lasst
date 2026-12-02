// Reads all content through Keystatic's reader, so the build validates every
// file against keystatic.config.ts (a bad edit fails the build, not the page).
import { createReader } from '@keystatic/core/reader';
import keystaticConfig from '../../keystatic.config';
import { markdoc } from './render';

export const reader = createReader(process.cwd(), keystaticConfig);

export type Settings = NonNullable<Awaited<ReturnType<typeof reader.singletons.settings.read>>>;
export type Page = NonNullable<Awaited<ReturnType<typeof reader.collections.pages.read>>>;
export type Block = Page['blocks'][number];
export type BlockOf<K extends Block['discriminant']> = Extract<Block, { discriminant: K }>['value'];
export type TeamMember = NonNullable<Awaited<ReturnType<typeof reader.collections.team.read>>> & { slug: string };

// Cache reads only for `astro build` (dozens of pages share them). In
// `astro dev` read fresh on every request, so a saved or pulled file shows on
// the next refresh.
const CACHE = import.meta.env.PROD;

let settingsCache: Promise<Settings> | undefined;
export function getSettings(): Promise<Settings> {
	const load = async () => {
		const s = await reader.singletons.settings.read();
		if (!s) throw new Error('src/content/settings/site.yaml is missing');
		return s;
	};
	return CACHE ? (settingsCache ??= load()) : load();
}

export async function getPages() {
	return reader.collections.pages.all();
}

export async function getTeam(): Promise<TeamMember[]> {
	const all = await reader.collections.team.all();
	return all.map((e) => ({ ...e.entry, slug: e.slug })).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Posts newest first, with their URL (WordPress-style /YYYY/MM/DD/slug/). */
let postsCache: Promise<Awaited<ReturnType<typeof loadPosts>>> | undefined;
export function getPosts() {
	return CACHE ? (postsCache ??= loadPosts()) : loadPosts();
}

async function loadPosts() {
	const all = await reader.collections.posts.all();
	const posts = await Promise.all(
		all.map(async (e) => ({
			...e.entry,
			slug: e.slug,
			url: postUrl(e.slug, e.entry.date),
			// Like WordPress's the_excerpt(): the manual excerpt, else the first 20 words
			// (ROAR sets excerpt_length to 20).
			excerpt: e.entry.excerpt || autoExcerpt(markdoc(await e.entry.content())),
		})),
	);
	return posts.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function autoExcerpt(html: string, words = 20) {
	const text = html.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, (m) => ({ '&amp;': '&', '&quot;': '"', '&#39;': "'", '&lt;': '<', '&gt;': '>' })[m] ?? ' ').replace(/\s+/g, ' ').trim();
	const list = text.split(' ');
	return list.length > words ? `${list.slice(0, words).join(' ')} […]` : text;
}

export function postUrl(slug: string, date: string | null) {
	const d = (date || '').slice(0, 10).split('-');
	return d.length === 3 ? `/${d[0]}/${d[1]}/${d[2]}/${slug}/` : `/blog/${slug}/`;
}

export type Post = Awaited<ReturnType<typeof getPosts>>[number];
