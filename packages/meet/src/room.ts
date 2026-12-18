import { CLOSED, packetPeer, setPacketPeer, type RoomMessage } from './protocol.js';

// One room of a meeting point, without its platform: the Worker keeps the connections as hibernating WebSockets,
// a hub in a map – both hand them over as `Sockets`. The room keeps nothing itself, so it can be made anew for
// every message (a Durable Object forgets what it had in memory when it sleeps).

/** One connection in the room */
export interface Member<S> {
	/** Its number in this room, what packets name */
	id: number;
	lane: string;
	socket: S;
}

/** The connections of a room, as the platform holds them. Sending and closing never throw. */
export interface Sockets<S> {
	count(): number;
	inLane(lane: string): Member<S>[];
	find(id: number): Member<S> | undefined;
	send(socket: S, data: string | ArrayBuffer): void;
	close(socket: S, code: number, reason: string): void;
	all(): Member<S>[];
}

export interface Limits {
	/** Connections a room holds at once */
	connections: number;
	/** Bytes passed on per day (UTC), `Infinity` for none */
	bytesPerDay: number;
	/** Packets passed on per day – small ones cost a meeting point as much as large ones */
	packetsPerDay: number;
}

/** What was passed on in a day */
export interface Usage {
	day: number;
	bytes: number;
	packets: number;
}

const DAY = 24 * 60 * 60 * 1000;
export const dayOf = (now: number) => Math.floor(now / DAY);
/** When the day of `now` ends */
export const dayEnd = (now: number) => (dayOf(now) + 1) * DAY;

/** `usage` with `bytes` in `packets` more, counted from zero on a new day */
export function spend(usage: Usage, now: number, bytes: number, packets = 1): Usage {
	const day = dayOf(now);
	const today = usage.day === day;
	return { day, bytes: (today ? usage.bytes : 0) + bytes, packets: (today ? usage.packets : 0) + packets };
}

export const usedUp = (usage: Usage, now: number, limits: Pick<Limits, 'bytesPerDay' | 'packetsPerDay'>) =>
	usage.day === dayOf(now) && (usage.bytes >= limits.bytesPerDay || usage.packets >= limits.packetsPerDay);

export class Room<S> {
	constructor(
		private sockets: Sockets<S>,
		private limits: Limits,
		private now: () => number = Date.now
	) {}

	private tell(socket: S, message: RoomMessage) {
		this.sockets.send(socket, JSON.stringify(message));
	}

	/** A number for a connection that wants in; `'full'` when the room takes no more */
	admit(): number | 'full' {
		if (this.sockets.count() >= this.limits.connections) return 'full';
		for (;;) {
			const id = crypto.getRandomValues(new Uint32Array(1))[0];
			if (id && !this.sockets.find(id)) return id;
		}
	}

	/** The platform has taken the connection in: it learns who is in its lane, they learn of it. With the day's
	 * share used up it is told so and goes again. */
	entered(member: Member<S>, usage: Usage) {
		if (usedUp(usage, this.now(), this.limits)) return this.pause([member]);
		const others = this.sockets.inLane(member.lane).filter((other) => other.id !== member.id);
		this.tell(member.socket, { t: 'hello', id: member.id, peers: others.map((other) => other.id) });
		for (const other of others) this.tell(other.socket, { t: 'join', id: member.id });
	}

	/** A packet from `member`: on to the device it names, in the same lane only. Returns the room's usage after it
	 * (the platform keeps it); `null` for what is no packet – the connection closes. A packet counts whether it is
	 * passed on or not: reaching the room is what costs, and one for nobody would otherwise be free for ever. */
	packet(member: Member<S>, packet: ArrayBuffer, usage: Usage): Usage | null {
		const to = packetPeer(packet);
		if (to === null) {
			this.sockets.close(member.socket, CLOSED.invalid, 'invalid');
			return null;
		}
		const now = this.now();
		if (usedUp(usage, now, this.limits)) {
			this.pause(this.sockets.all());
			return usage;
		}
		const size = packet.byteLength;
		const target = this.sockets.find(to);
		// Gone meanwhile (its `leave` is on the way or has arrived), or never there: counted, not passed on
		if (target && target.lane === member.lane) this.sockets.send(target.socket, setPacketPeer(packet, member.id));
		return spend(usage, now, size);
	}

