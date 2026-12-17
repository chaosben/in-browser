import { describe, expect, it } from 'vitest';
import { plan, type Base, type FileState, type Snapshot } from '../sync/plan.js';
import { baseOf, bump, compare, fromWire, GONE_KEEP, goneApart, joined, later, reconcile, seed, toWire, type Entry, type Ledger } from './ledger.js';
import { migrateState, StateError, STATE_VERSION } from './store.js';

const file = (size: number, modified = size): FileState => ({ kind: 'file', size, modified });
const entry = (state: FileState, version: Entry['version'], changed = 0, gone = false): Entry => ({ state, version, changed, ...(gone ? { gone: true as const } : {}) });
const files = (ledger: Ledger): Snapshot => new Map([...ledger].filter(([, e]) => !e.gone).map(([path, e]) => [path, e.state]));
/** What the plan does with `/f` for these two entries (`null`: the side doesn't know the path) */
const steps = (mine: Entry | null, theirs: Entry | null, legacy: Base = new Map()) => {
	const m: Ledger = new Map(mine ? [['/f', mine]] : []);
	const t: Ledger = new Map(theirs ? [['/f', theirs]] : []);
	return plan(files(m), files(t), baseOf(m, t, legacy)).map((op) => ('both' in op && op.both ? `${op.type}!` : op.type));
};

