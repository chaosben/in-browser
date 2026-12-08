import type { Device } from '@in-browser/files/p2p/device.js';
import { answerEnd, type LiveEnd } from '@in-browser/files/p2p/live-ends.js';
import type { Json } from '@in-browser/files/p2p/rpc.js';
import type { Tree } from '@in-browser/files/sync/tree.js';
import { JOBS_ROOT } from '@in-browser/jobs/job.js';
import { JobRunner, type JobStore } from '@in-browser/jobs/runner.js';
import type { Net } from '@in-browser/jobs/kinds/kind.js';

// The p2p-node does the jobs of the user's devices (`@in-browser/jobs`): the job files in its synced folder, and
// questions on the live channel `jobs` from the user's own devices – never from a guest (a p2p-node has no shares,
// and only ends of the kind `device` are answered). It runs in the sync process and its sandbox, one job after the
// other, waits while the sync works, and an error of a job never ends the sync.

/** The live channel (the same name as `JOBS_CHANNEL` of the browser's client) */
const CHANNEL = 'jobs';
const MINUTE = 60_000;

export function treeStore(tree: Tree, changed: (paths: string[]) => void): JobStore {
	return {
		names: (folder) => tree.names(folder),
		async read(path) {
			if (!(await tree.stat(path))) return null;
			return (await tree.read(path)).text();
		},
		async write(path, text) {
			const writer = (await tree.write(path)).getWriter();
			await writer.write(new TextEncoder().encode(text));
			await writer.close();
			changed([path]);
		},
		async remove(path) {
			await tree.remove(path);
			changed([path]);
		}
	};
}

/** Starts doing jobs; returns `changed(paths)` for the folder's watcher and `stop` */
export function startJobs(device: Device, tree: Tree, net: Net, log: (...args: unknown[]) => void) {
	const id = device.identity.id;
	const runner = new JobRunner({
		store: treeStore(tree, (paths) => void device.localChange(paths)),
		net,
		device: { id, name: device.group?.members.get(id)?.name ?? 'p2p-node' },
		paused: () => device.busy,
		log,
		trace: process.env.IN_BROWSER_DEBUG ? (event, data) => log('[jobs]', event, JSON.stringify(data)) : undefined
	});
	const tick = () => void runner.tick().catch((e: unknown) => log('[jobs]', e instanceof Error ? e.message : e));
	let soon: ReturnType<typeof setTimeout> | undefined;
	const answered = new WeakSet<LiveEnd>();
	const answer = (end: LiveEnd) => {
		if (end.peer.kind !== 'device' || answered.has(end)) return;
		answered.add(end);
		answerEnd(end, CHANNEL, async (message) => {
			const { kind, request } = (message ?? {}) as { kind?: unknown; request?: unknown };
			if (typeof kind !== 'string') throw new Error('kind');
			return (await runner.answer(kind, request)) as unknown as Json;
		});
	};
	device.liveEnds().forEach(answer);
	const offEnds = device.onLiveEnd(answer);
	tick();
	const timer = setInterval(tick, MINUTE);
	return {
		/** Files changed in the folder: new or changed jobs are looked at soon */
		changed(paths: string[]) {
			if (!paths.some((p) => p === JOBS_ROOT || p.startsWith(JOBS_ROOT + '/'))) return;
			clearTimeout(soon);
			soon = setTimeout(tick, 2000);
		},
		stop() {
			clearInterval(timer);
			clearTimeout(soon);
			offEnds();
		}
	};
}
