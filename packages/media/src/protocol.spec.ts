import { describe, expect, it } from 'vitest';
import { fromPlayer, insidePath, toPlayer } from './protocol.js';

// Another device may send anything: what isn't a message is dropped, values are bounded, and a path never leads a
// remote control out of the folder it was told.

describe('messages between a player and its remote controls', () => {
	it('keeps paths inside the session folder', () => {
		for (const ok of ['a.jpg', 'Trip/b c.mp4', 'Ü/ö.flac']) expect(insidePath(ok)).toBe(ok);
		for (const bad of ['/etc/x', '../x.jpg', 'a/../../x', 'a//b', './a', 'a\\..\\b', '', 'a\0b', 42, null]) expect(insidePath(bad)).toBeNull();
		const items = fromPlayer({ t: 'items', list: 'l', items: [{ name: 'x', kind: 'image', path: '../../secret.jpg', size: 1, modified: 2 }] });
		expect(items).toEqual({ t: 'items', list: 'l', items: [{ name: 'x', kind: 'image', path: null, size: 1 }] });
	});

	it('drops what is not a message and bounds the values', () => {
		expect(toPlayer({ t: 'go', index: 2.7 })).toEqual({ t: 'go', index: 2 });
		expect(toPlayer({ t: 'seek', time: -5 })).toEqual({ t: 'seek', time: 0 });
		for (const bad of [null, 'go', { t: 'go', index: -1 }, { t: 'go', index: 'x' }, { t: 'play' }, { t: 'repeat', mode: 'twice' }, { t: 'end' }]) expect(toPlayer(bad)).toBeNull();
		expect(fromPlayer({ t: 'items', list: 'l', items: [{ name: 'x', kind: 'script', path: 'a' }] })).toBeNull();
		expect(fromPlayer({ t: 'items', list: 'l', items: Array.from({ length: 5001 }, () => ({ name: 'x', kind: 'image' })) })).toBeNull();
		expect(fromPlayer({ t: 'state', list: 'l', index: 1 })).toBeNull();
	});
});
