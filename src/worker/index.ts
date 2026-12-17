import { DurableObject } from 'cloudflare:workers';
import { CLOSED, MEET_PATH, PING, PONG, parseEntry, tokenFits } from '@in-browser/meet/protocol.js';
import { Room, dayEnd, dayOf, spend, usedUp, type Limits, type Member, type Sockets, type Usage } from '@in-browser/meet/room.js';

// The site's Worker: the static pages, and under `/meet/` the meeting point of the device sync – one Durable Object
// per room, which passes encrypted packets on between the devices in it and keeps none of them
// (`packages/meet`). It sleeps while nobody sends (hibernating WebSockets): an idle room costs nothing.
//
// Everything here is sized to stay within the free plan (`hosting.md`): a room and an internet address each have a
// share of the day. What code can't count is the request that reaches the Worker at all – that is the rate limiting
// rule in front of `/meet/*` (set in the dashboard).

/** What a room passes on per day */
const ROOM: Limits = { connections: 64, bytesPerDay: 5 * 2 ** 30, packetsPerDay: 200_000 };
/** What the rooms pass on per day for one internet address (an IPv6 network counts as one) */
const ADDRESS = { bytesPerDay: 20 * 2 ** 30, packetsPerDay: 400_000 };
/** A connection's count is written to it (it survives the room's sleep) every so many bytes */
const NOTE_EVERY = 1 << 20;
/** … and told to its address every so much, and when it closes with more than `REPORT_LEAST` */
const REPORT_EVERY = { bytes: 64 << 20, packets: 4096 };
const REPORT_LEAST = { bytes: 1 << 20, packets: 256 };

/** Kept with a connection across the room's sleep: who it is and what it sent on `day` */
interface Kept {
	id: number;
	lane: string;
	address: string;
	day: number;
	bytes: number;
	packets: number;
	/** Of these, told to the address already */
	toldBytes: number;
	toldPackets: number;
}

interface Held {
	member: Member<WebSocket>;
	kept: Kept;
	/** `kept.bytes` not yet written to the connection */
	unsaved: number;
}

const tagOf = (id: number) => `p${id}`;
const ADDRESS_HEADER = 'x-meet-address';
const none = (day: number): Usage => ({ day, bytes: 0, packets: 0 });

/** The address a request counts for: an IPv4 address, or the /64 of an IPv6 one (a household has all of it) */
export function addressOf(ip: string): string {
	if (!ip.includes(':')) return ip;
	const [head, tail = ''] = ip.split('::');
	const groups = head.split(':').filter(Boolean);
	const missing = 8 - groups.length - tail.split(':').filter(Boolean).length;
	return [...groups, ...Array<string>(Math.max(0, missing)).fill('0')].slice(0, 4).join(':');
}

/** One day's count kept under `usage`; nothing of the object stays after that day */
function keepUsage(ctx: DurableObjectState, add: { bytes: number; packets: number }): Usage {
	const now = Date.now();
	const stored = ctx.storage.kv.get<Usage>('usage') ?? none(dayOf(now));
	const usage = spend(stored, now, add.bytes, add.packets);
	ctx.storage.kv.put('usage', usage);
	void ctx.storage.setAlarm(dayEnd(now) + 60_000);
	return usage;
}

