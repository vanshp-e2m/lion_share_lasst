// Small rendering helpers shared by the block components.
import Markdoc, { type Config, type Node } from '@markdoc/markdoc';

// Custom Markdoc tags used in content (defined for the editor in keystatic.config.ts).
const MARKDOC: Config = {
	tags: {
		// {% indent level="2" %}…{% /indent %} → WordPress-style indented paragraphs
		indent: {
			render: 'div',
			attributes: { level: { type: String, default: '1' } },
			transform(node, config) {
				const level = Math.min(Math.max(Number(node.attributes.level) || 1, 1), 3);
				return new Markdoc.Tag('div', { class: 'indent', style: `padding-left: ${40 * level}px` }, node.transformChildren(config));
			},
		},
	},
};

/** Markdoc (rich text field) → HTML string. */
export function markdoc(value: { node: Node } | null | undefined): string {
	if (!value?.node) return '';
	return Markdoc.renderers.html(Markdoc.transform(value.node, MARKDOC));
}

export const hasMarkdoc = (value: { node: Node } | null | undefined) => !!markdoc(value).replace(/<[^>]+>/g, '').trim();

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "What We *Do*" → What We <span>Do</span>; newlines → <br>. */
export function highlight(text: string | null | undefined): string {
	if (!text) return '';
	return escapeHtml(text)
		.replace(/\*([^*]+)\*/g, '<span>$1</span>')
		.replace(/\n/g, '<br>');
}

/** Bootstrap row-cols classes from the "Columns per row" field. */
export function rowCols(c: { mobile: string; tablet: string; laptop: string; desktop: string } | undefined): string {
	if (!c) return '';
	return [
		c.mobile && `row-cols-${c.mobile}`,
		c.tablet && `row-cols-sm-${c.tablet}`,
		c.laptop && `row-cols-md-${c.laptop}`,
		c.desktop && `row-cols-lg-${c.desktop}`,
	]
		.filter(Boolean)
		.join(' ');
}

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

/** Section id: the editor's anchor, else a stable generated one. */
let counter = 0;
export const sectionId = (anchor: string | undefined, prefix: string) => anchor || `${prefix}-${++counter}`;
