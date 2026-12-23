import { afterEach, describe, expect, it } from 'vitest';
import { Doors } from '@in-browser/meet/room.js';
import { roomId } from './auth.js';
import { Device, type DeviceOptions } from './device.js';
import { meetingNetwork, meetingRoom } from './meeting.js';
import type { P2pView } from './view.js';
import type { Network } from './network.js';
import { memoryStore, type Store } from './store.js';
import { folderTree, hub, lockedHub, readText, until, writeText } from './testing.js';

// Whole devices (rooms, sign-in, pairing, member log, sync, knowledge) over an in-page network with real WebRTC

interface TestDevice {
	device: Device;
	tree: Awaited<ReturnType<typeof folderTree>>;
	store: Store;
	view: () => P2pView;
}

const started: TestDevice[] = [];
/** What the devices of a test logged */
const logged: string[] = [];

async function device(network: Network, name: string, store = memoryStore(), tree?: TestDevice['tree'], more: Partial<DeviceOptions> = {}): Promise<TestDevice> {
	tree ??= await folderTree(`device-${name}`);
	let view: P2pView | null = null;
	const device = new Device({ ...more, store, tree, network, conflictLabel: (n) => `conflict ${n}`, onChange: (v) => (view = v), log: (event, data) => logged.push(`${name} ${event} ${JSON.stringify(data)}`) });
	await device.start();
	const d = { device, tree, store, view: () => view! };
	started.push(d);
	return d;
}

afterEach(async () => {
	logged.length = 0;
	for (const d of started.splice(0)) {
		d.device.stop();
		await d.tree.clear();
	}
});

const online = (d: TestDevice, name: string) => d.view().devices.some((x) => x.name === name && x.online && !x.self);

async function pairedGroup(network: Network, ...names: string[]) {
	const [first, ...rest] = await Promise.all(names.map((n) => device(network, n)));
	await first.device.createGroup(names[0]);
	for (const [i, d] of rest.entries()) {
		const { code } = await first.device.invite();
		await d.device.join(code, names[i + 1]);
	}
	return [first, ...rest];
}

