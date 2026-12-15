import { afterEach, describe, expect, it } from 'vitest';
import { Device } from './device.js';
import { browserDirect } from './direct.js';
import type { Link } from './link.js';
import type { Direct, MeetingPoint, Ticket } from './meet.js';
import type { Network } from './network.js';
import { memoryStore, type Store } from './store.js';
import { folderTree, hub as relays, linkedPair, readText, until, writeText } from './testing.js';
import type { P2pView } from './view.js';

// The hub as meeting point (`meet.ts`): devices reach it with their ticket and find each other through it; without
// it they use the relays (here an in-page network) and learn a new ticket there. The hub's ICE lite side is replaced
// by a stand-in that hands out tickets and connects whoever brings a valid one; offers between devices are real.

interface TestDevice {
	device: Device;
	tree: Awaited<ReturnType<typeof folderTree>>;
	store: Store;
	view: () => P2pView;
}

const started: TestDevice[] = [];

afterEach(async () => {
	for (const d of started.splice(0)) {
		d.device.stop();
		await d.tree.clear();
	}
});

/** A meeting point in the page: a ticket works once, and only while it is waiting */
function meetingPoint() {
	const waiting = new Map<string, string>();
	const handlers: ((link: Link, device: string) => void)[] = [];
	let next = 0;
	const point: MeetingPoint & { dial(ticket: Ticket): Promise<Link>; waitingFor(): string[]; restart(): void } = {
		async ticket(device) {
			for (const [ufrag, owner] of waiting) if (owner === device) waiting.delete(ufrag);
			const ufrag = `ticket${next++}`;
			waiting.set(ufrag, device);
			return { ufrag, pwd: 'passwordpasswordpassword', fingerprint: `sha-256 ${Array(32).fill('AB').join(':')}`, hosts: [['192.0.2.1', 29400]] };
		},
		keep(devices) {
			for (const [ufrag, owner] of waiting) if (!devices.has(owner)) waiting.delete(ufrag);
		},
		onLink: (handler) => void handlers.push(handler),
		stop: () => waiting.clear(),
		async dial(ticket) {
			const device = waiting.get(ticket.ufrag);
			if (!device) throw new Error('timeout');
			waiting.delete(ticket.ufrag);
			const [mine, theirs] = await linkedPair();
			handlers.forEach((handler) => handler(theirs, device));
			return mine;
		},
		waitingFor: () => [...waiting.values()],
		restart: () => waiting.clear()
	};
	return point;
}

async function device(network: Network, name: string, options: { meeting?: MeetingPoint; direct?: Direct; now?: () => number } = {}, store = memoryStore(), tree?: TestDevice['tree']): Promise<TestDevice> {
	tree ??= await folderTree(`meet-${name}`);
	let view: P2pView | null = null;
	const device = new Device({ store, tree, network, conflictLabel: (n) => `conflict ${n}`, onChange: (v) => (view = v), ...options });
	await device.start();
	const d = { device, tree, store, view: () => view! };
	started.push(d);
	return d;
}

const online = (d: TestDevice, name: string) => d.view().devices.some((x) => x.name === name && x.online && !x.self);
const foundAs = async (d: TestDevice, name: string) => (await d.device.connectionStats()).find((p) => p.name === name)?.found;

/** What a device does every minute by itself: looks whom the hub can connect it with */
const meetNow = (d: TestDevice) => (d.device as unknown as { meetOthers(): void }).meetOthers();
const linkTo = (d: TestDevice, other: TestDevice) => (d.device as unknown as { peers: Map<string, { link: Link }> }).peers.get(other.device.identity.id)!.link;

