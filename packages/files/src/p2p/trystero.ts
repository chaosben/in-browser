import { getRelaySockets, joinRoom } from 'trystero';
import { connectionFingerprints, connectionStats, type Link } from './link.js';
import type { Network } from './network.js';
import { watchedConnections } from './same-network.js';
import { RELAYS, STUN } from './servers.js';

// Finding the other devices through public Nostr relays (Trystero): only encrypted connection offers pass through
// them (password = room secret); the data then flows directly between the devices (WebRTC, DTLS).

const APP_ID = 'in-browser/files';

export { RELAYS, STUN } from './servers.js';

export interface TrysteroOptions {
	/** WebRTC outside the browser (the hub in Node) */
	rtcPolyfill?: typeof RTCPeerConnection;
	/** Other relays than `RELAYS` (tests; the hub's `IN_BROWSER_RELAYS`) */
	relays?: readonly string[];
}

export const createTrysteroNetwork = ({ rtcPolyfill, relays = RELAYS }: TrysteroOptions = {}): Network => {
	const localFailures = new Set<(address?: string) => void>();
	// A browser's connections are watched (made on the first room: nothing of the browser is touched on import)
	let watched: typeof RTCPeerConnection | undefined;
	const connections = () => rtcPolyfill ?? (typeof RTCPeerConnection === 'undefined' ? undefined : (watched ??= watchedConnections((address) => localFailures.forEach((handler) => handler(address)))));
	return {
		onLocalFailure(handler) {
			localFailures.add(handler);
			return () => localFailures.delete(handler);
		},
		join(roomId, password) {
			const polyfill = connections();
			const room = joinRoom(
				{
					appId: APP_ID,
					password,
					identity: 'none',
					rtcConfig: { iceServers: [{ urls: [...STUN] }] },
					...(polyfill ? { rtcPolyfill: polyfill } : {}),
					relayConfig: { urls: [...relays] }
				},
				roomId
			);
			const action = room.makeAction<Uint8Array>('frame');
			const linkHandlers: ((link: Link, peerId: string) => void)[] = [];
			const unreachableHandlers: ((peerId: string) => void)[] = [];
			const peers = new Map<string, { frames: Set<(frame: Uint8Array<ArrayBuffer>) => void>; closes: Set<() => void>; closed: boolean }>();

			// `end`: the connection itself goes too, so the other side notices and the room can meet the device again
			// (marked closed here only, Trystero kept it and never reported the device anew – nor did the other side)
			const close = (peerId: string, end = false) => {
				const peer = peers.get(peerId);
				if (!peer || peer.closed) return;
				peer.closed = true;
				peers.delete(peerId);
				if (end) {
					try {
						room.getPeers()[peerId]?.connection?.close();
					} catch {
						// gone already
					}
				}
				peer.closes.forEach((handler) => handler());
			};

			room.onPeerJoin(
				({ peerId }) => {
					const peer = { frames: new Set<(frame: Uint8Array<ArrayBuffer>) => void>(), closes: new Set<() => void>(), closed: false };
					peers.set(peerId, peer);
					const link: Link = {
						send: async (frame) => {
							if (peer.closed) throw new Error('Link closed');
							await action.send(frame, { target: peerId });
						},
						onFrame: (handler) => {
							peer.frames.add(handler);
							return () => peer.frames.delete(handler);
						},
						onClose: (handler) => {
							peer.closes.add(handler);
							return () => peer.closes.delete(handler);
						},
						close: () => close(peerId, true),
						idle: () => close(peerId),
						fingerprints: () => {
							const connection = room.getPeers()[peerId]?.connection;
							return connection ? connectionFingerprints(connection) : '';
						},
						stats: async () => {
							const connection = room.getPeers()[peerId]?.connection;
							return connection ? connectionStats(connection) : { type: 'unknown', rtt: null };
						}
					};
					linkHandlers.forEach((handler) => handler(link, peerId));
				},
				{ replay: true }
			);
			room.onPeerLeave(({ peerId }) => close(peerId));
			action.onMessage((data, { peerId }) => {
				const peer = peers.get(peerId);
				if (!peer || peer.closed) return;
				const frame = data instanceof Uint8Array ? new Uint8Array(data) : new Uint8Array(data as ArrayBuffer);
				peer.frames.forEach((handler) => handler(frame));
			});
			room.onError((error) => {
				if (error.code === 'peer-connect-failed') unreachableHandlers.forEach((handler) => handler(error.peerId));
			});

			return {
				onLink: (handler) => void linkHandlers.push(handler),
				onUnreachable: (handler) => void unreachableHandlers.push(handler),
				leave: () => {
					for (const peerId of [...peers.keys()]) close(peerId);
					void room.leave();
				}
			};
		}
	};
};

export const trysteroNetwork = createTrysteroNetwork();

/** Relays and whether they are connected (diagnostics) */
export function relayStates(): { url: string; connected: boolean }[] {
	return Object.entries(getRelaySockets()).map(([url, socket]) => ({ url, connected: socket.readyState === WebSocket.OPEN }));
}