export class MeetingRoom extends DurableObject<Env> {
	private held = new Map<WebSocket, Held>();
	private usage: Usage;
	private sockets: Sockets<WebSocket>;
	private room: Room<WebSocket>;

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
		this.sockets = {
			count: () => ctx.getWebSockets().length,
			all: () => ctx.getWebSockets().map((socket) => this.hold(socket).member),
			inLane: (lane) => ctx.getWebSockets(lane).map((socket) => this.hold(socket).member),
			find: (id) => {
				const socket = ctx.getWebSockets(tagOf(id))[0];
				return socket && this.hold(socket).member;
			},
			send: (socket, data) => {
				try {
					socket.send(data);
				} catch {
					// closed meanwhile: its `leave` follows
				}
			},
			close: (socket, code, reason) => {
				try {
					socket.close(code, reason);
				} catch {
					// closed already
				}
			}
		};
		this.room = new Room(this.sockets, ROOM);
		// What the room passed on today: what closed connections left behind, and what the open ones carry
		const today = dayOf(Date.now());
		const stored = ctx.storage.kv.get<Usage>('usage');
		this.usage = stored?.day === today ? stored : none(today);
		for (const socket of ctx.getWebSockets()) {
			const { kept } = this.hold(socket);
			if (kept.day === today) this.usage = spend(this.usage, Date.now(), kept.bytes, kept.packets);
		}
	}

	private hold(socket: WebSocket): Held {
		let held = this.held.get(socket);
		if (!held) {
			const kept = socket.deserializeAttachment() as Kept;
			held = { member: { id: kept.id, lane: kept.lane, socket }, kept, unsaved: 0 };
			this.held.set(socket, held);
		}
		return held;
	}

	async fetch(request: Request): Promise<Response> {
		const entry = parseEntry(new URL(request.url));
		if (!entry) return new Response(null, { status: 400 });
		const id = this.room.admit();
		const pair = new WebSocketPair();
		const [client, server] = [pair[0], pair[1]];
		if (id === 'full') {
			// Taken in by hand to say why, never part of the room
			server.accept();
			server.close(CLOSED.full, 'full');
			return new Response(null, { status: 101, webSocket: client });
		}
		const kept: Kept = { id, lane: entry.lane, address: request.headers.get(ADDRESS_HEADER) ?? '', day: dayOf(Date.now()), bytes: 0, packets: 0, toldBytes: 0, toldPackets: 0 };
		this.ctx.acceptWebSocket(server, [entry.lane, tagOf(id)]);
		server.serializeAttachment(kept);
		this.room.entered(this.hold(server).member, this.usage);
		return new Response(null, { status: 101, webSocket: client });
	}

	webSocketMessage(socket: WebSocket, message: ArrayBuffer | string) {
		// Text is a sign of life answered without us; anything else in text isn't ours
		if (typeof message === 'string') return;
		const held = this.hold(socket);
		const before = this.usage;
		const after = this.room.packet(held.member, message, before);
		if (!after) return;
		this.usage = after;
		if (after.packets === before.packets && after.day === before.day) return;
		const { kept } = held;
		if (kept.day !== after.day) Object.assign(kept, { day: after.day, bytes: 0, packets: 0, toldBytes: 0, toldPackets: 0 });
		kept.bytes += message.byteLength;
		kept.packets++;
		held.unsaved += message.byteLength;
		const tell = kept.bytes - kept.toldBytes >= REPORT_EVERY.bytes || kept.packets - kept.toldPackets >= REPORT_EVERY.packets;
		if (tell) this.report(held);
		if (tell || held.unsaved >= NOTE_EVERY) {
			held.unsaved = 0;
			socket.serializeAttachment(kept);
		}
	}

	/** Tells the connection's address what it sent since the last time; an address over its share is paused here */
	private report(held: Held) {
		const { kept } = held;
		const [bytes, packets] = [kept.bytes - kept.toldBytes, kept.packets - kept.toldPackets];
		kept.toldBytes = kept.bytes;
		kept.toldPackets = kept.packets;
		if (!kept.address) return;
		this.ctx.waitUntil(
			this.env.ADDRESS.getByName(kept.address)
				.spent(bytes, packets)
				.then(
					(within) => {
						if (!within) this.room.pause(this.sockets.all().filter((member) => this.hold(member.socket).kept.address === kept.address));
					},
					() => {}
				)
		);
	}

	webSocketClose(socket: WebSocket, code: number, reason: string) {
		this.gone(socket);
		try {
			socket.close(code === 1005 || code === 1006 || code === 1015 ? 1000 : code, reason);
		} catch {
			// answered by the runtime already
		}
	}

	webSocketError(socket: WebSocket) {
		this.gone(socket);
	}

	/** A connection went: what it sent today stays with the room, the others in its lane learn of it */
	private gone(socket: WebSocket) {
		const held = this.hold(socket);
		this.held.delete(socket);
		const { kept } = held;
		if (kept.day === dayOf(Date.now()) && kept.packets) {
			keepUsage(this.ctx, kept);
			if (kept.bytes - kept.toldBytes >= REPORT_LEAST.bytes || kept.packets - kept.toldPackets >= REPORT_LEAST.packets) this.report(held);
		}
		this.room.left(held.member);
	}

	async alarm() {
		if (this.ctx.getWebSockets().length) {
			// Still in use: the open connections carry today's count, yesterday's is of no use
			this.ctx.storage.kv.delete('usage');
			return;
		}
		await this.ctx.storage.deleteAll();
	}
}

/** What the rooms passed on today for one internet address */
export class Address extends DurableObject<Env> {
	/** Whether the address may still enter rooms today */
	allowed(): boolean {
		const usage = this.ctx.storage.kv.get<Usage>('usage');
		return !usage || !usedUp(usage, Date.now(), ADDRESS);
	}

	/** Counts what a room passed on for it; `false` once its share is used up */
	spent(bytes: number, packets: number): boolean {
		return !usedUp(keepUsage(this.ctx, { bytes, packets }), Date.now(), ADDRESS);
	}

	async alarm() {
		await this.ctx.storage.deleteAll();
	}
}

/** Taken in only to say that today is used up, as a room says it */
function paused(): Response {
	const pair = new WebSocketPair();
	pair[1].accept();
	pair[1].send(JSON.stringify({ t: 'paused', until: dayEnd(Date.now()) }));
	pair[1].close(CLOSED.paused, 'paused');
	return new Response(null, { status: 101, webSocket: pair[0] });
}

export default {
	async fetch(request, env): Promise<Response> {
		const url = new URL(request.url);
		if (!url.pathname.startsWith(MEET_PATH)) return env.ASSETS.fetch(request);
		const entry = parseEntry(url);
		if (!entry || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 400 });
		// Checked here, so a wrong token wakes no room
		if (!(await tokenFits(entry))) return new Response(null, { status: 403 });
		const address = addressOf(request.headers.get('CF-Connecting-IP') ?? '');
		if (address && !(await env.ADDRESS.getByName(address).allowed())) return paused();
		const headers = new Headers(request.headers);
		headers.set(ADDRESS_HEADER, address);
		return env.MEET.getByName(entry.room).fetch(new Request(request, { headers }));
	}
} satisfies ExportedHandler<Env>;
