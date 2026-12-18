import { describe, expect, it } from 'vitest';
import { CLOSED, addressOf, packet, packetPeer, parseEntry, roomOf, tokenFits, tokenOf, type RoomMessage } from './protocol.js';
import { Room, type Limits, type Member, type Sockets, type Usage } from './room.js';

interface Fake {
	got: (string | ArrayBuffer)[];
	closed?: number;
}

function house(limits: Limits = { connections: 8, bytesPerDay: Infinity, packetsPerDay: Infinity }, now = () => 1_000_000) {
	const members: Member<Fake>[] = [];
	const sockets: Sockets<Fake> = {
		count: () => members.length,
		all: () => [...members],
		inLane: (lane) => members.filter((member) => member.lane === lane),
		find: (id) => members.find((member) => member.id === id),
		send: (socket, data) => void socket.got.push(data),
		close: (socket, code) => void (socket.closed = code)
	};
	const room = new Room(sockets, limits, now);
	let usage: Usage = { day: 0, bytes: 0, packets: 0 };
	return {
		room,
		enter(lane: string) {
			const id = room.admit();
			if (id === 'full') return null;
			const member = { id, lane, socket: { got: [] } as Fake };
			members.push(member);
			room.entered(member, usage);
			return member;
		},
		send(from: Member<Fake>, to: number, text: string) {
			usage = room.packet(from, packet(to, new TextEncoder().encode(text)), usage) ?? usage;
		},
		usage: () => usage
	};
}

const told = (member: Member<Fake>) => member.socket.got.filter((data) => typeof data === 'string').map((data) => JSON.parse(data as string) as RoomMessage);
const packets = (member: Member<Fake>) =>
	member.socket.got.filter((data) => typeof data !== 'string').map((data) => ({ from: packetPeer(data as ArrayBuffer), text: new TextDecoder().decode(new Uint8Array(data as ArrayBuffer, 4)) }));

describe('a room', () => {
	it('passes a packet on to the device it names, naming the sender, and never across lanes', () => {
		const h = house();
		const a = h.enter('main')!;
		const b = h.enter('main')!;
		const c = h.enter('files')!;
		expect(told(b)[0]).toEqual({ t: 'hello', id: b.id, peers: [a.id] });
		expect(told(a)).toContainEqual({ t: 'join', id: b.id });
		expect(told(c)[0]).toEqual({ t: 'hello', id: c.id, peers: [] });

		h.send(a, b.id, 'for b');
		h.send(a, c.id, 'another lane');
		h.send(a, 12345, 'nobody');
		expect(packets(b)).toEqual([{ from: a.id, text: 'for b' }]);
		expect(packets(c)).toEqual([]);
		// What isn't passed on counts all the same: a packet for nobody is never free
		expect(h.usage().packets).toBe(3);
	});

	it('takes no more connections than it holds', () => {
		const h = house({ connections: 2, bytesPerDay: Infinity, packetsPerDay: Infinity });
		h.enter('main');
		h.enter('main');
		expect(h.enter('main')).toBeNull();
	});

	it('pauses for the rest of the day once its share is used up, and passes on again the next day', () => {
		let now = 1_000_000;
		const h = house({ connections: 8, bytesPerDay: 20, packetsPerDay: Infinity }, () => now);
		const a = h.enter('main')!;
		const b = h.enter('main')!;
		h.send(a, b.id, 'twelve bytes'); // 16 with the header
		h.send(a, b.id, 'twelve more.'); // 32: over
		h.send(a, b.id, 'not passed on');
		expect(packets(b)).toHaveLength(2);
		expect(told(a).at(-1)).toEqual({ t: 'paused', until: 24 * 60 * 60 * 1000 });
		expect(a.socket.closed).toBe(CLOSED.paused);
		expect(b.socket.closed).toBe(CLOSED.paused);

		const late = h.enter('main')!;
		expect(late.socket.closed).toBe(CLOSED.paused);

		now += 24 * 60 * 60 * 1000;
		h.send(a, b.id, 'a new day');
		expect(packets(b)).toHaveLength(3);
	});

	it('counts packets too: many small ones use a day up like few large ones', () => {
		const h = house({ connections: 8, bytesPerDay: Infinity, packetsPerDay: 2 });
		const a = h.enter('main')!;
		const b = h.enter('main')!;
		for (const text of ['1', '2', '3']) h.send(a, b.id, text);
		expect(packets(b)).toHaveLength(2);
		expect(b.socket.closed).toBe(CLOSED.paused);
	});

	it('closes a connection that sends something else than a packet', () => {
		const h = house();
		const a = h.enter('main')!;
		expect(h.room.packet(a, new ArrayBuffer(2), h.usage())).toBeNull();
		expect(a.socket.closed).toBe(CLOSED.invalid);
	});
});

describe('the way into a room', () => {
	it('opens only with the token the room is named after', async () => {
		const token = await tokenOf('the secret');
		const room = await roomOf(token);
		const entry = parseEntry(new URL(`https://example.org/meet/${room}?lane=main&token=${token}`))!;
		expect(await tokenFits(entry)).toBe(true);
		expect(await tokenFits({ ...entry, token: await tokenOf('another secret') })).toBe(false);
	});

	it.each([
		['192.0.2.7', '192.0.2.7'],
		['::ffff:192.0.2.7', '192.0.2.7'],
		['2001:db8:1:2:3:4:5:6', '2001:db8:1:2'],
		['2001:db8::1', '2001:db8:0:0']
	])('counts %s as %s', (ip, counted) => {
		expect(addressOf(ip)).toBe(counted);
	});

	it.each(['/meet/abc?lane=main&token=x', '/meet/' + 'a'.repeat(64) + '?lane=Main!&token=' + 'a'.repeat(43), '/other/' + 'a'.repeat(64)])('refuses %s', (path) => {
		expect(parseEntry(new URL(`https://example.org${path}`))).toBeNull();
	});
});
