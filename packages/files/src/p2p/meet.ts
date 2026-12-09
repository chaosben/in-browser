import type { Link } from './link.js';

// The hub as meeting point: a device of the group reaches the hub directly, with nothing exchanged at that moment,
// and finds the other devices through it – the public relays only when that fails. The hub waits with one ICE lite
// connection per device; what the device needs to reach it is the device's “ticket” (addresses, port, ICE user and
// password, the hub's certificate fingerprint), handed over on a signed-in connection and kept only on that device.
// The hub knows the fingerprint of a certificate the device keeps (`direct.ts`), so only that device gets in; the
// sign-in on the connection (`auth.ts`) then works as on every other.

export interface Ticket {
	ufrag: string;
	pwd: string;
	/** The hub's certificate, `sha-256 AB:CD:…` */
	fingerprint: string;
	/** Where the hub answers: address and port (IPv4 and IPv6, the local network and the public address) */
	hosts: [string, number][];
}

/** The hub's side (`packages/hub/src/direct.ts`) */
export interface MeetingPoint {
	/** A new ticket for `device`, whose certificate has `fingerprint` (its earlier unused one stops working);
	 * null when no port is left (the device keeps finding the hub through the relays) */
	ticket(device: string, fingerprint: string): Promise<Ticket | null>;
	/** Waiting connections of other devices than these stop (removed, or not seen for long) */
	keep(devices: Set<string>): void;
	/** A device came in through its ticket */
	onLink(handler: (link: Link, device: string) => void): void;
	stop(): void;
}

/** A device's side (`direct.ts`): its certificate, reaching the hub, and connections to other devices whose offer and
 * answer pass through the hub */
export interface Direct {
	fingerprint(): Promise<string>;
	dial(ticket: Ticket, timeout: number): Promise<Link>;
	/** Offers a connection; `answer` passes the offer on and returns the other side's answer */
	call(answer: (offer: string) => Promise<string>, timeout: number): Promise<Link>;
	/** Answers an offer; the link follows once the connection is open */
	accept(offer: string, timeout: number): Promise<{ answer: string; link: Promise<Link> }>;
}

/** A device's ticket as it keeps it, with the hub it came from */
export interface HubTicket {
	hub: string;
	ticket: Ticket;
}