describe('ledger', () => {
	it.each([
		[{}, {}, 'same'],
		[{ a: 2 }, { a: 2 }, 'same'],
		[{ a: 2 }, { a: 1 }, 'ahead'],
		[{ a: 1 }, {}, 'ahead'],
		[{ a: 1 }, { a: 1, b: 1 }, 'behind'],
		[{ a: 2 }, { a: 1, b: 1 }, 'apart']
	] as const)('compares %j with %j: %s', (a, b, relation) => {
		expect(compare(a, b)).toBe(relation);
	});

	it('counts a change above everything the device counted before, also after losing its ledger', () => {
		expect(bump({ a: 7 }, 'a', 3)).toEqual({ a: 8 });
		expect(bump({}, 'a', 1000)).toEqual({ a: 1000 });
		expect(compare(bump({ b: 1 }, 'a', 1000), { a: 999, b: 1 })).toBe('ahead');
	});

	// Every way two devices can stand to each other, and what happens to the file – the heart of the sync
	it.each([
		['the same version', entry(file(1), { a: 1 }), entry(file(1, 9), { a: 1 }), []],
		['theirs is a successor', entry(file(1), { a: 1 }), entry(file(2), { a: 2 }), ['toLocal']],
		['theirs is a successor that arrived there earlier than ours here', entry(file(1, 500), { a: 1 }), entry(file(2, 100), { a: 2 }), ['toLocal']],
		['ours is a successor', entry(file(2), { a: 1, b: 1 }), entry(file(1), { a: 1 }), ['toDisk']],
		['changed apart', entry(file(1), { a: 1, b: 1 }), entry(file(2), { a: 1, c: 1 }), ['toLocal!']],
		['they deleted what we still have as they knew it', entry(file(1), { a: 1 }), entry(file(1), { a: 1, b: 1 }, 0, true), ['deleteLocal']],
		['we deleted what they still have as we knew it', entry(file(1), { a: 1, b: 1 }, 0, true), entry(file(1), { a: 1 }), ['deleteDisk']],
		['they deleted, we changed apart: the change holds', entry(file(2), { a: 1, c: 1 }), entry(file(1), { a: 1, b: 1 }, 0, true), ['toDisk']],
		['they changed after our deletion: it comes back', entry(file(1), { a: 1, b: 1 }, 0, true), entry(file(2), { a: 1, b: 1, c: 1 }), ['toLocal']],
		['deleted on both sides', entry(file(1), { a: 1, b: 1 }, 0, true), entry(file(1), { a: 1, c: 1 }, 0, true), []],
		['only they know it', null, entry(file(1), { a: 1 }), ['toLocal']],
		['only they know it, as deleted', null, entry(file(1), { a: 1 }, 0, true), []],
		['from before the ledger, a successor there', entry(file(1), {}), entry(file(2), { a: 1 }), ['toLocal']],
		['both from before the ledger, never compared', entry(file(1), {}), entry(file(2), {}), ['toLocal!']]
	] as const)('%s', (_, mine, theirs, expected) => {
		expect(steps(mine, theirs)).toEqual(expected);
	});

	it('compares files from before the ledger against the last sync of the two devices, as before', () => {
		const legacy: Base = new Map([['/f', { local: file(1), disk: file(1, 9) }]]);
		expect(steps(entry(file(1), {}), entry(file(1, 9), {}), legacy)).toEqual([]);
		expect(steps(entry(file(1), {}), null, legacy)).toEqual(['deleteLocal']);
	});

	it('notices what was changed, made and deleted here, and forgets a folder left out without deleting it', () => {
		const before: Ledger = new Map([
			['/same', entry(file(1), { b: 1 }, 5)],
			['/changed', entry(file(1), { b: 1 }, 5)],
			['/deleted', entry(file(1), { b: 1 }, 5)],
			['/Out/x', entry(file(1), { b: 1 }, 5)],
			['/old', entry(file(1), { b: 1 }, 0, true)],
			['/back', entry(file(1), { b: 1 }, 5, true)]
		]);
		const scan: Snapshot = new Map([
			['/same', file(1)],
			['/changed', file(2, 700)],
			['/new', file(3, 800)],
			['/back', file(1)]
		]);
		const now = GONE_KEEP + 1000;
		const after = reconcile(before, scan, 'a', now, (path) => !path.startsWith('/Out/'));
		expect(Object.fromEntries(after)).toEqual({
			'/same': entry(file(1), { b: 1 }, 5),
			'/changed': entry(file(2, 700), { a: now, b: 1 }, 700),
			'/new': entry(file(3, 800), { a: now }, 800),
			'/deleted': entry(file(1), { a: now, b: 1 }, now, true),
			'/back': entry(file(1), { a: now, b: 1 }, 1)
		});
	});

	it('starts a device from before the ledger with what it changed and deleted since its last syncs', () => {
		const withB: Base = new Map([
			['/same', { local: file(1), disk: file(1, 9) }],
			['/changed', { local: file(1), disk: file(1, 9) }],
			['/deleted', { local: file(1), disk: file(1, 9) }]
		]);
		const withC: Base = new Map([['/same', { local: file(1, 3), disk: file(1, 9) }]]);
		const scan: Snapshot = new Map([
			['/same', file(1)],
			['/changed', file(2)],
			['/new', file(3)]
		]);
		const ledger = seed(scan, [withC, withB], 'a', 1000);
		expect(Object.fromEntries([...ledger].map(([path, e]) => [path, [e.version, !!e.gone]]))).toEqual({
			'/same': [{}, false],
			'/changed': [{ a: 1000 }, false],
			'/new': [{ a: 1000 }, false],
			'/deleted': [{ a: 1000 }, true]
		});
	});

	it('lets the file changed later hold, gives a decided conflict one version and passes deletions on', () => {
		const mine = entry(file(1), { a: 5 }, 100);
		const theirs = entry(file(2), { b: 7 }, 200);
		expect(later(mine, theirs)).toBe('theirs');
		expect(later(entry(file(1), {}, 900), theirs)).toBeNull();
		expect(joined(mine, theirs, 'theirs', true, 'a', 1000)).toEqual({ version: { a: 5, b: 7 }, changed: 200 });
		// Two files without a version: the decision gets one, so the others follow it
		expect(joined(entry(file(1), {}, 1), entry(file(2), {}, 2), 'mine', true, 'a', 1000)).toEqual({ version: { a: 1000 }, changed: 1 });
		const gone = entry(file(1), { a: 5, b: 1 }, 300, true);
		expect(goneApart(new Map([['/f', gone]]), new Map(), 1000)).toEqual([{ path: '/f', stamp: { version: { a: 5, b: 1 }, changed: 300 }, mine: false, theirs: true }]);
		expect(goneApart(new Map([['/f', gone]]), new Map(), 300 + GONE_KEEP)).toEqual([]);
	});

	it('reads another device’s ledger as sent and leaves out what is no entry', () => {
		const ledger: Ledger = new Map([
			['/f', entry(file(3, 4), { a: 1 }, 9)],
			['/gone', entry({ kind: 'directory', size: 0, modified: 0 }, { a: 2 }, 8, true)]
		]);
		expect(fromWire(JSON.parse(JSON.stringify(toWire(ledger))))).toEqual(ledger);
		expect(fromWire([['/x', 'f', 1, 1, { a: 'many' }, 1], ['/y', 'q', 1, 1, {}, 1], 'no', ['/z', 'f', 1, 1, null, 1]]).size).toBe(0);
	});
});

describe('state of a device', () => {
	it('reads the state of before the ledger and never one of a newer version', () => {
		expect(migrateState({ v: 1, ops: [], scope: ['/Videos'], log: [], vector: {}, devices: {}, invites: [] })).toMatchObject({ v: STATE_VERSION, scope: ['/Videos'] });
		expect(migrateState({ v: 2, ops: [], scope: [], log: [], vector: {}, devices: {}, invites: [], hub: { hub: 'x' } })).not.toHaveProperty('hub');
		expect(() => migrateState({ v: STATE_VERSION + 1 })).toThrow(StateError);
	});
});
