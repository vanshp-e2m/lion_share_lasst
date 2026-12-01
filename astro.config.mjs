// @ts-check
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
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

// In `astro dev`, Astro builds its list of URLs (getStaticPaths) once at
// startup, so a newly added post or page 404s until the server restarts.
// When a content file is ADDED or REMOVED (edits already refresh live), signal
// a config change — Astro's own trigger for a quick dev-server restart.
/** @type {import('astro').AstroIntegration} */
const reloadRoutesOnContentChange = {
	name: 'lasst:reload-routes-on-content-change',
	hooks: {
		'astro:server:setup': ({ server, logger }) => {
			const config = fileURLToPath(import.meta.url);
			const content = fileURLToPath(new URL('./src/content/', import.meta.url));
			/** @param {string} file */
			const onContent = (file) => {
				if (!file.startsWith(content)) return;
				logger.info(`content file added/removed (${file.slice(content.length)}) — reloading routes`);
				server.watcher.emit('change', config);
			};
			server.watcher.on('add', onContent);
			server.watcher.on('unlink', onContent);
		},
	},
};

export default defineConfig({
	site: 'https://lasst.org',
	// 'ignore' (not 'always'): Keystatic's API calls have no trailing slash.
	trailingSlash: 'ignore',
	redirects,
	integrations: [react(), sitemap(), reloadRoutesOnContentChange, ...(isDev ? [keystatic()] : [])],
	devToolbar: { enabled: false },
});