// Generous time limits: under the load of a full test run, WebRTC connections take a while
describe('P2P devices', { timeout: 30_000 }, () => {
	it('pairs with a one-time key that works only once, and syncs', async () => {
		const network = hub();
		const a = await device(network, 'A');
		await a.device.createGroup('A');
		const { code } = await a.device.invite();
		const b = await device(network, 'B');
		await b.device.join(code, 'B');
		await until(() => online(a, 'B') && online(b, 'A'), 15_000, 'both online');
		expect(b.view().devices.map((d) => d.name).sort()).toEqual(['A', 'B']);

		await writeText(a.tree, '/hello.txt', 'from A');
		await a.device.localChange(['/hello.txt']);
		// The file exists as soon as writing starts: wait for its content
		await until(async () => (await readText(b.tree, '/hello.txt').catch(() => '')) === 'from A', 15_000, 'file on B');
		// The session ran on a connection of its own, signed in on both sides: a large transfer holds up nothing else
		expect(logged.filter((line) => line.includes('lane.open') && line.includes('"files"')).map((line) => line[0]).sort()).toEqual(['A', 'B']);

		// Regression (2026-12-23): changed right after it arrived, it was taken for the sync's own writing and waited
		// for the next round a minute later
		await writeText(b.tree, '/hello.txt', 'changed on B');
		await b.device.localChange(['/hello.txt']);
		await until(async () => (await readText(a.tree, '/hello.txt').catch(() => '')) === 'changed on B', 15_000, 'change on A');

		const c = await device(network, 'C');
		await expect(c.device.join(code, 'C', 1500)).rejects.toThrow('timeout');
	});

	it('removes a device, also when it was offline at the time: it learns that and nothing else', async () => {
		const network = hub();
		const [a, b, c] = await pairedGroup(network, 'A', 'B', 'C');
		await until(() => online(a, 'C') && online(b, 'C'), 15_000, 'C online');
		await writeText(a.tree, '/before.txt', 'x');
		await a.device.localChange(['/before.txt']);
		// B and C go offline, A removes C
		b.device.stop();
		c.device.stop();
		await a.device.remove(c.device.identity.id);
		expect(a.view().devices.map((d) => d.name).sort()).toEqual(['A', 'B']);
		const room = a.device.group!.room!;
		// B comes back (same storage): it meets A in the old room and is given the new one as a member
		const b2 = await device(network, 'B', b.store, b.tree);
		await until(() => b2.device.group?.room === room && online(b2, 'A'), 15_000, 'B learns the removal and the new room');
		// C comes back: it finds the others in the old room, learns about its removal – but not the new room, and
		// nothing about files or devices since
		await writeText(a.tree, '/secret.txt', 'not for C');
		await a.device.localChange(['/secret.txt']);
		const back = await device(network, 'C', c.store, c.tree);
		await until(() => back.view().state === 'removed', 15_000, 'C learns it was removed');
		await new Promise((r) => setTimeout(r, 1000));
		expect(await back.tree.stat('/secret.txt')).toBeNull();
		const known = JSON.stringify(back.device.state);
		expect(known).not.toContain(room);
		expect(known).not.toContain('/secret.txt');
	});

	// Regression (2026-12-09): after a removal devices meet in the old and the new room – each new connection closed
	// the one in use (also mid-session), and a device stayed away for minutes
	it('uses one connection per device and keeps the other as a spare that takes over', async () => {
		const network = hub(50);
		const [a, b, c] = await pairedGroup(network, 'A', 'B', 'C');
		await until(() => online(a, 'B') && online(b, 'A') && online(a, 'C'), 15_000, 'all online');
		c.device.stop();
		await a.device.remove(c.device.identity.id);
		const room = a.device.group!.room!;
		type Inside = { peers: Map<string, { link: { close(): void }; lanes: Map<string, unknown> }>; spares: Map<string, unknown[]> };
		const inside = (d: TestDevice) => d.device as unknown as Inside;
		const [aId, bId] = [a.device.identity.id, b.device.identity.id];
		await until(
			() => b.device.group?.room === room && inside(a).spares.get(bId)?.length === 1 && inside(b).spares.get(aId)?.length === 1,
			15_000,
			'one connection used, one spare'
		);
		// Both rooms have a lane for files: each belongs to its own room's connection. (2026-12-23: they took each other's
		// place every few seconds, and each time cut the transfer that was running)
		const lane = () => inside(a).peers.get(bId)?.lanes.get('files');
		await until(() => !!lane(), 15_000, 'the lane for files');
		const opened = lane();
		await new Promise((r) => setTimeout(r, 1000));
		expect(lane()).toBe(opened);
		// The used one goes: the spare takes over, nothing else is needed to sync
		inside(a).peers.get(bId)!.link.close();
		await writeText(a.tree, '/after.txt', 'over the spare');
		await a.device.localChange(['/after.txt']);
		await until(async () => (await readText(b.tree, '/after.txt').catch(() => '')) === 'over the spare', 15_000, 'synced over the spare');
		expect(online(a, 'B') && online(b, 'A')).toBe(true);
	});

	it('tells the others when it leaves', async () => {
		const network = hub();
		const [a, b] = await pairedGroup(network, 'A', 'B');
		await until(() => online(a, 'B') && online(b, 'A'), 15_000, 'both online');
		await b.device.leave();
		await until(() => a.view().devices.length === 1, 15_000, 'A learns that B left');
		expect(a.device.group!.room).not.toBeNull();
	});

	it('opens live channels between paired devices', async () => {
		const network = hub();
		const [a, b] = await pairedGroup(network, 'A', 'B');
		const endAt = (d: TestDevice) => d.device.liveEnds().find((e) => e.peer.kind === 'device');
		await until(() => !!endAt(a) && !!endAt(b), 15_000, 'ends open');
		expect(endAt(a)!.peer.name).toBe('B');
		const heard: unknown[] = [];
		endAt(b)!.onMessage('test', (m) => heard.push(m));
		endAt(a)!.send('test', { page: 2 });
		await until(() => heard.length === 1, 4000, 'heard');
		expect(heard).toEqual([{ page: 2 }]);
	});

	it('gives the sizes of subfolders only – a file in the folder is none (choosing it off would exclude a file)', async () => {
		const a = await device(hub(), 'A');
		await writeText(a.tree, '/top.txt', '12345');
		await writeText(a.tree, '/Docs/a.txt', '123');
		await writeText(a.tree, '/Docs/sub/b.txt', '12');
		await a.tree.mkdir('/Empty');
		// A package counts like a file: no folder to choose, its size belongs to the folder it lies in
		await writeText(a.tree, '/Trip.screencapture/project.json', '{}');
		await writeText(a.tree, '/Docs/Trip.screencapture/media/a.mp4', '1234');
		expect(await a.device.folderSizes('/')).toEqual({ '/Docs': 9, '/Empty': 0 });
		expect(await a.device.folderSizes('/Docs')).toEqual({ '/Docs/sub': 2 });
	});

	// --- Where the devices meet (`place.ts`) ---

	const HUB = 'hub.test';

	it('moves to a hub as its meeting point; a latecomer learns it where they met before, and nothing but that', async () => {
		const site = hub();
		const atHub = hub();
		const nowhere = meetingNetwork({ origin: () => 'ws://gone', connect: () => { throw new Error('down'); }, retry: 50 });
		const more = { networkAt: () => atHub };
		const [a, b] = await Promise.all([device(site, 'A', undefined, undefined, more), device(site, 'B', undefined, undefined, more)]);
		await a.device.createGroup('A');
		await b.device.join((await a.device.invite()).code, 'B');
		// C can't reach the hub; D was off when the others moved
		const c = await device(site, 'C', undefined, undefined, { networkAt: () => nowhere });
		await c.device.join((await a.device.invite()).code, 'C');
		const storeD = memoryStore();
		const d = await device(site, 'D', storeD, undefined, more);
		await d.device.join((await a.device.invite()).code, 'D');
		await until(() => online(a, 'B') && online(a, 'C') && online(a, 'D') && online(d, 'B'), 15_000, 'all online');
		d.device.stop();
		await d.device.settled();

		await a.device.setPlace(HUB);
		await until(() => b.view().place?.host === HUB && online(a, 'B') && online(b, 'A'), 15_000, 'A and B at the hub');
		await writeText(a.tree, '/after.txt', 'moved');
		await a.device.localChange(['/after.txt']);
		await until(async () => (await b.tree.stat('/after.txt')) !== null, 15_000, 'synced at the hub');

		// C hears where they went, at the place of before – and gets no file there
		await until(() => c.view().place?.host === HUB, 15_000, 'C learns the place');
		await until(() => logged.some((line) => line.includes('signIn.away')), 15_000, 'met for the log alone');
		await new Promise((r) => setTimeout(r, 1500));
		expect(await c.tree.stat('/after.txt')).toBeNull();
		expect(online(c, 'A')).toBe(false);

		// D comes back where it last met them, follows, and syncs at the hub
		const again = await device(site, 'D', storeD, d.tree, more);
		await until(async () => (await again.tree.stat('/after.txt')) !== null, 20_000, 'the latecomer synced');
		expect(again.view().place?.host).toBe(HUB);
	});

	it('a hub lets in only its devices, what they open and who shows a friend\'s key', async () => {
		const site = hub();
		const doors = new Doors();
		const KEY = 'K'.repeat(26);
		const locked = lockedHub((entry) => entry.key === KEY || (entry.key === undefined && doors.isOpen(entry.room)));
		const more = { networkAt: (_: string, key?: string) => locked.outside(key) };
		const h = await device(site, 'Hub', undefined, undefined, { networkAt: () => locked.inside, doors });
		const a = await device(site, 'A', undefined, undefined, more);
		await a.device.createGroup('A');
		await h.device.join((await a.device.invite()).code, 'Hub');
		await a.device.setPlace(HUB);
		await until(() => online(a, 'Hub') && online(h, 'A') && h.view().place?.host === HUB, 15_000, 'A meets its hub at the hub');

		// A stranger gets into no room of its own, and not into one with a key the hub doesn't know
		const refused = async (key?: string) => {
			let state = '';
			const network = locked.outside(key);
			network.onState?.((s) => (state = s.state));
			const room = network.join('stranger', 'secret');
			await until(() => state !== '', 5000, 'an answer of the hub');
			room.leave();
			return state === 'unreachable';
		};
		expect(await refused()).toBe(true);
		expect(await refused('X'.repeat(26))).toBe(true);
		expect(await refused(KEY)).toBe(false);

		// Pairing at the hub: the inviting device has the room opened
		const b = await device(site, 'B', undefined, undefined, more);
		await b.device.join((await a.device.invite()).code, 'B', 20_000, { at: HUB });
		await until(() => online(b, 'Hub') && online(b, 'A'), 15_000, 'B joined at the hub');

		// A share's room is open while its device is signed in at the hub – a removed device keeps nothing open
		await writeText(b.tree, '/Shared/x.txt', 'x');
		const share = await b.device.share('/Shared', 'view');
		const name = await meetingRoom(await roomId('share', share.code), share.code);
		await until(() => doors.isOpen(name), 10_000, 'the share is open at the hub');
		await a.device.remove(b.device.identity.id);
		await until(() => !doors.isOpen(name), 10_000, 'closed again');
	});

	it('takes in a hub by its setup key at the hub itself and meets there from then on', async () => {
		const site = hub();
		const doors = new Doors();
		const locked = lockedHub((entry) => doors.isOpen(entry.room));
		const a = await device(site, 'A', undefined, undefined, { networkAt: () => locked.outside() });
		await a.device.createGroup('A');
		const h = await device(site, 'Hub', undefined, undefined, { networkAt: () => locked.inside, doors });
		const code = 'ABCDEFGHJKMNPQRSTVWX';
		const joined = h.device.join(code, 'Hub', 20_000, { at: HUB });
		await a.device.adoptHub(HUB, code, 20_000);
		await joined;
		expect(a.view().place).toEqual({ host: HUB, friend: false });
		expect(h.view().place?.host).toBe(HUB);
		await until(() => online(a, 'Hub') && online(h, 'A'), 15_000, 'they meet at the hub');
		await writeText(a.tree, '/a.txt', 'A');
		await a.device.localChange(['/a.txt']);
		// The file exists as soon as writing starts: wait for its content
		await until(async () => (await readText(h.tree, '/a.txt').catch(() => '')) === 'A', 15_000, 'synced');
	});
});
