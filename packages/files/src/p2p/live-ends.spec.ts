import { describe, expect, it } from 'vitest';
import { answerEnd, askEnd, type LiveEnd } from './live-ends.js';
import type { Json } from './rpc.js';

/** Two ends of one connection: what one sends, the other's handlers get (later, like a network) */
function pair(): [LiveEnd, LiveEnd] {
	const handlers = [new Map<string, Set<(m: Json) => void>>(), new Map<string, Set<(m: Json) => void>>()];
	const end = (me: number): LiveEnd => ({
		peer: { id: `device:${me}`, kind: 'device', name: String(me) },
		open: true,
		send: (channel, message) => void setTimeout(() => handlers[1 - me].get(channel)?.forEach((h) => h(message))),
		onMessage(channel, handler) {
			const set = handlers[me].get(channel) ?? new Set();
			set.add(handler);
			handlers[me].set(channel, set);
			return () => set.delete(handler);
		},
		onState: () => () => {}
	});
	return [end(0), end(1)];
}

describe('asking on a live channel', () => {
	it('matches each answer to its question, and passes errors on', async () => {
		const [a, b] = pair();
		answerEnd(b, 'jobs', async (m) => {
			if (m === 'fail') throw new Error('no');
			await new Promise((r) => setTimeout(r, m === 'slow' ? 20 : 0));
			return { got: m };
		});
		const [slow, fast] = await Promise.all([askEnd(a, 'jobs', 'slow'), askEnd(a, 'jobs', 'fast')]);
		expect([slow, fast]).toEqual([{ got: 'slow' }, { got: 'fast' }]);
		await expect(askEnd(a, 'jobs', 'fail')).rejects.toThrow('no');
	});

	it('gives up after the timeout and drops the late answer', async () => {
		const [a, b] = pair();
		let late = 0;
		answerEnd(b, 'jobs', () => new Promise((r) => setTimeout(() => (late++, r('late')), 30)));
		await expect(askEnd(a, 'jobs', 'q', 5)).rejects.toThrow('timeout');
		await new Promise((r) => setTimeout(r, 50));
		expect(late).toBe(1);
	});
});
