import { toHex } from './bytes.js';
import type { Link } from './link.js';

// A connection between two devices that can't reach each other directly, passed on by the hub over the connections
// both have to it (`meet.ts`). Encrypted end to end: the ends exchange one-time X25519 keys and encrypt every frame
// with AES-GCM, a key per direction. `fingerprints()` is the hash of that exchange: the sign-in (`auth.ts`) signs it,
// so a hub that put keys of its own in between would fail the sign-in – as with the DTLS fingerprints of a direct
// connection. The hub sees how much flows and when, nothing else.

/** What passes through the hub per pass: the initiator's key, the other's, encrypted frames, receipts, the end */
export type PassType = 'open' | 'accept' | 'data' | 'ack' | 'close';
export const PASS_TYPES: readonly PassType[] = ['open', 'accept', 'data', 'ack', 'close'];

/** Sends towards the other end through the hub */
export type PassWire = (type: PassType, body?: Uint8Array, count?: number) => Promise<void>;

/** Bytes a sender may have on the way before the other end confirmed them; the hub holds at most a few times this
 * per pass (`PASS_HELD`) */
export const PASS_WINDOW = 2 << 20;
export const PASS_HELD = 4 * PASS_WINDOW;
/** The other end's key must come in this time */
const ACCEPT_WAIT = 15_000;

const subtle = () => crypto.subtle;

/** Whether this browser (or Node) has X25519 in WebCrypto */
let supported: Promise<boolean> | null = null;
export function passSupported(): Promise<boolean> {
	supported ??= subtle()
		.generateKey({ name: 'X25519' }, false, ['deriveBits'])
		.then(
			() => true,
			() => false
		);
	return supported;
}

/** One end of a pass. The initiator calls `start`, the other end is made with the initiator's key (`accept`). */
export class PassEnd {
	private keys!: CryptoKeyPair;
	private sendKey!: CryptoKey;
	private receiveKey!: CryptoKey;
	private hash = '';
	private sent = 0n;
	private received = 0n;
	private inFlight = 0;
	private unacked = 0;
	private waiting: (() => void)[] = [];
	private decrypting: Promise<void> = Promise.resolve();
	private frameHandlers = new Set<(frame: Uint8Array<ArrayBuffer>) => void>();
	private closeHandlers = new Set<() => void>();
	private closed = false;
	private accepted?: (theirs: Uint8Array) => void;
	/** Frames that come before the keys are derived wait for them */
	private derived!: () => void;
	private ready = new Promise<void>((resolve) => (this.derived = resolve));
	/** … and for somebody who takes them: the other end may send before this one has handed its link on */
	private heard!: () => void;
	private listening = new Promise<void>((resolve) => (this.heard = resolve));

	constructor(private wire: PassWire) {}

	/** Opens the pass: sends this end's key, waits for the other's */
	async start(): Promise<Link> {
		this.keys = (await subtle().generateKey({ name: 'X25519' }, false, ['deriveBits'])) as CryptoKeyPair;
		const mine = new Uint8Array(await subtle().exportKey('raw', this.keys.publicKey));
		const theirs = new Promise<Uint8Array>((resolve, reject) => {
			const timer = setTimeout(() => reject(new Error('timeout')), ACCEPT_WAIT);
			this.accepted = (key) => (clearTimeout(timer), resolve(key));
			this.closeHandlers.add(() => (clearTimeout(timer), reject(new Error('closed'))));
		});
		// Sending the own key may fail first: this one then fails with nobody waiting for it
		theirs.catch(() => {});
		await this.wire('open', mine);
		await this.derive(mine, await theirs, true);
		return this.link();
	}

	/** The other end of a pass opened with `theirs` */
	async accept(theirs: Uint8Array): Promise<Link> {
		this.keys = (await subtle().generateKey({ name: 'X25519' }, false, ['deriveBits'])) as CryptoKeyPair;
		const mine = new Uint8Array(await subtle().exportKey('raw', this.keys.publicKey));
		await this.derive(theirs, mine, false);
		await this.wire('accept', mine);
		return this.link();
	}