describe('the hub as meeting point', { timeout: 60_000 }, () => {
	it('connects members through the hub without relays; a removed device no longer reaches it', async () => {
		const network = relays();
		const meeting = meetingPoint();
		const direct: Direct = { ...browserDirect, dial: (ticket) => meeting.dial(ticket) };
		const h = await device(network, 'H', { meeting });
		const a = await device(network, 'A', { direct });
		const b = await device(network, 'B', { direct });
		await h.device.createGroup('H');
		await a.device.join((await h.device.invite()).code, 'A');
		await b.device.join((await h.device.invite()).code, 'B');
		// Through the relays first: both leave their certificate with the hub and keep a ticket
		await until(() => !!a.device.state.hub && !!b.device.state.hub, 20_000, 'tickets');

		// Back without any relay: both reach the hub with their ticket and meet through it
		a.device.stop();
		b.device.stop();
		const none = relays();
		const a2 = await device(none, 'A', { direct }, a.store, a.tree);
		const b2 = await device(none, 'B', { direct }, b.store, b.tree);
		await until(() => online(a2, 'H') && online(a2, 'B') && online(b2, 'A'), 30_000, 'A and B meet through the hub');
		expect(await foundAs(a2, 'H')).toBe('ticket');
		expect(await foundAs(a2, 'B')).toBe('hub');

		// B is removed: the hub lets go of it and of its waiting ticket, so B's ticket leads nowhere
		const removed = b2.device.identity.id;
		await a2.device.remove(removed);
		await until(() => !online(h, 'B') && !meeting.waitingFor().includes(removed), 15_000, 'the hub lets go of B');
		b2.device.stop();
		const b3 = await device(none, 'B', { direct }, b2.store, b2.tree);
		await new Promise((r) => setTimeout(r, 3000));
		expect(b3.view().devices.filter((d) => d.online && !d.self)).toEqual([]);
	});

	it('passes the frames on while two members can’t connect directly; a member that was removed gets none', async () => {
		const network = relays();
		const meeting = meetingPoint();
		// The network between A and B blocks direct connections
		let blocked = true;
		let later = 0;
		const now = () => Date.now() + later;
		const call: Direct['call'] = (answer, timeout) => (blocked ? Promise.reject(new Error('blocked')) : browserDirect.call(answer, timeout));
		const direct: Direct = { ...browserDirect, dial: (ticket) => meeting.dial(ticket), call };
		const h = await device(network, 'H', { meeting });
		const a = await device(network, 'A', { direct });
		const b = await device(network, 'B', { direct });
		await h.device.createGroup('H');
		await a.device.join((await h.device.invite()).code, 'A');
		await b.device.join((await h.device.invite()).code, 'B');
		await until(() => !!a.device.state.hub && !!b.device.state.hub, 20_000, 'tickets');
		a.device.stop();
		b.device.stop();
		const none = relays();
		const a2 = await device(none, 'A', { direct, now }, a.store, a.tree);
		const b2 = await device(none, 'B', { direct, now }, b.store, b.tree);
		await until(() => online(a2, 'B') && online(b2, 'A'), 30_000, 'A and B through the hub');
		expect(await foundAs(a2, 'B')).toBe('pass');
		expect(a2.view().devices.find((d) => d.name === 'B')?.throughHub).toBe(true);

		// Files travel through it (encrypted end to end – the hub only passes the frames on)
		await writeText(a2.tree, '/passed.txt', 'through the hub');
		await a2.device.localChange(['/passed.txt']);
		await until(async () => (await readText(b2.tree, '/passed.txt').catch(() => '')) === 'through the hub', 20_000, 'file on B');

		// The network lets them through again: the next direct try (every 10 minutes) takes the pass's place and stays
		blocked = false;
		later = 11 * 60_000;
		meetNow(a2);
		meetNow(b2);
		await until(async () => (await foundAs(a2, 'B')) === 'hub' && (await foundAs(b2, 'A')) === 'hub', 20_000, 'directly again');
		expect(a2.view().devices.find((d) => d.name === 'B')?.throughHub).toBe(false);

		// Blocked anew and the direct connection lost: the pass is back. Then B is removed – the hub drops it, and with
		// it the pass
		blocked = true;
		later = 0;
		linkTo(a2, b2).close();
		await until(async () => (await foundAs(a2, 'B')) === 'pass' && (await foundAs(b2, 'A')) === 'pass', 30_000, 'through the hub again');
		await a2.device.remove(b2.device.identity.id);
		await until(() => !online(a2, 'B') && !online(h, 'B'), 15_000, 'the pass ends');
	});

	it('uses the relays when the ticket no longer works, and gets a new one there', async () => {
		const network = relays();
		const meeting = meetingPoint();
		const direct: Direct = { ...browserDirect, dial: (ticket) => meeting.dial(ticket) };
		const h = await device(network, 'H', { meeting });
		const a = await device(network, 'A', { direct });
		await h.device.createGroup('H');
		await a.device.join((await h.device.invite()).code, 'A');
		await until(() => !!a.device.state.hub, 20_000, 'ticket');
		const first = a.device.state.hub!.ticket.ufrag;

		// The hub restarted meanwhile: its tickets are gone, A finds it through the relays and gets a new one
		a.device.stop();
		meeting.restart();
		const a2 = await device(network, 'A', { direct }, a.store, a.tree);
		await until(() => online(a2, 'H'), 20_000, 'A through the relays');
		expect(await foundAs(a2, 'H')).toBe('relays');
		await until(() => !!a2.device.state.hub && a2.device.state.hub.ticket.ufrag !== first, 15_000, 'a new ticket');

		// …which reaches the hub without relays next time
		a2.device.stop();
		const a3 = await device(relays(), 'A', { direct }, a2.store, a2.tree);
		await until(() => online(a3, 'H'), 15_000, 'A directly');
		expect(await foundAs(a3, 'H')).toBe('ticket');
	});

	it('keeps a ticket the hub didn’t answer once and reaches the hub with it at the next start', async () => {
		const network = relays();
		const meeting = meetingPoint();
		const h = await device(network, 'H', { meeting });
		const a = await device(network, 'A', { direct: { ...browserDirect, dial: (ticket) => meeting.dial(ticket) } });
		await h.device.createGroup('H');
		await a.device.join((await h.device.invite()).code, 'A');
		await until(() => !!a.device.state.hub, 20_000, 'ticket');
		const first = a.device.state.hub!.ticket.ufrag;

		// The hub is away for a moment, and A doesn't find it on the relays either: no new ticket
		a.device.stop();
		const silent: Direct = { ...browserDirect, dial: () => Promise.reject(new Error('timeout')) };
		const a2 = await device(relays(), 'A', { direct: silent }, a.store, a.tree);
		await until(() => a2.device.state.hub?.tries === 1, 10_000, 'the try is counted');
		expect(a2.device.state.hub!.ticket.ufrag).toBe(first);

		a2.device.stop();
		const a3 = await device(relays(), 'A', { direct: { ...browserDirect, dial: (ticket) => meeting.dial(ticket) } }, a2.store, a2.tree);
		await until(() => online(a3, 'H'), 15_000, 'A directly');
		expect(await foundAs(a3, 'H')).toBe('ticket');
	});
});
