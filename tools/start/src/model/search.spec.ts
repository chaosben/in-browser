import { describe, expect, it } from 'vitest';
import { searchesOf, searchUrl, templateProblem } from './search.js';

describe('searches', () => {
	it('puts the term in encoded, and refuses addresses without a place for it or of another kind', () => {
		expect(searchUrl('https://example.org/find?q=%s&x=1', 'a&b c/ä#')).toBe('https://example.org/find?q=a%26b%20c%2F%C3%A4%23&x=1');
		expect(searchUrl('https://example.org/find?q=%s', '  ')).toBeNull();
		expect(['https://example.org/find', 'javascript:alert(%s)', 'data:text/html,%s'].map(templateProblem)).toEqual(['placeholder', 'address', 'address']);
		const shown = searchesOf({ searches: [{ id: 'a', preset: 'wikipedia' }, { id: 'b', url: 'javascript:%s' }, { id: 'c', preset: 'gone' }] }, 'de');
		expect(shown.map((s) => s.url)).toEqual(['https://de.wikipedia.org/w/index.php?search=%s']);
	});
});