	/** What came through the hub for this pass */
	receive(type: PassType, body: Uint8Array, count?: number) {
		if (this.closed) return;
		if (type === 'accept') this.accepted?.(body);
		else if (type === 'close') this.finish();
		else if (type === 'ack') {
			this.inFlight = Math.max(0, this.inFlight - (count ?? 0));
			this.waiting.splice(0).forEach((wake) => wake());
		} else if (type === 'data') {
			const counter = this.received++;
			const data = body.slice();
			this.decrypting = this.decrypting.then(async () => {
				await this.ready;
				await this.listening;
				if (this.closed) return;
				let frame: Uint8Array<ArrayBuffer>;
				try {
					frame = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: iv(counter) }, this.receiveKey, data));
				} catch {
					// Changed, out of order or replayed on the way: the connection can't be trusted any more
					return this.close();
				}
				this.frameHandlers.forEach((handler) => handler(frame));
				this.unacked += data.length;
				if (this.unacked >= PASS_WINDOW / 4) {
					void this.wire('ack', undefined, this.unacked).catch(() => {});
					this.unacked = 0;
				}
			});
		}
	}

	close() {
		if (this.closed) return;
		void this.wire('close').catch(() => {});
		this.finish();
	}

	private finish() {
		if (this.closed) return;
		this.closed = true;
		this.derived();
		this.heard();
		this.waiting.splice(0).forEach((wake) => wake());
		this.closeHandlers.forEach((handler) => handler());
	}

	/** Keys per direction from the exchange; `initiator`'s key goes first everywhere */
	private async derive(first: Uint8Array, second: Uint8Array, initiator: boolean) {
		const theirs = initiator ? second : first;
		const shared = await subtle().deriveBits({ name: 'X25519', public: await subtle().importKey('raw', copy(theirs), { name: 'X25519' }, false, []) }, this.keys.privateKey, 256);
		const transcript = new Uint8Array(first.length + second.length);
		transcript.set(first);
		transcript.set(second, first.length);
		const salt = new Uint8Array(await subtle().digest('SHA-256', transcript));
		this.hash = toHex(salt);
		const material = await subtle().importKey('raw', shared, 'HKDF', false, ['deriveKey']);
		const key = (direction: string) =>
			subtle().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: new TextEncoder().encode(`in-browser pass ${direction}`) }, material, { name: 'AES-GCM', length: 256 }, false, [
				'encrypt',
				'decrypt'
			]);
		const [forward, back] = await Promise.all([key('initiator'), key('acceptor')]);
		this.sendKey = initiator ? forward : back;
		this.receiveKey = initiator ? back : forward;
		this.derived();
	}

	private link(): Link {
		let queue: Promise<void> = Promise.resolve();
		const sendFrame = async (frame: Uint8Array<ArrayBuffer>) => {
			while (!this.closed && this.inFlight > 0 && this.inFlight + frame.length > PASS_WINDOW) await new Promise<void>((wake) => this.waiting.push(wake));
			if (this.closed) throw new Error('Link closed');
			const sealed = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv(this.sent++) }, this.sendKey, frame));
			this.inFlight += sealed.length;
			await this.wire('data', sealed);
		};
		return {
			send: (frame) => {
				const sent = queue.then(() => sendFrame(frame));
				queue = sent.catch(() => {});
				return sent;
			},
			onFrame: (handler) => {
				this.frameHandlers.add(handler);
				this.heard();
				return () => this.frameHandlers.delete(handler);
			},
			onClose: (handler) => {
				if (this.closed) queueMicrotask(handler);
				this.closeHandlers.add(handler);
				return () => this.closeHandlers.delete(handler);
			},
			close: () => this.close(),
			fingerprints: () => `pass sha-256 ${this.hash}`,
			stats: async () => ({ type: 'hub', rtt: null })
		};
	}
}

/** The nonce of a frame: its number in its direction (frames arrive in order, so it is never sent along) */
function iv(counter: bigint): Uint8Array<ArrayBuffer> {
	const bytes = new Uint8Array(12);
	new DataView(bytes.buffer).setBigUint64(4, counter);
	return bytes;
}

const copy = (bytes: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(bytes);
