import { Marked, type Tokens } from 'marked';

// Markdown as HTML that may go straight into a page of the suite (all tools share one origin): HTML written in the
// text shows as text, links only to web and mail addresses (opening in a new tab), pictures only as their alt text
// – nothing runs and nothing is loaded. For whole documents with their own HTML, the Text Editor's sandboxed preview.

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** A link target the page may open: http(s) and mailto only, after the parser's own decoding */
function safeHref(href: string): string | null {
	try {
		const url = new URL(href);
		return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
	} catch {
		return null;
	}
}

const marked = new Marked({
	gfm: true,
	// A note's lines stay lines
	breaks: true,
	renderer: {
		html: ({ text }: Tokens.HTML | Tokens.Tag) => escape(text),
		image: ({ text }: Tokens.Image) => escape(text),
		link(this: { parser: { parseInline: (tokens: Tokens.Generic[]) => string } }, { href, title, tokens }: Tokens.Link) {
			const inner = this.parser.parseInline(tokens);
			const target = safeHref(href);
			if (!target) return inner;
			return `<a href="${escape(target)}"${title ? ` title="${escape(title)}"` : ''} target="_blank" rel="noopener noreferrer">${inner}</a>`;
		}
	}
});

/** `text` as safe HTML (see above) */
export function safeMarkdown(text: string): string {
	return marked.parse(text, { async: false });
}
