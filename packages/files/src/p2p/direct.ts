import { idbGet, idbSet } from '../sync/idb.js';
import { connectionFingerprints, connectionStats, sdpFingerprints, type Link } from './link.js';
import { hubOffer, pairFingerprints, pieceLink, type Direct } from './meet.js';
import { STUN } from './trystero.js';

// A browser's side of the meeting point (`meet.ts`): a certificate kept in IndexedDB (the hub knows its fingerprint),
// reaching the hub with a ticket, and connections to other devices whose offer and answer pass through the hub.

const CERTIFICATE = 'p2p-certificate';
/** A certificate is made anew a while before it runs out (its fingerprint changes: the device then finds the hub
 * through the relays once and leaves the new one) */
const RENEW_BEFORE = 7 * 24 * 60 * 60 * 1000;
const LIFETIME = 365 * 24 * 60 * 60 * 1000;
/** Collecting the own addresses waits at most this long (STUN servers that don't answer) */
const GATHER_WAIT = 4000;

let kept: Promise<RTCCertificate> | null = null;

function certificate(): Promise<RTCCertificate> {
	kept ??= (async () => {
		const stored = await idbGet<RTCCertificate>(CERTIFICATE).catch(() => undefined);
		if (stored && stored.expires > Date.now() + RENEW_BEFORE) return stored;
		const made = await RTCPeerConnection.generateCertificate({ name: 'ECDSA', namedCurve: 'P-256', expires: LIFETIME } as EcKeyGenParams);
		await idbSet(CERTIFICATE, made);
		return made;
	})();
	kept.catch(() => (kept = null));
	return kept;
}

const sha256 = (sdp: string | undefined) => sdpFingerprints(sdp).find((f) => f.startsWith('sha-256 ')) ?? '';

export const browserDirect: Direct = {
	async fingerprint() {
		const connection = new RTCPeerConnection({ certificates: [await certificate()] });
		try {
			connection.createDataChannel('x');
			return sha256((await connection.createOffer()).sdp);
		} finally {
			connection.close();
		}
	},

	async dial(ticket, timeout) {
		const connection = new RTCPeerConnection({ certificates: [await certificate()] });
		const channel = connection.createDataChannel('direct', { negotiated: true, id: 0 });
		try {
			await connection.setRemoteDescription({ type: 'offer', sdp: hubOffer(ticket) });
			await connection.setLocalDescription(await connection.createAnswer());
			await opened(channel, connection, timeout);
		} catch (e) {
			connection.close();
			throw e;
		}
		const mine = sha256(connection.localDescription?.sdp);
		return channelLink(channel, connection, () => pairFingerprints(ticket.fingerprint, mine));
	},

	async call(answer, timeout) {
		const connection = new RTCPeerConnection({ iceServers: [{ urls: [...STUN] }] });
		const channel = connection.createDataChannel('direct', { negotiated: true, id: 0 });
		try {
			await connection.setLocalDescription();
			await gathered(connection);
			await connection.setRemoteDescription({ type: 'answer', sdp: await answer(connection.localDescription!.sdp) });
			await opened(channel, connection, timeout);
		} catch (e) {
			connection.close();
			throw e;
		}
		return channelLink(channel, connection, () => connectionFingerprints(connection));
	},

	async accept(offer, timeout) {
		const connection = new RTCPeerConnection({ iceServers: [{ urls: [...STUN] }] });
		const channel = connection.createDataChannel('direct', { negotiated: true, id: 0 });
		try {
			await connection.setRemoteDescription({ type: 'offer', sdp: offer });
			await connection.setLocalDescription();
			await gathered(connection);
		} catch (e) {
			connection.close();
			throw e;
		}
		const link = opened(channel, connection, timeout).then(
			() => channelLink(channel, connection, () => connectionFingerprints(connection)),
			(e: unknown) => {
				connection.close();
				throw e;
			}
		);
		return { answer: connection.localDescription!.sdp, link };
	}
};

/** Waits until the own addresses are collected (all of them go into the offer or answer: no trickling) */
function gathered(connection: RTCPeerConnection): Promise<void> {
	if (connection.iceGatheringState === 'complete') return Promise.resolve();
	return new Promise((resolve) => {
		const timer = setTimeout(done, GATHER_WAIT);
		function done() {
			clearTimeout(timer);
			connection.removeEventListener('icegatheringstatechange', check);
			resolve();
		}
		function check() {
			if (connection.iceGatheringState === 'complete') done();
		}
		connection.addEventListener('icegatheringstatechange', check);
	});
}

function opened(channel: RTCDataChannel, connection: RTCPeerConnection, timeout: number): Promise<void> {
	if (channel.readyState === 'open') return Promise.resolve();
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => fail(new Error('timeout')), timeout);
		const failed = () => connection.connectionState === 'failed' && fail(new Error('failed'));
		function fail(error: Error) {
			clearTimeout(timer);
			reject(error);
		}
		channel.addEventListener('open', () => (clearTimeout(timer), resolve()), { once: true });
		connection.addEventListener('connectionstatechange', failed);
	});
}

function channelLink(channel: RTCDataChannel, connection: RTCPeerConnection, fingerprints: () => string): Link {
	channel.binaryType = 'arraybuffer';
	channel.bufferedAmountLowThreshold = 1 << 20;
	const close = () => {
		channel.close();
		connection.close();
	};
	return pieceLink(
		{
			send: (data) => channel.send(data),
			get open() {
				return channel.readyState === 'open';
			},
			get buffered() {
				return channel.bufferedAmount;
			},
			drained: () =>
				new Promise((resolve) => {
					if (channel.bufferedAmount <= channel.bufferedAmountLowThreshold || channel.readyState !== 'open') return resolve();
					channel.addEventListener('bufferedamountlow', () => resolve(), { once: true });
					channel.addEventListener('close', () => resolve(), { once: true });
				}),
			onMessage: (handler) => channel.addEventListener('message', (e) => handler(new Uint8Array(e.data as ArrayBuffer))),
			onClose(handler) {
				channel.addEventListener('close', () => (connection.close(), handler()));
				connection.addEventListener('connectionstatechange', () => {
					if (connection.connectionState === 'failed' || connection.connectionState === 'closed') close(), handler();
				});
			},
			close
		},
		fingerprints,
		() => connectionStats(connection)
	);
}
