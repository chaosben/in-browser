import { afterEach, describe, expect, it } from 'vitest';
import type { Base } from '../sync/plan.js';
import type { Tree } from '../sync/tree.js';
import { reconcile, type Ledger } from './ledger.js';
import { Rpc } from './rpc.js';
import { inScope } from './scope.js';
import { drive, Gate, serve, type Keeper } from './session.js';
import { folderTree, linkedPair, readText, writeText } from './testing.js';

// Several devices, each with its own OPFS folder and ledger, syncing two at a time over a real WebRTC data channel –
// in any order, as devices that are not always on meet each other

interface Dev {
	name: string;
	tree: Awaited<ReturnType<typeof folderTree>>;
	gate: Gate;
	/** Folders left out */
	scope: string[];
	bases: Map<string, Base>;
	keeper: Keeper;
}

const devices: Dev[] = [];
const rpcs: Rpc[] = [];

async function device(name: string): Promise<Dev> {
	let ledger: Ledger = new Map();
	const dev: Dev = {
		name,
		tree: await folderTree(`ledger-${name}`),
		gate: new Gate(),
		scope: [],
		bases: new Map(),
		keeper: {
			device: name,
			now: () => Date.now(),
			open: async (scan) => (ledger = reconcile(ledger, scan, name, Date.now(), (path) => inScope(path, dev.scope))),
			save: async (next) => void (ledger = next)
		}
	};
	devices.push(dev);
	return dev;
}

/** One session: `x` drives, `y` answers */
async function sync(x: Dev, y: Dev) {
	const [linkX, linkY] = await linkedPair();
	const rpcX = new Rpc(linkX);
	const rpcY = new Rpc(linkY);
	rpcs.push(rpcX, rpcY);
	serve(rpcY, { tree: y.tree, gate: y.gate, ledger: y.keeper, scope: () => y.scope, reach: (path) => inScope(path, y.scope) });
	const result = await drive(rpcX, {
		tree: x.tree,
		gate: x.gate,
		scope: { mine: x.scope, theirs: y.scope },
		base: x.bases.get(y.name) ?? new Map(),
		saveBase: async (base) => void x.bases.set(y.name, base),
		ledger: x.keeper,
		conflictLabel: (side) => `conflict ${side === 'mine' ? x.name : y.name}`
	});
	expect(result.failed).toBe(0);
	return result;
}

afterEach(async () => {
	for (const rpc of rpcs.splice(0)) rpc.close();
	await Promise.all(devices.splice(0).map((dev) => dev.tree.clear()));
});

const paths = async (tree: Tree) => [...(await tree.scan()).keys()].sort();
const later = () => new Promise((r) => setTimeout(r, 20));

describe('sync of several devices by their ledgers', { timeout: 60_000 }, () => {
	it('replaces a predecessor by its successor without a copy, also one that arrived later', async () => {
		const [a, b, c, d] = await Promise.all(['a', 'b', 'c', 'd'].map(device));
		await writeText(a.tree, '/note.md', 'first');
		await sync(a, c);
		await writeText(a.tree, '/note.md', 'second, longer');
		await sync(a, b);
		// D gets the first version from C after B got the second: its file is the newer one by the clock
		await later();
		await sync(c, d);
		for (const [x, y] of [
			[d, b],
			[c, b],
			[a, d]
		]) {
			expect((await sync(x, y)).conflicts).toEqual([]);
		}
		for (const dev of [a, b, c, d]) {
			expect(await paths(dev.tree)).toEqual(['/note.md']);
			expect(await readText(dev.tree, '/note.md')).toBe('second, longer');
		}
		expect((await sync(a, b)).applied).toBe(0);
	});

	it('keeps both versions of a file changed apart, the later change in place, and decides it once for all devices', async () => {
		const [a, b, c] = await Promise.all(['a', 'b', 'c'].map(device));
		await writeText(a.tree, '/note.md', 'base');
		await writeText(a.tree, '/.apps/start/layout.json', 'base');
		await sync(a, b);
		await sync(a, c);
		for (const path of ['/note.md', '/.apps/start/layout.json']) await writeText(b.tree, path, 'changed on B, first');
		await later();
		for (const path of ['/note.md', '/.apps/start/layout.json']) await writeText(a.tree, path, 'changed on A');
		const result = await sync(a, b);
		expect(result.conflicts).toEqual(['/note.md']);
		expect(await readText(b.tree, '/note.md')).toBe('changed on A');
		expect(await readText(b.tree, '/note (conflict b).md')).toBe('changed on B, first');
		// Hidden tool data: the later change holds, no copy
		expect(await b.tree.names('/.apps/start')).toEqual(['layout.json']);
		expect(await readText(b.tree, '/.apps/start/layout.json')).toBe('changed on A');
		// C still has the file both changed: it follows without a conflict of its own, from either device
		await sync(a, b);
		expect((await sync(b, c)).conflicts).toEqual([]);
		expect(await paths(c.tree)).toEqual(await paths(a.tree));
		expect(await readText(c.tree, '/note.md')).toBe('changed on A');
	});

	it('passes a deletion on through a device that never had the file, and a change made apart brings it back', async () => {
		const [a, b, c, d] = await Promise.all(['a', 'b', 'c', 'd'].map(device));
		await writeText(a.tree, '/gone.md', 'text');
		await writeText(a.tree, '/kept.md', 'text');
		await sync(a, b);
		await sync(a, c);
		await writeText(d.tree, '/own.md', 'of D');
		await a.tree.remove('/gone.md');
		await a.tree.remove('/kept.md');
		await writeText(c.tree, '/kept.md', 'changed on C meanwhile');
		await sync(a, d);
		await sync(d, b);
		expect(await paths(b.tree)).toEqual(['/own.md']);
		await sync(d, c);
		expect(await paths(c.tree)).toEqual(['/kept.md', '/own.md']);
		await sync(c, a);
		expect(await readText(a.tree, '/kept.md')).toBe('changed on C meanwhile');
		expect(await paths(a.tree)).toEqual(['/kept.md', '/own.md']);
	});

	it('deletes nothing anywhere when a device leaves a folder out, and brings it back when taken in again', async () => {
		const [a, b] = await Promise.all(['a', 'b'].map(device));
		await writeText(a.tree, '/Videos/one.mp4', 'video');
		await sync(a, b);
		b.scope = ['/Videos'];
		await b.tree.remove('/Videos/one.mp4');
		await b.tree.remove('/Videos');
		await sync(a, b);
		await sync(b, a);
		expect(await paths(a.tree)).toEqual(['/Videos', '/Videos/one.mp4']);
		expect(await paths(b.tree)).toEqual([]);
		b.scope = [];
		await sync(a, b);
		expect(await readText(b.tree, '/Videos/one.mp4')).toBe('video');
	});

	it('renames in upper/lower case on the other device instead of copying and deleting', async () => {
		const [a, b] = await Promise.all(['a', 'b'].map(device));
		await writeText(a.tree, '/docs/n.md', 'note');
		await sync(a, b);
		await a.tree.move('/docs', '/Docs');
		const result = await sync(a, b);
		expect(await paths(b.tree)).toEqual(['/Docs', '/Docs/n.md']);
		// Renamed there, nothing sent again
		expect(result.applied).toBe(1);
		expect((await sync(b, a)).applied).toBe(0);
		expect(await paths(a.tree)).toEqual(['/Docs', '/Docs/n.md']);
	});
});
