// What a player plays: a folder (its pictures, videos and music in name order), a playlist (`.m3u8`/`.m3u`) or a
// single file – alone, or with the other pieces of its folder after it.

import { FilesError, list, readText, stat } from '@in-browser/files/fs.js';
import { mediaExtensions, previewKind } from '@in-browser/files/kinds.js';
import { basename, extname, isHidden, parent } from '@in-browser/files/path.js';
import type { MediaItem } from './player.svelte.js';
import { entryName, entryPath, parsePlaylist, PLAYLIST_EXTENSIONS, type Playlist } from './playlist.js';
import type { MediaKind } from './protocol.js';

export type SourceKind = 'folder' | 'playlist' | 'file';

/** Every extension a player opens: pictures, videos, music and playlists */
export const PLAYABLE_EXTENSIONS: readonly string[] = [...mediaExtensions('image'), ...mediaExtensions('video'), ...mediaExtensions('audio'), ...PLAYLIST_EXTENSIONS];

export function mediaKind(name: string): MediaKind | null {
	const kind = previewKind(name);
	return kind === 'image' || kind === 'video' || kind === 'audio' ? kind : null;
}

export const isPlaylist = (name: string) => PLAYLIST_EXTENSIONS.includes(extname(name));

/** What `path` is as a source; null when it is gone or nothing a player plays */
export async function sourceKind(path: string): Promise<SourceKind | null> {
	const entry = await stat(path);
	if (!entry) return null;
	if (entry.kind === 'directory') return 'folder';
	if (isPlaylist(entry.name)) return 'playlist';
	return mediaKind(entry.name) ? 'file' : null;
}

/** The folder a source's pieces are counted from (remote controls, new playlist entries) */
export const sourceFolder = (path: string, kind: SourceKind) => (kind === 'folder' ? path : parent(path));

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** The pictures, videos and music of a folder in name order (hidden ones and subfolders left out) */
export async function folderItems(folder: string): Promise<MediaItem[]> {
	const entries = await list(folder);
	return entries
		.filter((e) => e.kind === 'file' && !e.name.startsWith('.') && mediaKind(e.name))
		.sort((a, b) => byName.compare(a.name, b.name))
		.map((e) => ({ path: e.path, name: e.name, kind: mediaKind(e.name)!, size: e.size ?? null }));
}

/** A playlist's pieces: those that are files of the suite this player plays; `entry` is their place in the list.
 * `folder`: where its relative places start (the playlist file's folder) */
export interface PlaylistItem extends MediaItem {
	entry: number;
}

export async function readPlaylist(path: string): Promise<Playlist> {
	return parsePlaylist(await readText(path));
}

export async function playlistItems(folder: string, playlist: Playlist): Promise<PlaylistItem[]> {
	const found = playlist.entries.map((entry, i) => {
		const at = entryPath(entry.location, folder);
		const kind = at ? mediaKind(basename(at)) : null;
		return at && kind && !isHidden(at) ? { path: at, name: entryName(entry), kind, entry: i, ...(entry.seconds && entry.seconds > 0 ? { seconds: entry.seconds } : {}) } : null;
	});
	const items = found.filter((i) => i !== null);
	// Sizes for remote controls (they tell their own copy from another version); gone files stay listed –
	// the stage says when one can't be played
	await Promise.all(
		items.map(async (item) => {
			try {
				const entry = await stat(item.path);
				Object.assign(item, { size: entry?.size ?? null });
			} catch {
				// Not reachable now (another device, a connection without access): played when it is
			}
		})
	);
	return items;
}

/** A single file: alone, or with the other pieces of its folder (`siblings`); `start` is its place */
export async function fileItems(path: string, siblings: boolean): Promise<{ items: MediaItem[]; start: number }> {
	if (siblings) {
		try {
			const items = await folderItems(parent(path));
			const start = items.findIndex((i) => i.path === path);
			if (start >= 0) return { items, start };
		} catch (e) {
			if (!(e instanceof FilesError)) throw e;
		}
	}
	const entry = await stat(path);
	const kind = mediaKind(basename(path));
	if (!entry || !kind) throw new FilesError('notFound', path);
	return { items: [{ path, name: entry.name, kind, size: entry.size ?? null }], start: 0 };
}

/** Do changed `paths` concern a source? (to read it again) */
export function concerns(paths: string[], path: string, kind: SourceKind): boolean {
	const folder = sourceFolder(path, kind);
	return paths.some((p) => p === path || (kind === 'playlist' ? false : parent(p) === folder));
}
