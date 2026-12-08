import { describe, expect, it } from 'vitest';
import { mergeOpened } from './recent.js';

describe('recently opened in all tools', () => {
	it('puts timed entries first, keeps entries from before times were kept, and counts a path once', () => {
		const merged = mergeOpened([
			{ tool: 'pdf-editor', recent: ['/a.pdf', '/old.pdf'], opened: { '/a.pdf': 300 } },
			{ tool: 'text-editor', recent: ['/notes.md', '/old.txt'], opened: { '/notes.md': 500 } },
			{ tool: 'screen-capture', recent: [], opened: { '/Clip.screencapture': 100 } }
		]);
		expect(merged.map((d) => [d.path, d.opened])).toEqual([
			['/notes.md', 500],
			['/a.pdf', 300],
			['/Clip.screencapture', 100],
			['/old.pdf', 0],
			['/old.txt', 0]
		]);
	});
});
