// HTML → content helpers: WordPress-style autop, HTML → Markdown (for the
// Markdoc rich-text fields) and HTML heading → "*highlight*" text.
import TurndownService from 'turndown';

const BLOCK_TAGS = /^<\/?(p|ul|ol|li|h[1-6]|div|blockquote|table|figure|pre|hr|section|iframe|form|dl)\b/i;

/** Minimal wpautop: ACF WYSIWYG/textarea values are stored without <p> tags. */
export function autop(text) {
	if (!text) return '';
	const s = String(text).replace(/\r\n?/g, '\n').replace(/<!--\s*\/?wp:[^>]*-->/g, '').trim();
	if (!s) return '';
	return s
		.split(/\n\s*\n/)
		.map((chunk) => {
			const c = chunk.trim();
			if (!c) return '';
			// Single newlines inside a paragraph (or inside <li>) are line breaks,
			// except right next to block tags (same rule as WordPress's wpautop).
			const withBreaks = c.replace(
				/(<\/(?:strong|b|em|i|span|a|u)>|[^>\n])\n(?!\s*<\/?(?:ul|ol|li|p|h[1-6]|div|blockquote|table)\b)/g,
				'$1<br>\n',
			);
			return BLOCK_TAGS.test(c) ? withBreaks : `<p>${withBreaks}</p>`;
		})
		.join('\n');
}

const turndown = new TurndownService({
	headingStyle: 'atx',
	bulletListMarker: '-',
	emDelimiter: '_',
	strongDelimiter: '**',
	codeBlockStyle: 'fenced',
	br: '\\',
});
// <span style="font-weight:700"> etc. carry no meaning we can keep; turndown
// already reduces spans to their text. Drop WordPress noise elements entirely.
turndown.remove(['script', 'style', 'noscript']);
// Bold written as <b> inside headings produces "## **Title**" — unwrap it.
turndown.addRule('headingNoBold', {
	filter: (node) => /^H[1-6]$/.test(node.nodeName),
	replacement: (content, node) => {
		const level = Number(node.nodeName[1]);
		const text = content.replace(/\*\*/g, '').replace(/\\\n/g, ' ').trim();
		return text ? `\n\n${'#'.repeat(level)} ${text}\n\n` : '';
	},
});
// WordPress footnote references: <sup data-fn=".."><a href="#..">1</a></sup> → [1]
turndown.addRule('footnoteRef', {
	filter: (node) => node.nodeName === 'SUP' && node.querySelector?.('a[href^="#"]'),
	replacement: (content) => `[${content.replace(/[[\]]/g, '').replace(/\(.*\)$/, '').trim()}]`,
});

/**
 * HTML → Markdown suitable for a Markdoc field.
 * `raw: true` (default) = an ACF/stored value that WordPress would run through
 * wpautop; pass `raw: false` for already-rendered HTML (post content).
 */
export function toMarkdown(html, { rewriteUrl, rewriteSrc = rewriteUrl, raw = true } = {}) {
	if (!html) return '';
	let h = raw ? autop(html) : String(html);
	h = h.replace(/(href|src)="([^"]+)"/g, (m, attr, url) => {
		const fn = attr === 'src' ? rewriteSrc : rewriteUrl;
		return fn ? `${attr}="${fn(url)}"` : m;
	});
	// "<strong>Title<br></strong>" would become broken Markdown ("**Title\ **");
	// move line breaks (and edge spaces) outside inline formatting tags.
	h = h
		.replace(/((?:<br\s*\/?>\s*)+)(<\/(?:strong|b|em|i)>)/gi, '$2$1')
		.replace(/(<(?:strong|b|em|i)(?:\s[^>]*)?>)((?:\s|<br\s*\/?>)+)/gi, '$2$1')
		// Keystatic's Markdoc serializer mangles italic-inside-bold that continues
		// after the italic ("**_A_ b**" → "***A*****b**", losing the space). Split
		// it into two bold runs so a later save in the editor round-trips cleanly.
		.replace(/<(strong|b)>\s*<(em|i)>([^<]*)<\/\2>(\s+)([^<]+?)\s*<\/\1>/gi, '<strong><em>$3</em></strong>$4<strong>$5</strong>')
		.replace(/<(strong|b)>\s*([^<]+?)(\s+)<(em|i)>([^<]*)<\/\4>\s*<\/\1>/gi, '<strong>$2</strong>$3<strong><em>$5</em></strong>');
	// Markdoc treats {% %} as tags; escape any literal ones.
	return turndown
		.turndown(h)
		.replace(/\{%/g, '\\{%')
		.replace(/\n{3,}/g, '\n\n')
		.replace(/[ \t]+\n/g, '\n')
		.trim();
}

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#039;': "'", '&#8217;': '’', '&#8216;': '‘', '&#8220;': '“', '&#8221;': '”', '&#8211;': '–', '&#8212;': '—', '&nbsp;': ' ' };
export const decode = (s) => String(s ?? '').replace(/&[#a-z0-9]+;/gi, (m) => ENTITIES[m] ?? m);

/** "Meet the <span>Team</span>" → "Meet the *Team*"; <br> → newline. */
export function headingToText(html) {
	if (!html) return '';
	return decode(
		String(html)
			.replace(/<br\s*\/?>\s*/gi, '\n')
			.replace(/<span[^>]*>(.*?)<\/span>/gis, '*$1*')
			.replace(/<[^>]+>/g, '')
			.trim(),
	);
}
