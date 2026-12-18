import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { MemorySocket } from './memory.js';
import { CLOSED, MAX_PACKET, MEET_PATH, PING, PONG, parseEntry, tokenFits, type DeviceSocket, type Entry, type RoomMessage } from './protocol.js';
import { House, UNLIMITED, type Limits, type Member } from './room.js';

// The meeting point in Node, on a web server of one's own: the dev server, and a user's hub. It takes the upgrade
// requests under `/meet/` of an HTTP server; everything else stays the server's. A device in the same process (the
// hub's own) comes in without a socket (`connect`).

export interface NodeMeetingOptions {
	limits?: Limits;
	/** Whether a connection from outside may enter (a locked meeting point); without it everybody may */
	admit?(entry: Entry, request: IncomingMessage): boolean;
	/** A connection from outside came in, or went */
	entered?(entry: Entry): void;
	left?(entry: Entry): void;
	/** A packet of a connection from outside was passed on */
	passed?(entry: Entry, bytes: number): void;
}

export interface NodeMeetingPoint {
	/** Takes the request when it is a way into a room; `false`: not ours, the server goes on with it */
	upgrade(request: IncomingMessage, socket: Duplex, head: Buffer): boolean;
	/** In place of `new WebSocket(url)` for a device in this process: always let in */
	connect(url: string): DeviceSocket;
	/** Tells the connections from outside that `match` that nothing more is passed on until `until`, and closes them */
	pause(match: (entry: Entry) => boolean, until: number): void;
	close(): void;
}

/** One connection as the rooms hold it: a socket, or a device in this process */
interface Conn {
	entry: Entry;
	outside: boolean;
	send(data: string | ArrayBuffer): void;
	close(code: number, reason: string): void;
	/** Gone at once, without a goodbye */
	end(): void;
}

/** A sign of life from the server this often: a web server in front ends connections it takes for silent */
const BEAT = 30_000;

export function nodeMeetingPoint(options: NodeMeetingOptions = {}): NodeMeetingPoint {
	const server = new WebSocketServer({ noServer: true, maxPayload: MAX_PACKET });
	const house = new House<Conn>(options.limits ?? UNLIMITED, {
		send: (conn, data) => conn.send(data),
		close: (conn, code, reason) => conn.close(code, reason)
	});
	const refuse = (socket: Duplex, status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
	const beat = setInterval(() => {
		for (const socket of server.clients) if (socket.readyState === socket.OPEN) socket.ping();
	}, BEAT);
	beat.unref();

	const take = (entry: Entry, ws: WebSocket) => {
		const conn: Conn = {
			entry,
			outside: true,
			send: (data) => {
				if (ws.readyState === ws.OPEN) ws.send(data, { binary: typeof data !== 'string' });
			},
			close: (code, reason) => ws.close(code, reason),
			end: () => ws.terminate()
		};
		let member: Member<Conn> | null = null;
		ws.on('message', (data: Buffer, binary: boolean) => {
			if (!member) return;
			// Text is the sign of life and nothing else
			if (!binary) return void (data.toString() === PING ? ws.send(PONG) : ws.close(CLOSED.invalid, 'invalid'));
			// Its own buffer: the room writes the sender's number into it
			const bytes = new Uint8Array(data.byteLength);
			bytes.set(data);
			house.packet(entry.room, member, bytes.buffer);
			options.passed?.(entry, bytes.byteLength);
		});
		ws.on('close', () => {
			if (!member) return;
			house.leave(entry.room, member);
			options.left?.(entry);
		});
		ws.on('error', () => ws.terminate());
		member = house.enter(entry.room, entry.lane, conn);
		if (member) options.entered?.(entry);
	};

	return {
		upgrade(request, socket, head) {
			const url = new URL(request.url ?? '/', 'http://localhost');
			if (!url.pathname.startsWith(MEET_PATH)) return false;
			const entry = parseEntry(url);
			// From here the socket is ours, and the server has taken its listeners off: an error nobody listens for
			// (the visitor hangs up while the token is checked) would end the process
			socket.on('error', () => socket.destroy());
			if (!entry) return (refuse(socket, '400 Bad Request'), true);
			tokenFits(entry)
				.then((fits) => {
					if (socket.destroyed) return;
					if (!fits || (options.admit && !options.admit(entry, request))) return refuse(socket, '403 Forbidden');
					server.handleUpgrade(request, socket, head, (ws) => take(entry, ws));
				})
				.catch(() => socket.destroy());
			return true;
		},
		connect(url) {
			const client = new MemorySocket();
			void (async () => {
				const entry = parseEntry(new URL(url.replace(/^ws/, 'http')));
				if (!entry || !(await tokenFits(entry)) || client.closed) return client.end(1006);
				const deliver = (data: string | ArrayBuffer) => queueMicrotask(() => !client.closed && client.onmessage?.({ data }));
				const conn: Conn = { entry, outside: false, send: deliver, close: (code) => queueMicrotask(() => client.end(code)), end: () => client.end(1006) };
				let member: Member<Conn> | null = null;
				client.leave = () => member && house.leave(entry.room, member);
				client.toRoom = (data) => {
					if (client.closed || !member) return;
					if (data === PING) return deliver(PONG);
					if (typeof data !== 'string') house.packet(entry.room, member, data);
				};
				client.onopen?.({});
				member = house.enter(entry.room, entry.lane, conn);
			})();
			return client;
		},
		pause(match, until) {
			const message: RoomMessage = { t: 'paused', until };
			for (const conn of house.sockets()) {
				if (!conn.outside || !match(conn.entry)) continue;
				conn.send(JSON.stringify(message));
				conn.close(CLOSED.paused, 'paused');
			}
		},
		close() {
			clearInterval(beat);
			for (const conn of house.sockets()) conn.end();
			server.close();
		}
	};
}
