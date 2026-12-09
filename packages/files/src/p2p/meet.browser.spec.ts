import { afterEach, describe, expect, it } from 'vitest';
import { Device } from './device.js';
import { browserDirect } from './direct.js';
import type { Link } from './link.js';
import type { Direct, MeetingPoint, Ticket } from './meet.js';
import type { Network } from './network.js';
import { memoryStore, type Store } from './store.js';
import { folderTree, hub as relays, linkedPair, until } from './testing.js';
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

async function device(network: Network, name: string, options: { meeting?: MeetingPoint; direct?: Direct } = {}, store = memoryStore(), tree?: TestDevice['tree']): Promise<TestDevice> {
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
});
