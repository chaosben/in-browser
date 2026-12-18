// What a device and a meeting point say to each other. A device enters a room with one WebSocket per lane
// (`/meet/<room>?lane=<name>&token=<token>`); the room tells it who else is in that lane and passes packets on
// between them. It reads nothing of a packet but the number of the device it is for.
//
// Text messages come from the room only (`RoomMessage`, JSON). A binary message is a packet: four bytes with the
// number of the device it goes to, then whatever the devices agreed on. The room replaces the number with the
// sender's and hands it on.

/** Where the rooms are, on the site's Worker and on a hub */
export const MEET_PATH = '/meet/';

/** Bytes in front of every packet: the other device's number (big-endian) */
export const HEADER = 4;
/** The largest packet a room passes on, header included */
export const MAX_PACKET = (1 << 20) + 64;

/** Close codes of the room. 4001: the room's share of the day is used up (`paused` was sent first), 4002: the room
 * holds as many connections as it takes, 4003: something that is no packet */
export const CLOSED = { paused: 4001, full: 4002, invalid: 4003 } as const;

/** A sign of life: the device sends `PING` as text, the room answers `PONG` (on the Worker without waking it) */
export const PING = 'ping';
export const PONG = 'pong';

/** What a device needs of its connection: a WebSocket, or its stand-in in tests (`memory.ts`) */
export interface DeviceSocket {
	binaryType: string;
	readonly bufferedAmount: number;
	onopen: ((event: unknown) => void) | null;
	onmessage: ((event: { data: unknown }) => void) | null;
	onclose: ((event: { code: number }) => void) | null;
	onerror: ((event: unknown) => void) | null;
	send(data: string | ArrayBuffer): void;
	close(): void;
}

export type RoomMessage =
	/** The first message: this connection's number and the others in its lane */
	| { t: 'hello'; id: number; peers: number[] }
	| { t: 'join'; id: number }
	| { t: 'leave'; id: number }
	/** Nothing more is passed on until `until` (ms); the connection closes with `CLOSED.paused` */
	| { t: 'paused'; until: number };

export interface Entry {
	room: string;
	lane: string;
	token: string;
	/** An access key (a hub shared with friends) */
	key?: string;
}

const ROOM = /^[0-9a-f]{64}$/;
const LANE = /^[a-z]{1,16}$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const KEY = /^[A-Za-z0-9_-]{16,128}$/;

/** What an address asks for, `null` unless it is a well-formed way into a room */
export function parseEntry(url: URL): Entry | null {
	if (!url.pathname.startsWith(MEET_PATH)) return null;
	const room = url.pathname.slice(MEET_PATH.length);
	const lane = url.searchParams.get('lane') ?? '';
	const token = url.searchParams.get('token') ?? '';
	const key = url.searchParams.get('key') ?? undefined;
	if (!ROOM.test(room) || !LANE.test(lane) || !TOKEN.test(token) || (key !== undefined && !KEY.test(key))) return null;
	return { room, lane, token, ...(key === undefined ? {} : { key }) };
}

/** The address of a room at a meeting point (`origin`: scheme `wss:` and host) */
export function entryUrl(origin: string, entry: Entry): string {
	const query = new URLSearchParams({ lane: entry.lane, token: entry.token, ...(entry.key === undefined ? {} : { key: entry.key }) });
	return `${origin}${MEET_PATH}${entry.room}?${query}`;
}

const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const base64Url = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const digest = (text: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));

/** What lets a device into a room: made from the room's secret, never the secret itself */
export async function tokenOf(secret: string): Promise<string> {
	return base64Url(await digest(`in-browser meet token\n${secret}`));
}

/** A room's name is the hash of its token: who has no token can't name the room, and the meeting point checks a
 * token without keeping anything */
export async function roomOf(token: string): Promise<string> {
	return hex(await digest(`in-browser meet room\n${token}`));
}

export async function tokenFits(entry: Entry): Promise<boolean> {
	return (await roomOf(entry.token)) === entry.room;
}

/** The device a packet names, `null` for what is no packet */
export function packetPeer(packet: ArrayBuffer): number | null {
	if (packet.byteLength < HEADER || packet.byteLength > MAX_PACKET) return null;
	return new DataView(packet).getUint32(0);
}

/** Writes the other device's number in front (in place) */
export function setPacketPeer(packet: ArrayBuffer, peer: number): ArrayBuffer {
	new DataView(packet).setUint32(0, peer);
	return packet;
}

/** A packet for `peer` with `body` */
export function packet(peer: number, body: Uint8Array): ArrayBuffer {
	const bytes = new Uint8Array(HEADER + body.length);
	new DataView(bytes.buffer).setUint32(0, peer);
	bytes.set(body, HEADER);
	return bytes.buffer;
}

export function parseRoomMessage(text: string): RoomMessage | null {
	try {
		const value = JSON.parse(text) as RoomMessage;
		return value && typeof value === 'object' && typeof value.t === 'string' ? value : null;
	} catch {
		return null;
	}
}

/** The address a connection counts for: an IPv4 address (also written as an IPv6 one, `::ffff:192.0.2.1`), or the
 * /64 of an IPv6 one (a household has all of it) */
export function addressOf(ip: string): string {
	const plain = ip.replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, '');
	if (!plain.includes(':')) return plain;
	const [head, tail = ''] = plain.split('::');
	const groups = head.split(':').filter(Boolean);
	const missing = 8 - groups.length - tail.split(':').filter(Boolean).length;
	return [...groups, ...Array<string>(Math.max(0, missing)).fill('0')].slice(0, 4).join(':');
}
