import { loadJson, readStored, storeJson, writeStored } from '@in-browser/brand/storage.js';
import { isConnected, parent } from '../path.js';
import { excludedFolderOf, isEncrypted } from './registry.js';

// Documents of a tool that lie in connected folders or in folders this device doesn't sync (opened live from the
// other devices): tools don't search them (over the network, possibly large), so they remember what was opened or
// created there and list it on their start page (this device only).

/** Not searched: in a connected folder or a folder opened live from the other devices */
const elsewhere = (path: string) => isConnected(path) || excludedFolderOf(path) !== null;

const MAX = 50;

const key = (tool: string) => `${tool}:connected`;

function load(tool: string, storage: Storage): string[] {
	try {
		const value: unknown = JSON.parse(storage.getItem(key(tool)) ?? '[]');
		return Array.isArray(value) ? value.filter((p): p is string => typeof p === 'string' && (isConnected(p) || p.startsWith('/'))) : [];
	} catch {
		return [];
	}
}

function store(tool: string, paths: string[], storage: Storage) {
	try {
		storage.setItem(key(tool), JSON.stringify(paths));
	} catch {
		// Storage blocked: the document just isn't listed later
	}
}

/** Remembers a document of `tool` if it lies in a connected folder (newest first) */
export function rememberConnected(tool: string, path: string, storage: Storage = localStorage): void {
	if (!elsewhere(path) || isEncrypted(path)) return;
	store(tool, [path, ...load(tool, storage).filter((p) => p !== path)].slice(0, MAX), storage);
}

/** Remembered documents of `tool` in connected folders, newest first */
export function connectedDocuments(tool: string, storage: Storage = localStorage): string[] {
	return load(tool, storage);
}

/** Forgets a document (gone, or its connection was removed) */
export function forgetConnected(tool: string, path: string, storage: Storage = localStorage): void {
	store(tool, load(tool, storage).filter((p) => p !== path), storage);
}

/**
 * “Recently opened” of a tool whose documents are plain files anywhere (Text Editor, PDF Editor): the paths, newest
 * first (`<tool>:recent`, this device only), and the folder dialogs start in (`<tool>:folder`: where the last
 * document was opened or saved). Documents in connected folders are remembered for the start page's access notice
 * too. Tools with packages list all of theirs instead (`packageDocuments`).
 */
export function recentDocuments(tool: string, max = 30) {
	const RECENT = `${tool}:recent`;
	const FOLDER = `${tool}:folder`;
	const list = (): string[] => {
		const value = loadJson<unknown>(RECENT, []);
		return Array.isArray(value) ? value.filter((p): p is string => typeof p === 'string') : [];
	};
	return {
		list,
		/** A document was opened or saved: first in the list, its folder is where dialogs start next time */
		remember(path: string) {
			// Plain names of an encrypted folder are never kept outside it
			if (isEncrypted(path)) return;
			storeJson(RECENT, [path, ...list().filter((p) => p !== path)].slice(0, max));
			noteOpened(tool, path);
			writeStored(FOLDER, parent(path));
			rememberConnected(tool, path);
		},
		/** Off the list (gone, or removed by the user) */
		forget(path: string) {
			storeJson(RECENT, list().filter((p) => p !== path));
			forgetOpened(tool, path);
			forgetConnected(tool, path);
		},
		lastFolder: (): string => readStored(FOLDER) ?? '/',
		/** A dialog was used in the folder of `path` */
		usedFolderOf: (path: string) => void (isEncrypted(path) || writeStored(FOLDER, parent(path)))
	};
}

// --- When documents were opened, for the start page's “Recently opened” of all tools ---
// `<tool>:opened` maps a path to the time it was last opened (this device only, beside `<tool>:recent`, whose plain
// list older pages still read and write).

const OPENED_MAX = 50;
const openedKey = (tool: string) => `${tool}:opened`;

function openedOf(tool: string): Record<string, number> {
	const value = loadJson<unknown>(openedKey(tool), {});
	if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
	return Object.fromEntries(Object.entries(value).filter((e): e is [string, number] => typeof e[1] === 'number' && (e[0].startsWith('/') || isConnected(e[0]))));
}

/** A document of `tool` was opened now (also by tools that list all their documents, `packageDocuments`) */
export function noteOpened(tool: string, path: string, now = Date.now()) {
	if (isEncrypted(path)) return;
	const kept = Object.entries({ ...openedOf(tool), [path]: now })
		.sort((a, b) => b[1] - a[1])
		.slice(0, OPENED_MAX);
	storeJson(openedKey(tool), Object.fromEntries(kept));
}

function forgetOpened(tool: string, path: string) {
	const opened = openedOf(tool);
	if (!(path in opened)) return;
	delete opened[path];
	storeJson(openedKey(tool), opened);
}

/** A document of some tool, with when it was opened (0: before times were kept) */
export interface OpenedDocument {
	tool: string;
	path: string;
	opened: number;
}

/**
 * The documents of every tool, newest first: those with a time, then those of the plain lists without one (in their
 * order). A path that two tools opened counts once, with the later time.
 */
export function mergeOpened(lists: readonly { tool: string; recent: readonly string[]; opened: Record<string, number> }[]): OpenedDocument[] {
	const byPath = new Map<string, OpenedDocument>();
	const untimed: OpenedDocument[] = [];
	for (const { tool, recent, opened } of lists) {
		for (const [path, time] of Object.entries(opened)) {
			const known = byPath.get(path);
			if (!known || known.opened < time) byPath.set(path, { tool, path, opened: time });
		}
		recent.forEach((path) => untimed.push({ tool, path, opened: 0 }));
	}
	const timed = [...byPath.values()].sort((a, b) => b.opened - a.opened);
	const seen = new Set(timed.map((d) => d.path));
	return [...timed, ...untimed.filter((d) => !seen.has(d.path) && (seen.add(d.path), true))];
}

/** “Recently opened” of all tools on this device (`tools`: those that open documents), newest first */
export function allRecentDocuments(tools: readonly string[]): OpenedDocument[] {
	return mergeOpened(
		tools.map((tool) => {
			const recent = loadJson<unknown>(`${tool}:recent`, []);
			return { tool, recent: Array.isArray(recent) ? recent.filter((p): p is string => typeof p === 'string') : [], opened: openedOf(tool) };
		})
	);
}
