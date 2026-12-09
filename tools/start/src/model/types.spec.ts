import { describe, expect, it } from 'vitest';
import { healLayout, isReadBy, NEWER, placeInPage, resizeInPage, newWidget, parseLayout, parseWidget, pruneRead, type Density, type StoredLayout } from './types.js';
import { everyFor } from './feeds.js';

describe('the start page’s files', () => {
	// Rows of 8 px: a small widget is 14 rows high; 12 units across, a third is 4
	const item = (id: string, x: number, y: number, w = 4, h = 14) => ({ id, x, y, w, h });

	it('heals the layout: unknown ids and second places out, missing widgets below on the first page, nothing overlapping or hanging', () => {
		const page = (id: string, density: Density | null, items: ReturnType<typeof item>[]) => ({ id, name: '', density, items });
		expect(healLayout(null, ['b', 'a'])).toEqual({ pages: [page('main', 'normal', [item('a', 0, 0, 4, 42), item('b', 4, 0, 4, 42)])] });
		const stored = { pages: [page('p', 'roomy', [item('x', 0, 0), item('a', 8, 21, 14), item('c', 0, 7)]), page('q', null, [item('a', 0, 0), item('b', 4, 35, 20, 7)])] };
		const healed = healLayout(stored, ['a', 'b', 'c'], (id) => (id === 'b' ? 'compact' : undefined));
		expect(healed).toEqual({ pages: [page('p', 'roomy', [item('c', 0, 0), item('a', 0, 14, 12)]), page('q', 'compact', [item('b', 0, 0, 12, 14)])] });
	});

	it('lets a dragged widget pass another one when its top (up) or bottom (down) passes the other’s middle, and the rest make room', () => {
		const page = { id: 'p', name: '', density: 'normal' as const, items: [item('a', 0, 0), item('c', 4, 0, 4, 28), item('b', 0, 14)] };
		expect(placeInPage(page, 'a', 0, 7).items).toEqual(page.items);
		expect(placeInPage(page, 'a', 0, 21).items).toEqual([item('b', 0, 0), item('c', 4, 0, 4, 28), item('a', 0, 14)]);
		expect(placeInPage(page, 'a', 4, 0).items).toEqual([item('b', 0, 0), item('a', 4, 0), item('c', 4, 14, 4, 28)]);
		// A tall widget reaches the top above a small one (its middle never could)
		const tall = { ...page, items: [item('s', 0, 0, 4, 14), item('t', 0, 14, 4, 63)] };
		expect(placeInPage(tall, 't', 0, 0).items).toEqual([item('t', 0, 0, 4, 63), item('s', 0, 63, 4, 14)]);
		expect(resizeInPage(page, 'a', { w: 8 }).items).toEqual([item('a', 0, 0, 8), item('b', 0, 14), item('c', 4, 14, 4, 28)]);
	});

	it('reads version 1 and the first form in units, with the density most widgets of a page had, and never takes a newer layout for its own', () => {
		const first = JSON.stringify({ format: 'start-layout', version: 1, columns: 2, order: [['a', 'c'], ['b']] });
		expect((healLayout(parseLayout(first) as StoredLayout, ['a', 'b', 'c']).pages[0].items).map((i) => [i.id, i.x, i.y, i.w])).toEqual([['a', 0, 0, 6], ['b', 6, 0, 6], ['c', 0, 42, 6]]);
		const v1 = JSON.stringify({ format: 'start-layout', version: 1, pages: [{ id: 'p', name: 'News', columns: 3, items: [{ id: 'a', x: 1, y: 0, w: 2, h: 14 }, { id: 'b', x: 0, y: 14, w: 1, h: 14 }] }] });
		const densities: Record<string, string> = { a: 'roomy', b: 'roomy' };
		expect(healLayout(parseLayout(v1) as StoredLayout, ['a', 'b'], (id) => densities[id])).toEqual({ pages: [{ id: 'p', name: 'News', density: 'roomy', items: [item('b', 0, 0), item('a', 4, 0, 8)] }] });
		expect(parseLayout(JSON.stringify({ format: 'start-layout', version: 3, pages: [] }))).toBe(NEWER);
	});

	it('keeps a widget of a newer version as it is, and unknown fields of known ones', () => {
		expect(parseWidget(JSON.stringify({ ...newWidget('feed', 'News', {}), version: 2 }))).toEqual({ problem: 'newer' });
		expect(parseWidget('{"broken"')).toEqual({ problem: 'unknown' });
		const file = parseWidget(JSON.stringify({ ...newWidget('weather', 'Later', { city: 'Berlin' }), extra: 1 }));
		expect(file).toMatchObject({ widget: { type: 'weather', config: { city: 'Berlin' }, extra: 1 } });
	});

	it('counts an entry read by any reader, and prunes only a reader’s own entries the feed lost', () => {
		const laptop = { f: ['1', '2'] };
		const phone = { f: ['3'] };
		expect(['1', '3', '4'].map((id) => isReadBy([laptop, phone], 'f', id))).toEqual([true, true, false]);
		expect(pruneRead(laptop, 'f', ['2', '5'])).toEqual({ f: ['2'] });
		expect(pruneRead(phone, 'f', ['1'])).toEqual({});
	});

	it('fetches a feed shown by two widgets at the shorter time', () => {
		const a = newWidget('feed', '', { feeds: ['https://x.example/f'], every: 60 });
		const b = newWidget('feed', '', { feeds: ['https://x.example/f'], every: 15 });
		expect(everyFor('https://x.example/f', [a, b, null])).toBe(15);
	});
});
