import { CLOSED, HEADER, PING, PONG, entryUrl, packet, packetPeer, parseRoomMessage, roomOf, tokenOf, type DeviceSocket } from '@in-browser/meet/protocol.js';
import type { Link } from './link.js';
import { meetOrigin } from './place.js';
import type { Network, NetworkRoom, NetworkState } from './network.js';
import { PASS_TYPES, PassEnd, type PassType } from './pass.js';

// How devices find and reach each other: a meeting point (`packages/meet` – the site's Worker, or a hub) passes
// packets on between the devices in a room. Every connection to another device is encrypted end to end
// (`PassEnd`): the meeting point sees how much flows and when, nothing else, and one that put keys of its own in
// between would fail the sign-in. A room is entered once per lane – a WebSocket of its own each, so a large
// transfer on one never holds up what goes over another.

export interface MeetingOptions {
	/** The meeting point, its origin with `wss:` – asked at every connect, so a change takes effect with the next one */
	origin: () => string;
	/** An access key shown at every way in (a friend's hub) */
	key?: string;
	/** In place of `new WebSocket(url)` (tests) */
	connect?: (url: string) => DeviceSocket;
	/** Shorter waits before trying again (tests) */
	retry?: number;
}

/** The lane a room is entered in unless another is named: sign-in and everything small */
export const MAIN_LANE = 'main';

/** A sign of life this often; a connection without an answer for `PONG_WAIT` is taken for dead */
const BEAT = 50_000;
const PONG_WAIT = 10_000;
/** The meeting point is tried again after this, doubling up to the second */
const RETRY = [1000, 60_000];
/** A device still in the room whose connection ended is called again after this, doubling up to the second */
const REDIAL = [5000, 60_000];
/** No more than this waits in the socket: what is sent beyond it waits for room (backpressure) */
const SEND_HIGH = 1 << 20;

