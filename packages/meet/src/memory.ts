import { PING, PONG, parseEntry, tokenFits, type DeviceSocket, type Entry } from './protocol.js';
import { House, UNLIMITED, type Limits, type Member } from './room.js';

// A meeting point in memory, for tests: the real protocol and the real rooms, without a network. `connect` is what
// a device is given in place of `new WebSocket(url)`.

/** A device's end of a connection that is no socket: what it sends reaches the room in this process */
export class MemorySocket implements DeviceSocket {
	binaryType = 'arraybuffer';
	bufferedAmount = 0;
	onopen: ((event: unknown) => void) | null = null;
	onmessage: ((event: { data: unknown }) => void) | null = null;
	onclose: ((event: { code: number }) => void) | null = null;
	onerror: ((event: unknown) => void) | null = null;
	/** Set by the meeting point once the connection is in a room */
	toRoom: ((data: string | ArrayBuffer) => void) | null = null;
	leave: (() => void) | null = null;
	closed = false;

	send(data: string | ArrayBuffer) {
		if (this.closed) throw new Error('closed');
		// As a network would: the room gets its own copy
		const copy = typeof data === 'string' ? data : data.slice(0);
		queueMicrotask(() => this.toRoom?.(copy));
	}

	close() {
		this.end(1000);
	}

	/** The connection ends, from either side */
	end(code: number) {
		if (this.closed) return;
		this.closed = true;
		this.leave?.();
		queueMicrotask(() => this.onclose?.({ code }));
	}
}

export interface MemoryMeetingPoint {
	/** `inside`: a device of the meeting point itself (a hub's own), let in whatever `admit` says */
	connect(url: string, inside?: boolean): DeviceSocket;
	/** Whether a connection from outside may enter (a locked meeting point); unset: everybody */
	admit?: (entry: Entry) => boolean;
	/** While set, packets wait in the room instead of reaching their device (a receiver that doesn't keep up) */
	stalled: boolean;
	/** Bytes waiting in the rooms */
	held(): number;
	/** Hands on what waited */
	release(): void;
	/** Every connection is lost, as when the network goes */
	drop(): void;
	connections(): number;
	/** Refuses every new connection (the meeting point can't be reached) */
	down: boolean;
}

export function memoryMeetingPoint(limits: Limits = UNLIMITED, now: () => number = Date.now): MemoryMeetingPoint {
	let waiting: { socket: MemorySocket; data: string | ArrayBuffer }[] = [];
	const deliver = (socket: MemorySocket, data: string | ArrayBuffer) => queueMicrotask(() => !socket.closed && socket.onmessage?.({ data }));
	const house = new House<MemorySocket>(
		limits,
		{
			send: (socket, data) => {
				if (point.stalled && typeof data !== 'string') waiting.push({ socket, data });
				else deliver(socket, data);
			},
			close: (socket, code) => queueMicrotask(() => socket.end(code))
		},
		now
	);

	const point: MemoryMeetingPoint = {
		stalled: false,
		down: false,
		held: () => waiting.reduce((sum, { data }) => sum + (typeof data === 'string' ? 0 : data.byteLength), 0),
		release() {
			const all = waiting;
			waiting = [];
			for (const { socket, data } of all) deliver(socket, data);
		},
		drop() {
			for (const socket of house.sockets()) socket.end(1006);
		},
		connections: () => house.connections(),
		connect(url, inside = false) {
			const client = new MemorySocket();
			void (async () => {
				const entry = parseEntry(new URL(url.replace(/^ws/, 'http')));
				if (point.down || !entry || !(await tokenFits(entry)) || client.closed || (!inside && point.admit && !point.admit(entry))) {
					client.onerror?.({});
					return client.end(1006);
				}
				client.onopen?.({});
				let member: Member<MemorySocket> | null = null;
				client.leave = () => member && house.leave(entry.room, member);
				client.toRoom = (data) => {
					if (client.closed || !member) return;
					if (data === PING) return deliver(client, PONG);
					if (typeof data !== 'string') house.packet(entry.room, member, data);
				};
				member = house.enter(entry.room, entry.lane, client);
			})();
			return client;
		}
	};
	return point;
}
