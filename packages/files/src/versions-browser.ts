import { cacheDir, storageEstimate } from './cache.js';
import { exists, list, moveOut, stat, write } from './opfs.js';
import { basename, extname, join, parent, stem, uniqueName } from './path.js';
import { handleTree } from './sync/handle-tree.js';
import {
	beginVersion,
	cleanVersions,
	deletedGroups,
	dropOldest,
	keepNewest,
	listVersions,
	VERSION_DATA,
	versionDataPath,
	type Version,
	type VersionReason,
	type VersionStore
} from './sync/versions.js';
import type { Retention } from './trash.js';

// The earlier versions in the browser (`sync/versions.ts`): `cache/files/versions/`, filled by the syncs through
// `opfsTree.keep`, shown in Files (“Earlier version …” of a file; deleted ones in the trash) and cleaned up with the
// trash. Of one file only the newest stays.

const versionsDir = () => cacheDir('files', 'versions');
const store = async (): Promise<VersionStore> => handleTree(await versionsDir());

/** A version came since the last thinning (in this tab, which runs the sync that kept it) */
let added = false;

/** `Tree.keep` of My files: the file goes into the versions (moved, so it costs no extra space) */
export async function keepInBrowser(path: string, reason: VersionReason): Promise<void> {
	const entry = await stat(path);
	if (!entry || entry.kind !== 'file') throw new Error(`Not a file: ${path}`);
	const versions = await store();
	const id = await beginVersion(versions, { path, reason, size: entry.size ?? 0, modified: entry.modified ?? 0 });
	await moveOut(path, await cacheDir('files', 'versions', id), VERSION_DATA);
	added = true;
}

export const listAllVersions = async () => listVersions(await store());

/** Earlier versions of one file, newest first */
export async function versionsOf(path: string): Promise<Version[]> {
	return (await listAllVersions()).filter((v) => v.path === path);
}

/** Deleted versions as entries of the trash (only on this device) */
export async function deletedVersions() {
	return deletedGroups(await listAllVersions(), exists);
}

/** The versions that are no entries of the trash: of files a sync replaced (or deleted, and that are there again) */
export async function replacedVersions(): Promise<Version[]> {
	const all = await listAllVersions();
	const inTrash = new Set((await deletedGroups(all, exists)).flatMap((group) => group.versions.map((v) => v.entry)));
	return all.filter((v) => !inTrash.has(v.entry));
}

/**
 * Puts a version back into My files as a copy: at its old place when that is free (a deleted file), else next to it
 * as `Name (label).ext`, numbered if taken. Returns the path.
 */
export async function restoreVersion(version: Version, label: string): Promise<string> {
	const folder = parent(version.path);
	let path = version.path;
	if (await exists(path)) {
		const name = basename(path);
		const taken = (await list(folder)).map((e) => e.name);
		path = join(folder, uniqueName(`${stem(name)} (${label})${extname(name)}`, taken));
	}
	await write(path, await (await store()).read(versionDataPath(version.entry)));
	return path;
}

/** Removes versions for good */
export async function removeVersions(versions: Version[]): Promise<void> {
	const s = await store();
	for (const v of versions) await s.remove(`/${v.entry}`);
}

/** Expired versions go with the trash's retention */
export async function cleanBrowserVersions(retention: Retention): Promise<void> {
	await cleanVersions(await store(), retention);
	await makeRoom();
}

/**
 * Before a sync: what the last one kept leaves only the newest version of each file, and when storage runs low
 * (less than a tenth free), the oldest versions go first – before the sync finds no room
 */
export async function makeRoom(): Promise<void> {
	try {
		if (added) {
			added = false;
			await keepNewest(await store());
		}
		const estimate = await storageEstimate();
		if (!estimate?.quota) return;
		const free = estimate.quota - (estimate.usage ?? 0);
		if (free < estimate.quota / 10) await dropOldest(await store(), estimate.quota / 10 - free);
	} catch (e) {
		console.warn('[Versions] making room failed', e);
	}
}
