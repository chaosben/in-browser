import { describe, expect, it } from 'vitest';
import type { Device } from '@in-browser/files/p2p/device.js';
import { askEnd, type LiveEnd, type LivePeer } from '@in-browser/files/p2p/live-ends.js';
import type { Json } from '@in-browser/files/p2p/rpc.js';
import type { Tree } from '@in-browser/files/sync/tree.js';
import { startJobs } from './jobs.js';

/** Two ends of one connection; the p2p-node holds the second, whose peer is `peer` */
function pair(peer: LivePeer): [LiveEnd, LiveEnd] {
	const handlers = [new Map<string, Set<(m: Json) => void>>(), new Map<string, Set<(m: Json) => void>>()];
	const end = (me: number, who: LivePeer): LiveEnd => ({
		peer: who,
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
	return [end(0, { id: 'device:node', kind: 'device', name: 'node' }), end(1, peer)];
}

const emptyTree = { names: async () => [], stat: async () => null } as unknown as Tree;

describe('the p2p-node answering jobs', () => {
	it('answers the user’s devices, never a guest', async () => {
		const [fromDevice, toDevice] = pair({ id: 'device:laptop', kind: 'device', name: 'Laptop' });
		const [fromGuest, toGuest] = pair({ id: 'guest:s1', kind: 'guest', name: '', share: 's1' });
		const device = { identity: { id: 'node' }, group: null, busy: false, liveEnds: () => [toDevice, toGuest], onLiveEnd: () => () => {}, localChange: async () => {} } as unknown as Device;
		const jobs = startJobs(device, emptyTree, { get: () => Promise.reject(new Error('no network in tests')) }, () => {});
		try {
			expect(await askEnd(fromDevice, 'jobs', { kind: 'feed', request: { url: 'http://insecure.example/' } })).toEqual({ error: { code: 'refused', detail: 'request' } });
			await expect(askEnd(fromGuest, 'jobs', { kind: 'feed', request: { url: 'https://a.example/' } }, 100)).rejects.toThrow('timeout');
		} finally {
			jobs.stop();
		}
	});
});
