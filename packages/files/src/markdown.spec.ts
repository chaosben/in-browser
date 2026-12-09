import { describe, expect, it } from 'vitest';
import { safeMarkdown } from './markdown.js';

describe('safe markdown', () => {
	it('never renders HTML of the text, scripts in links or pictures', () => {
		const html = safeMarkdown(
			'# Hi\n\n<script>alert(1)</script>\n\n**bold** <img src=x onerror=alert(1)>\n\n[a](javascript:alert(1)) [b](https://example.org/?q=1) [c](mailto:me@example.org) ![pic](https://example.org/p.png)'
		);
		expect(html).toContain('<h1>Hi</h1>');
		expect(html).toContain('<strong>bold</strong>');
		expect(html).not.toMatch(/<script|<img|javascript:/i);
		expect(html).toContain('&lt;script&gt;');
		expect(html).toContain('<a href="https://example.org/?q=1" target="_blank" rel="noopener noreferrer">b</a>');
		expect(html).toContain('href="mailto:me@example.org"');
		expect(html).toContain('pic');
	});
});