	/** The connection is gone (the platform has dropped it already) */
	left(member: Member<S>) {
		for (const other of this.sockets.inLane(member.lane)) if (other.id !== member.id) this.tell(other.socket, { t: 'leave', id: member.id });
	}

	/** Tells `members` that nothing more is passed on today and closes them */
	pause(members: Member<S>[]) {
		const until = dayEnd(this.now());
		for (const member of members) {
			this.tell(member.socket, { t: 'paused', until });
			this.sockets.close(member.socket, CLOSED.paused, 'paused');
		}
	}
}

/** The rooms of a meeting point that keeps its connections in memory (a hub, the dev server, tests). The platform
 * says how to send to and close one of its connections. */
export class House<S> {
	private rooms = new Map<string, { members: Member<S>[]; usage: Usage; room: Room<S> }>();

	constructor(
		private limits: Limits,
		private io: Pick<Sockets<S>, 'send' | 'close'>,
		private now: () => number = Date.now
	) {}

	/** Takes `socket` into `room`; `null` when the room is full (the socket is closed with the reason) */
	enter(name: string, lane: string, socket: S): Member<S> | null {
		let state = this.rooms.get(name);
		if (!state) {
			const members: Member<S>[] = [];
			const sockets: Sockets<S> = {
				count: () => members.length,
				all: () => [...members],
				inLane: (wanted) => members.filter((member) => member.lane === wanted),
				find: (id) => members.find((member) => member.id === id),
				send: this.io.send,
				close: this.io.close
			};
			this.rooms.set(name, (state = { members, usage: { day: 0, bytes: 0, packets: 0 }, room: new Room(sockets, this.limits, this.now) }));
		}
		const id = state.room.admit();
		if (id === 'full') {
			this.io.close(socket, CLOSED.full, 'full');
			return null;
		}
		const member: Member<S> = { id, lane, socket };
		state.members.push(member);
		state.room.entered(member, state.usage);
		return member;
	}

	packet(name: string, member: Member<S>, packet: ArrayBuffer) {
		const state = this.rooms.get(name);
		if (state?.members.includes(member)) state.usage = state.room.packet(member, packet, state.usage) ?? state.usage;
	}

	leave(name: string, member: Member<S>) {
		const state = this.rooms.get(name);
		const at = state?.members.indexOf(member) ?? -1;
		if (!state || at < 0) return;
		state.members.splice(at, 1);
		state.room.left(member);
		// An empty room keeps its count for the day only while there is one
		if (!state.members.length && !Number.isFinite(this.limits.bytesPerDay) && !Number.isFinite(this.limits.packetsPerDay)) this.rooms.delete(name);
	}

	connections(): number {
		let count = 0;
		for (const { members } of this.rooms.values()) count += members.length;
		return count;
	}

	/** Every connection, as the platform holds it */
	sockets(): S[] {
		return [...this.rooms.values()].flatMap(({ members }) => members.map((member) => member.socket));
	}
}

/** No limits: a meeting point of one's own */
export const UNLIMITED: Limits = { connections: 256, bytesPerDay: Infinity, packetsPerDay: Infinity };

/** Which rooms of a locked meeting point (a hub) are open: a room is while somebody with a right of their own holds
 * it – the hub's own device, a device signed in at it. Everybody else gets into open rooms only. */
export class Doors {
	private held = new Map<unknown, Set<string>>();

	/** The rooms `holder` keeps open from now on (in place of those before) */
	hold(holder: unknown, rooms: Iterable<string>) {
		this.held.set(holder, new Set(rooms));
	}

	release(holder: unknown) {
		this.held.delete(holder);
	}

	isOpen(room: string): boolean {
		for (const rooms of this.held.values()) if (rooms.has(room)) return true;
		return false;
	}
}
