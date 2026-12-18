import { ask } from '@in-browser/brand/ui/confirm.svelte.js';
import { toast } from '@in-browser/brand/ui/toast.svelte.js';
import { list, remove, stat, trashOf } from './fs.js';
import { filesMessages } from './i18n/index.svelte.js';
import { basename, isConnected } from './path.js';
import { displayName } from './sources/registry.js';
import { opfsTree } from './sync/opfs-tree.js';
import type { Version } from './sync/versions.js';
import { deletedVersions, listAllVersions, removeVersions, restoreVersion } from './versions-browser.js';
import {
	DEFAULT_RETENTION,
	entryPath,
	itemPath,
	parseEntry,
	readTrashInfo,
	retentionOf,
	trashInTree,
	TRASH_ROOT,
	untrashInTree,
	type Retention,
	type TrashInfo
} from './trash.js';

// The trash in the browser (`trash.ts`): moving what the user deletes into it, listing, restoring and removing
// entries, and the retention. Everything goes through fs.ts, so both syncs carry it like any other change.

export interface TrashItem extends TrashInfo {
	/** Name of the entry folder */
	entry: string;
	/** Bytes (a folder: everything inside) */
	size: number;
	/**
	 * Only on this device: what a sync deleted here because another side did (earlier versions, `versions-browser.ts`)
	 * – a file, or a folder gone as a whole with its files
	 */
	versions?: Version[];
}

const LOCAL = 'local-';

/** Moves files and folders into the trash; returns the entries (for undoing) */
export async function moveToTrash(paths: string[]): Promise<TrashItem[]> {
	const items: TrashItem[] = [];
	for (const path of paths) {
		const entry = await stat(path);
		if (!entry) continue;
		const deleted = Date.now();
		const ref = await trashInTree(opfsTree, path, deleted);
		items.push({ ...ref, kind: entry.kind, deleted, size: entry.size ?? 0 });
	}
	return items;
}

/**
 * What a delete action of the user does in every tool: into the trash, with a message offering to undo it
 * (`onUndo`: refresh the view afterwards). Connected folders have no trash: what lies there is deleted for good after
 * a question. Returns whether anything was deleted. `offered` gets the undo of the message (e.g. a tool's own “Undo”
 * command); it runs once, whichever calls it first.
 */
export async function deleteToTrash(
	paths: string[],
	onUndo?: () => void,
	offered?: (undo: () => Promise<void>) => void
): Promise<boolean> {
	// Connected places without a trash of their own (an encrypted folder has one: the trash of My files)
	const connected: string[] = [];
	for (const path of paths) if (isConnected(path) && !(await trashOf(path))) connected.push(path);
	if (connected.length) {
		const t = filesMessages().trash;
		const ok = await ask({
			title: t.forGoodTitle,
			message: connected.length === 1 ? t.forGood(displayName(connected[0])) : t.forGoodMany(connected.length),
			confirm: t.forGoodConfirm,
			danger: true
		});
		if (!ok) return false;
		for (const path of connected) await remove(path);
		paths = paths.filter((path) => !connected.includes(path));
		if (!paths.length) return true;
	}
	// In a folder this device doesn't sync: into the trash of the device that has it
	const undo: (() => Promise<void>)[] = [];
	const local: string[] = [];
	const names: string[] = [];
	for (const path of paths) {
		const other = await trashOf(path);
		if (!other) {
			local.push(path);
			continue;
		}
		const ref = await other.trash(path);
		undo.push(() => other.untrash(ref));
		names.push(ref.path);
	}
	const items = await moveToTrash(local);
	for (const item of items) {
		undo.push(() => restoreFromTrash(item).then(() => {}));
		names.push(item.path);
	}
	if (!names.length) return connected.length > 0;
	const t = filesMessages().trash;
	let done = false;
	const run = async () => {
		if (done) return;
		done = true;
		for (const step of undo) await step();
		onUndo?.();
	};
	toast(names.length === 1 ? t.moved(basename(names[0])) : t.movedMany(names.length), 'info', 8000, { label: t.undo, run });
	offered?.(run);
	return true;
}

async function sizeOf(path: string): Promise<number> {
	const entry = await stat(path);
	if (!entry) return 0;
	if (entry.kind === 'file') return entry.size ?? 0;
	let total = 0;
	for (const child of await list(path)) total += child.kind === 'file' ? (child.size ?? 0) : await sizeOf(child.path);
	return total;
}

/** Everything in the trash, newest first (entries still arriving from another device are left out) */
export async function listTrash(): Promise<TrashItem[]> {
	const items: TrashItem[] = [];
	for (const { name, kind } of (await stat(TRASH_ROOT)) ? await list(TRASH_ROOT) : []) {
		if (kind !== 'directory' || parseEntry(name) === null) continue;
			const info = await readTrashInfo(opfsTree, name);
		if (!info || !(await stat(itemPath(name, info.path)))) continue;
		items.push({ ...info, entry: name, size: await sizeOf(itemPath(name, info.path)) });
	}
	for (const group of await deletedVersions().catch((e) => (console.warn('[Versions] listing failed', e), []))) {
		items.push({
			path: group.path,
			kind: group.kind,
			deleted: Math.max(...group.versions.map((v) => v.time)),
			entry: LOCAL + group.versions[0].entry,
			size: group.versions.reduce((sum, v) => sum + v.size, 0),
			versions: group.versions
		});
	}
	return items.sort((a, b) => b.deleted - a.deleted || a.path.localeCompare(b.path));
}

/** Puts an item back where it was (under a free name if that is taken now); returns its path */
export async function restoreFromTrash(item: TrashItem): Promise<string> {
	if (!item.versions) return untrashInTree(opfsTree, item);
	const label = filesMessages().versions.restoredLabel;
	for (const version of item.versions) await restoreVersion(version, label);
	await removeVersions(item.versions);
	return item.path;
}

/** Removes an entry for good */
export async function deleteFromTrash(item: TrashItem): Promise<void> {
	if (item.versions) await removeVersions(item.versions);
	else await remove(entryPath(item.entry));
}

/** Removes everything in the trash for good – also every earlier version of this device (what syncs deleted or replaced) */
export async function emptyTrash(): Promise<void> {
	await remove(TRASH_ROOT);
	await removeVersions(await listAllVersions());
}

export async function trashRetention(): Promise<Retention> {
	return retentionOf(opfsTree).catch(() => DEFAULT_RETENTION);
}