const FINGERPRINT = /^sha-256 ([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
/** An ICE user name or password */
export const ICE_CHARS = /^[A-Za-z0-9+/]{4,256}$/;

/** A certificate fingerprint as the SDP writes it, normalized; null when it isn't one */
export function fingerprintOf(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const [algorithm, hash] = value.trim().split(/\s+/);
	const normalized = `${algorithm?.toLowerCase()} ${hash?.toUpperCase()}`;
	return FINGERPRINT.test(normalized) ? normalized : null;
}

/** A ticket as it came over the wire, checked (null when anything is off) */
export function ticketOf(value: unknown): Ticket | null {
	if (!value || typeof value !== 'object') return null;
	const t = value as Record<string, unknown>;
	const fingerprint = fingerprintOf(t.fingerprint);
	if (typeof t.ufrag !== 'string' || !ICE_CHARS.test(t.ufrag) || typeof t.pwd !== 'string' || !ICE_CHARS.test(t.pwd) || !fingerprint) return null;
	if (!Array.isArray(t.hosts)) return null;
	const hosts = t.hosts.filter(
		(h): h is [string, number] =>
			Array.isArray(h) && typeof h[0] === 'string' && /^[0-9a-fA-F.:]{2,45}$/.test(h[0]) && Number.isInteger(h[1]) && h[1] > 0 && h[1] < 65536
	);
	if (!hosts.length || hosts.length > 16) return null;
	return { ufrag: t.ufrag, pwd: t.pwd, fingerprint, hosts };
}

/** Both certificates of a direct connection in an order that doesn't depend on the side (what the sign-in binds to,
 * like `connectionFingerprints` of other connections) */
export const pairFingerprints = (a: string, b: string) => [a, b].sort().join('|');

/** The hub's offer, put together by the device from its ticket (ICE lite: the hub only answers checks) */
export function hubOffer(ticket: Ticket): string {
	return [
		'v=0',
		'o=- 1 2 IN IP4 127.0.0.1',
		's=-',
		't=0 0',
		'a=group:BUNDLE 0',
		'a=ice-lite',
		'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
		'c=IN IP4 0.0.0.0',
		`a=ice-ufrag:${ticket.ufrag}`,
		`a=ice-pwd:${ticket.pwd}`,
		`a=fingerprint:${ticket.fingerprint}`,
		'a=setup:actpass',
		'a=mid:0',
		'a=sctp-port:5000',
		`a=max-message-size:${MAX_MESSAGE}`,
		...ticket.hosts.map(([address, port], i) => `a=candidate:${i + 1} 1 udp ${2130706431 - i} ${address} ${port} typ host`),
		'a=end-of-candidates',
		''
	].join('\r\n');
}

/** The device's answer as the hub puts it together: its own offer with the device's ICE user (from the first
 * connection check) and certificate; the device takes the client role of DTLS */
export function deviceAnswer(hubSdp: string, ufrag: string, fingerprint: string): string {
	// Both come from outside and become lines of the description
	if (!ICE_CHARS.test(ufrag) || !fingerprintOf(fingerprint)) throw new Error('Refused');
	return hubSdp
		.split(/\r?\n/)
		.filter((line) => !/^a=(candidate|end-of-candidates|ice-lite|ice-options|fingerprint)/.test(line))
		.flatMap((line) =>
			line.startsWith('a=ice-ufrag:')
				? [`a=ice-ufrag:${ufrag}`]
				: line.startsWith('a=ice-pwd:')
					? // An ICE lite end never sends checks, so the device's password is never needed
						['a=ice-pwd:unusedunusedunusedunused']
					: line.startsWith('a=setup:')
						? [`a=fingerprint:${fingerprint}`, 'a=setup:active']
						: [line]
		)
		.join('\r\n');
}

// --- Frames in pieces ---

/** The largest message every end takes (the hub's WebRTC library: 64 KiB); frames are cut into pieces below it */
const MAX_MESSAGE = 65536;
const PIECE = 16 * 1024;
const MORE = 1;
const LAST = 0;
const PING = 2;
/** Both ends send a sign of life this often; nothing heard for `SILENT`, the connection counts as gone (an ICE lite
 * end notices no lost device by itself) */
const PING_EVERY = 15_000;
const SILENT = 150_000;
/** Sending waits for the buffer below this */
const HIGH_WATER = 4 << 20;

/** What a data channel offers, in the browser and in the hub's WebRTC library alike */
export interface Channel {
	send(data: Uint8Array<ArrayBuffer>): void;
	readonly open: boolean;
	readonly buffered: number;
	/** Resolves once the buffer drained below its low mark */
	drained(): Promise<void>;
	onMessage(handler: (data: Uint8Array) => void): void;
	onClose(handler: () => void): void;
	close(): void;
}

/** A Link over a data channel of ours: frames of any size in pieces, signs of life both ways */
export function pieceLink(channel: Channel, fingerprints: () => string, stats?: Link['stats']): Link {
	const frameHandlers = new Set<(frame: Uint8Array<ArrayBuffer>) => void>();
	const closeHandlers = new Set<() => void>();
	let parts: Uint8Array[] = [];
	let closed = false;
	let heard = Date.now();
	const finish = () => {
		if (closed) return;
		closed = true;
		clearInterval(timer);
		closeHandlers.forEach((handler) => handler());
	};
	const timer = setInterval(() => {
		if (Date.now() - heard > SILENT) return channel.close(), finish();
		if (channel.open && channel.buffered < HIGH_WATER) channel.send(new Uint8Array([PING]));
	}, PING_EVERY);
	channel.onMessage((data) => {
		heard = Date.now();
		if (!data.length || data[0] === PING) return;
		parts.push(data.subarray(1));
		if (data[0] !== LAST) return;
		const frame = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
		let at = 0;
		for (const part of parts) {
			frame.set(part, at);
			at += part.length;
		}
		parts = [];
		for (const handler of frameHandlers) handler(frame);
	});
	channel.onClose(finish);
	// The pieces of one frame never mix with another's
	let queue: Promise<void> = Promise.resolve();
	const sendFrame = async (frame: Uint8Array<ArrayBuffer>) => {
		let at = 0;
		do {
			if (closed || !channel.open) throw new Error('Link closed');
			const end = Math.min(frame.length, at + PIECE);
			const piece = new Uint8Array(1 + end - at);
			piece[0] = end < frame.length ? MORE : LAST;
			piece.set(frame.subarray(at, end), 1);
			channel.send(piece);
			if (channel.buffered > HIGH_WATER) await channel.drained();
			at = end;
		} while (at < frame.length);
	};
	return {
		send(frame) {
			const sent = queue.then(() => sendFrame(frame));
			queue = sent.catch(() => {});
			return sent;
		},
		onFrame(handler) {
			frameHandlers.add(handler);
			return () => frameHandlers.delete(handler);
		},
		onClose(handler) {
			closeHandlers.add(handler);
			return () => closeHandlers.delete(handler);
		},
		close() {
			channel.close();
			finish();
		},
		fingerprints,
		...(stats && { stats })
	};
}
