// @ts-check
import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import keystatic from '@keystatic/astro';

// Local-only PoC: the Keystatic editor (/keystatic) runs in `astro dev` and
// writes straight to the files in src/content. `astro build` stays fully static
// (no server, no adapter), so the editor is simply not part of the build.
const isDev = process.argv.includes('dev');

// Exact-path redirects from the WordPress Redirection plugin (public/_redirects).
// Wildcard rules stay in _redirects for hosts that support them.
const redirects = Object.fromEntries(
	readFileSync('public/_redirects', 'utf8')
		.split('\n')
		.map((l) => l.trim().split(/\s+/))
		.filter(([from, to]) => from && to && !from.includes('*'))
		.map(([from, to, code]) => [from, { destination: to, status: /** @type {301|302} */ (Number(code) || 301) }]),
);

export default defineConfig({
	site: 'https://lasst.org',
	// 'ignore' (not 'always'): Keystatic's API calls have no trailing slash.
	trailingSlash: 'ignore',
	redirects,
	integrations: [react(), sitemap(), ...(isDev ? [keystatic()] : [])],
	devToolbar: { enabled: false },
});
