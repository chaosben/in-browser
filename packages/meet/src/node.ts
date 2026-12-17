import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { MAX_PACKET, MEET_PATH, PING, PONG, parseEntry, tokenFits } from './protocol.js';
import { House, UNLIMITED, type Limits, type Member } from './room.js';

// The meeting point in Node, on a web server of one's own: the dev server here, a user's hub later. It takes the
// upgrade requests under `/meet/` of an HTTP server; everything else stays the server's.

export interface NodeMeetingPoint {
	/** Takes the request when it is a way into a room; `false`: not ours, the server goes on with it */
	upgrade(request: IncomingMessage, socket: Duplex, head: Buffer): boolean;
	close(): void;
}

export function nodeMeetingPoint(limits: Limits = UNLIMITED): NodeMeetingPoint {
	const server = new WebSocketServer({ noServer: true, maxPayload: MAX_PACKET });
	const house = new House<WebSocket>(limits, {
		send: (socket, data) => {
			if (socket.readyState === socket.OPEN) socket.send(data, { binary: typeof data !== 'string' });
		},
		close: (socket, code, reason) => socket.close(code, reason)
	});
	const refuse = (socket: Duplex, status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);

	return {
		upgrade(request, socket, head) {
			const url = new URL(request.url ?? '/', 'http://localhost');
			if (!url.pathname.startsWith(MEET_PATH)) return false;
			const entry = parseEntry(url);
			if (!entry) return (refuse(socket, '400 Bad Request'), true);
			void tokenFits(entry).then((fits) => {
				if (!fits) return refuse(socket, '403 Forbidden');
				server.handleUpgrade(request, socket, head, (ws) => {
					let member: Member<WebSocket> | null = null;
					ws.on('message', (data: Buffer, binary: boolean) => {
						if (!member) return;
						if (!binary) return void (data.toString() === PING && ws.send(PONG));
						// Its own buffer: the room writes the sender's number into it
						const bytes = new Uint8Array(data.byteLength);
						bytes.set(data);
						house.packet(entry.room, member, bytes.buffer);
					});
					ws.on('close', () => member && house.leave(entry.room, member));
					ws.on('error', () => ws.terminate());
					member = house.enter(entry.room, entry.lane, ws);
				});
			});
			return true;
		},
		close() {
			for (const socket of house.sockets()) socket.terminate();
			server.close();
		}
	};
}