const typeByte = (type: PassType) => PASS_TYPES.indexOf(type);
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function meetingNetwork(options: MeetingOptions): Network {
	const connect = options.connect ?? ((url: string) => new WebSocket(url) as unknown as DeviceSocket);
	const stateHandlers = new Set<(state: NetworkState) => void>();
	const tell = (state: NetworkState) => stateHandlers.forEach((handler) => handler(state));

	return {
		onState(handler) {
			stateHandlers.add(handler);
			return () => stateHandlers.delete(handler);
		},
		join(roomId, password, lane = MAIN_LANE): NetworkRoom {
			const linkHandlers: ((link: Link, peerId: string) => void)[] = [];
			const unreachableHandlers: ((peerId: string) => void)[] = [];
			/** The devices in the lane and the connection to each; `link` once its keys are exchanged */
			const peers = new Map<number, { end?: PassEnd; link?: Link; idle?: boolean; tries: number; redial?: ReturnType<typeof setTimeout> }>();
			let socket: DeviceSocket | undefined;
			let mine = 0;
			let left = false;
			const first = { retry: options.retry ?? RETRY[0], redial: options.retry ?? REDIAL[0] };
			let retry = first.retry;
			let again: ReturnType<typeof setTimeout> | undefined;
			let beat: ReturnType<typeof setInterval> | undefined;
			let pong: ReturnType<typeof setTimeout> | undefined;
			let pausedUntil = 0;

			const wireTo = (current: DeviceSocket, peer: number) => async (type: PassType, body?: Uint8Array, count?: number) => {
				if (socket !== current) throw new Error('Link closed');
				let bytes: Uint8Array;
				if (type === 'ack') {
					bytes = new Uint8Array(5);
					new DataView(bytes.buffer).setUint32(1, count ?? 0);
				} else {
					bytes = new Uint8Array(1 + (body?.length ?? 0));
					if (body) bytes.set(body, 1);
				}
				bytes[0] = typeByte(type);
				while (socket === current && current.bufferedAmount > SEND_HIGH) await wait(10);
				if (socket !== current) throw new Error('Link closed');
				current.send(packet(peer, bytes));
			};

			/** The connection to `id` stands: handed to whoever listens, called again when it ends while both stay */
			const announce = (id: number, end: PassEnd, link: Link) => {
				const peer = peers.get(id);
				if (!peer || peer.end !== end) return end.close();
				const ours: Link = {
					...link,
					idle: () => {
						peer.idle = true;
						end.close();
					},
					stats: async () => ({ type: 'meet', rtt: null })
				};
				peer.link = ours;
				peer.tries = 0;
				link.onClose(() => {
					if (peer.end !== end) return;
					peer.end = peer.link = undefined;
					redial(id);
				});
				linkHandlers.forEach((handler) => handler(ours, String(id)));
			};

			/** Only one side calls again, or both would at once: the one with the larger number */
			const redial = (id: number) => {
				const peer = peers.get(id);
				if (!peer || peer.idle || left || mine < id) return;
				clearTimeout(peer.redial);
				peer.redial = setTimeout(() => peers.get(id) === peer && !peer.end && dial(id), Math.min(first.redial * 2 ** peer.tries++, REDIAL[1]));
			};

			const dial = (id: number) => {
				const peer = peers.get(id);
				const current = socket;
				if (!peer || !current || peer.idle) return;
				const end = new PassEnd(wireTo(current, id));
				peer.end = end;
				end.start().then(
					(link) => announce(id, end, link),
					() => {
						if (peer.end !== end) return;
						peer.end = undefined;
						if (peers.get(id) !== peer) return;
						unreachableHandlers.forEach((handler) => handler(String(id)));
						redial(id);
					}
				);
			};

			const received = (current: DeviceSocket, data: ArrayBuffer) => {
				const from = packetPeer(data);
				const type = PASS_TYPES[new Uint8Array(data)[HEADER]];
				const peer = from === null ? undefined : peers.get(from);
				if (from === null || !type || !peer) return;
				const body = new Uint8Array(data, HEADER + 1);
				if (type === 'open') {
					if (peer.idle) return;
					// The other side starts anew: what we had with it is over
					const old = peer.end;
					peer.end = peer.link = undefined;
					old?.receive('close', body);
					clearTimeout(peer.redial);
					const end = new PassEnd(wireTo(current, from));
					peer.end = end;
					end.accept(body.slice()).then(
						(link) => announce(from, end, link),
						() => peer.end === end && (peer.end = undefined)
					);
				} else if (type === 'ack') peer.end?.receive('ack', body, body.length >= 4 ? new DataView(data, HEADER + 1).getUint32(0) : 0);
				else peer.end?.receive(type, body);
			};

			const gone = (id: number) => {
				const peer = peers.get(id);
				if (!peer) return;
				peers.delete(id);
				clearTimeout(peer.redial);
				const end = peer.end;
				peer.end = undefined;
				end?.receive('close', new Uint8Array());
			};

			const open = async () => {
				again = undefined;
				if (left) return;
				let current: DeviceSocket;
				try {
					const token = await tokenOf(`${roomId}\n${password}`);
					if (left) return;
					current = connect(entryUrl(options.origin(), { room: await roomOf(token), lane, token, ...(options.key ? { key: options.key } : {}) }));
				} catch {
					return closed(undefined, 1006);
				}
				socket = current;
				current.binaryType = 'arraybuffer';
				current.onmessage = ({ data }) => {
					if (socket !== current) return;
					if (typeof data !== 'string') return received(current, data as ArrayBuffer);
					if (data === PONG) return void (clearTimeout(pong), (pong = undefined));
					const message = parseRoomMessage(data);
					if (message?.t === 'hello') {
						mine = message.id;
						retry = first.retry;
						pausedUntil = 0;
						tell({ state: 'connected' });
						// Who comes in calls those who are there
						for (const id of message.peers) {
							peers.set(id, { tries: 0 });
							dial(id);
						}
					} else if (message?.t === 'join') peers.set(message.id, { tries: 0 });
					else if (message?.t === 'leave') gone(message.id);
					else if (message?.t === 'paused') pausedUntil = message.until;
				};
				current.onclose = ({ code }) => closed(current, code);
				current.onerror = () => {};
				beat = setInterval(() => {
					if (pong) return;
					try {
						current.send(PING);
					} catch {
						return current.close();
					}
					pong = setTimeout(() => current.close(), PONG_WAIT);
				}, BEAT);
			};

			/** The connection to the meeting point is gone: so are the devices met over it; tried again unless left */
			const closed = (current: DeviceSocket | undefined, code: number) => {
				if (socket !== current) return;
				socket = undefined;
				clearInterval(beat);
				clearTimeout(pong);
				pong = undefined;
				for (const id of [...peers.keys()]) gone(id);
				if (left) return;
				let delay = retry + Math.random() * 500;
				retry = Math.min(retry * 2, RETRY[1]);
				if (code === CLOSED.paused) {
					const until = pausedUntil || Date.now() + RETRY[1];
					tell({ state: 'paused', until });
					delay = Math.max(until - Date.now(), 0) + Math.random() * 60_000;
				} else {
					if (code === CLOSED.full) delay = RETRY[1];
					tell({ state: 'unreachable' });
				}
				again = setTimeout(() => void open(), delay);
			};

			void open();

			return {
				onLink(handler) {
					linkHandlers.push(handler);
					for (const [id, peer] of peers) if (peer.link) handler(peer.link, String(id));
				},
				onUnreachable: (handler) => void unreachableHandlers.push(handler),
				retry() {
					if (left || !again) return;
					clearTimeout(again);
					retry = first.retry;
					void open();
				},
				leave() {
					if (left) return;
					left = true;
					clearTimeout(again);
					const current = socket;
					for (const peer of peers.values()) peer.end?.close();
					closed(current, 1000);
					try {
						current?.close();
					} catch {
						// gone already
					}
				}
			};
		}
	};
}

/** The name of a room at a meeting point (what a hub is told to keep open) */
export const meetingRoom = async (roomId: string, password: string) => roomOf(await tokenOf(`${roomId}\n${password}`));

let site: Network | undefined;
const hubs = new Map<string, Network>();

/** The network of a hub that is a meeting point (`place.ts`), with the access key its owner gave a friend */
export function hubNetwork(host: string, key?: string): Network {
	const id = `${host}\n${key ?? ''}`;
	let network = hubs.get(id);
	if (!network) hubs.set(id, (network = meetingNetwork({ origin: () => meetOrigin(host), key })));
	return network;
}


/** The network of a page: the meeting point is the site itself (its Worker, `src/worker/`; the dev server stands
 * in for it) */
export function siteNetwork(): Network {
	return (site ??= meetingNetwork({ origin: () => location.origin.replace(/^http/, 'ws') }));
}
