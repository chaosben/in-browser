import { describe, expect, it } from 'vitest';
import { healLayout, isReadBy, NEWER, placeInPage, resizeInPage, newWidget, parseLayout, parseWidget, pruneRead, type Layout } from './types.js';
import { everyFor } from './feeds.js';

describe('the start page’s files', () => {
	// Rows of 8 px: a small widget is 14 rows high
	const item = (id: string, x: number, y: number, w = 1, h = 14) => ({ id, x, y, w, h });

	it('heals the layout: unknown ids and second places out, missing widgets below on the first page, nothing overlapping or hanging', () => {
		const page = (id: string, columns: number, items: ReturnType<typeof item>[]) => ({ id, name: '', columns, items });
		expect(healLayout(null, ['b', 'a'])).toEqual({ pages: [page('main', 3, [item('a', 0, 0, 1, 42), item('b', 1, 0, 1, 42)])] });
		const healed = healLayout({ pages: [page('p', 9, [item('x', 0, 0), item('a', 4, 21, 7), item('c', 0, 7)]), page('q', 2, [item('a', 0, 0), item('b', 1, 35, 5, 7)])] }, ['a', 'b', 'c']);
		expect(healed).toEqual({ pages: [page('p', 6, [item('c', 0, 0), item('a', 0, 14, 6)]), page('q', 2, [item('b', 0, 0, 2, 14)])] });
	});

	it('lets a dragged widget pass another one when its top (up) or bottom (down) passes the other’s middle, and the rest make room', () => {
		const page = { id: 'p', name: '', columns: 2, items: [item('a', 0, 0), item('c', 1, 0, 1, 28), item('b', 0, 14)] };
		expect(placeInPage(page, 'a', 0, 7).items).toEqual(page.items);
		expect(placeInPage(page, 'a', 0, 21).items).toEqual([item('b', 0, 0), item('c', 1, 0, 1, 28), item('a', 0, 14)]);
		expect(placeInPage(page, 'a', 1, 0).items).toEqual([item('b', 0, 0), item('a', 1, 0), item('c', 1, 14, 1, 28)]);
		// A tall widget reaches the top above a small one (its middle never could)
		const tall = { ...page, items: [item('s', 0, 0, 1, 14), item('t', 0, 14, 1, 63)] };
		expect(placeInPage(tall, 't', 0, 0).items).toEqual([item('t', 0, 0, 1, 63), item('s', 0, 63, 1, 14)]);
		expect(resizeInPage(page, 'a', { w: 2 }).items).toEqual([item('a', 0, 0, 2), item('b', 0, 14), item('c', 1, 14, 1, 28)]);
	});

	it('reads the first form column by column, and never takes a newer layout for its own', () => {
		const old = JSON.stringify({ format: 'start-layout', version: 1, columns: 2, order: [['a', 'c'], ['b']] });
		expect((healLayout(parseLayout(old) as Layout, ['a', 'b', 'c']).pages[0].items).map((i) => [i.id, i.x, i.y])).toEqual([['a', 0, 0], ['b', 1, 0], ['c', 0, 42]]);
		expect(parseLayout(JSON.stringify({ format: 'start-layout', version: 2, pages: [] }))).toBe(NEWER);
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
