import { describe, expect, it } from 'vitest';
import type { Link } from './link.js';
import { PASS_HELD, PassEnd, type PassType } from './pass.js';

// Two ends of a pass with a hub in between that passes everything on – or changes it

type Meddle = (type: PassType, body: Uint8Array) => Uint8Array;

async function pass(meddle: Meddle = (_, body) => body) {
	let held = 0;
	let most = 0;
	let b: PassEnd | null = null;
	let linkB: Promise<Link> | null = null;
	const a: PassEnd = new PassEnd(async (type, body = new Uint8Array(), count) => {
		const passed = meddle(type, body);
		if (type === 'open') {
			b = new PassEnd(async (back, data = new Uint8Array(), n) => void queueMicrotask(() => a.receive(back, meddle(back, data), n)));
			linkB = b.accept(passed);
			return;
		}
		// What the hub holds for the other end until it is handed over
		held += passed.length;
		most = Math.max(most, held);
		queueMicrotask(() => {
			held -= passed.length;
			b!.receive(type, passed, count);
		});
	});
	const linkA = await a.start();
	return { a: linkA, b: await linkB!, most: () => most };
}

const frame = (size: number, seed: number) => new Uint8Array(size).map((_, i) => (i * seed) % 251);

describe('a pass through the hub', () => {
	it('delivers frames in order both ways, binds the sign-in to the key exchange and keeps the hub’s share small', async () => {
		const { a, b, most } = await pass();
		expect(a.fingerprints()).toBe(b.fingerprints());
		expect(a.fingerprints()).toMatch(/^pass sha-256 [0-9a-f]{64}$/);
		const got: Uint8Array[] = [];
		b.onFrame((f) => got.push(f));
		const back: Uint8Array[] = [];
		a.onFrame((f) => back.push(f));
		// 40 × 256 KiB: far more than the window, so the sender waits for receipts
		await Promise.all(Array.from({ length: 40 }, (_, i) => a.send(frame(256 * 1024, i + 1))));
		await b.send(frame(10, 7));
		await new Promise((r) => setTimeout(r, 50));
		expect(got.map((f, i) => f.length === 256 * 1024 && f.every((v, j) => v === (j * (i + 1)) % 251))).toEqual(Array(40).fill(true));
		expect(back).toHaveLength(1);
		expect(most()).toBeLessThanOrEqual(PASS_HELD);
	});

	it('ends when a frame is changed on the way; keys put in between give each end another fingerprint', async () => {
		let count = 0;
		const { a, b } = await pass((type, body) => {
			if (type !== 'data' || ++count !== 2) return body;
			const changed = body.slice();
			changed[0] ^= 1;
			return changed;
		});
		let closed = 0;
		a.onClose(() => closed++);
		b.onClose(() => closed++);
		b.onFrame(() => {});
		await a.send(frame(100, 3));
		await a.send(frame(100, 5)).catch(() => {});
		await new Promise((r) => setTimeout(r, 50));
		expect(closed).toBe(2);

		// A hub that answers the open with a key of its own (and opens towards the other end with another)
		const mine = await crypto.subtle.generateKey({ name: 'X25519' }, false, ['deriveBits']);
		const own = new Uint8Array(await crypto.subtle.exportKey('raw', (mine as CryptoKeyPair).publicKey));
		const swapped = await pass((type, body) => (type === 'open' ? own : body));
		expect(swapped.a.fingerprints()).not.toBe(swapped.b.fingerprints());
	});
});
