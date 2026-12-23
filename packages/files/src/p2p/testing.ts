import { handleTree } from '../sync/handle-tree.js';
import type { Tree } from '../sync/tree.js';
import { memoryMeetingPoint } from '@in-browser/meet/memory.js';
import type { Entry } from '@in-browser/meet/protocol.js';
import type { Link } from './link.js';
import { meetingNetwork } from './meeting.js';
import type { Network, NetworkRoom } from './network.js';

// Helpers for the browser specs (never imported by the app): a Tree over its own OPFS folder per simulated device
// (the same kind of tree as a folder on disk, with its trash inside),
// and devices connected through a meeting point in memory (`@in-browser/meet/memory.js`).

export async function folderTree(name: string): Promise<Tree & { clear(): Promise<void> }> {
	const opfs = await navigator.storage.getDirectory();
	await opfs.removeEntry(name, { recursive: true }).catch(() => {});
	const root = await opfs.getDirectoryHandle(name, { create: true });
	return { ...handleTree(root), clear: () => opfs.removeEntry(name, { recursive: true }).catch(() => {}) };
}

/** A meeting point in memory that lets in only whom `admit` allows (a hub), with the network of the devices coming
 * from outside – `key`: the access key they show – and that of its own device */
export function lockedHub(admit: (entry: Entry) => boolean) {
	const point = memoryMeetingPoint();
	point.admit = admit;
	const outside = (key?: string) => meetingNetwork({ origin: () => 'ws://hub', connect: point.connect, key, retry: 50 });
	return { point, outside, inside: meetingNetwork({ origin: () => 'ws://hub', connect: (url) => point.connect(url, true), retry: 50 }) };
}

/** A meeting point in memory and a network of devices that meet there; `retry`: shorter waits before calling again */
export function hub(retry?: number): Network {
	const point = memoryMeetingPoint();
	return meetingNetwork({ origin: () => 'ws://test', connect: point.connect, retry });
}

let pairs = 0;

/** Two ends of one connection through a meeting point in memory */
export async function linkedPair(): Promise<[Link, Link]> {
	const network = hub();
	const room = `pair${pairs++}`;
	const met = (side: NetworkRoom) => new Promise<Link>((resolve) => side.onLink((link) => resolve(link)));
	return Promise.all([met(network.join(room, room)), met(network.join(room, room))]);
}

export async function writeText(tree: Tree, path: string, text: string) {
	const writable = await tree.write(path);
	const writer = writable.getWriter();
	await writer.write(new TextEncoder().encode(text));
	await writer.close();
}

export async function readText(tree: Tree, path: string) {
	return (await tree.read(path)).text();
}

/** Waits until `check` is true (polling), fails after `timeout` */
export async function until(check: () => boolean | Promise<boolean>, timeout = 8000, what = 'condition') {
	const end = Date.now() + timeout;
	while (!(await check())) {
		if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
		await new Promise((r) => setTimeout(r, 25));
	}
}
