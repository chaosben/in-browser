// Playlists as M3U files (`.m3u8` in UTF-8, `.m3u` read the same way; decided by the user, 2026-12-10: an open
// format other players read too). One entry is a location line – a path relative to the playlist's folder, or
// absolute in the suite's file system – with the lines before it (`#EXTINF:<seconds>,<title>` and tags of other
// programs). Nothing read is lost: lines this suite doesn't understand (other tags, addresses, paths of another
// computer) are written back as they were; such entries are kept but not played.

import { basename, normalize, segments } from '@in-browser/files/path.js';

export interface PlaylistEntry {
	/** The location line as written in the file */
	location: string;
	/** Seconds from `#EXTINF` (a picture's display time; -1 or missing: unknown) */
	seconds: number | null;
	/** Title from `#EXTINF` */
	title: string | null;
	/** The other lines before the location (tags of other programs), as they were */
	extra: string[];
	/** The `#EXTINF` line as read and its place among `extra` – written back as it was while seconds and title stay */
	info?: { line: string; at: number };
}

export interface Playlist {
	/** Lines before the first entry (`#EXTM3U` and the like), as they were */
	head: string[];
	entries: PlaylistEntry[];
	/** Lines after the last entry */
	tail: string[];
	/** Line ending of the file, a byte order mark at its start, a line ending after its last line (all kept) */
	eol: '\n' | '\r\n';
	bom?: boolean;
	open?: boolean;
}

export const PLAYLIST_EXTENSIONS: readonly string[] = ['.m3u8', '.m3u'];

/** An empty playlist (written with the header other players expect) */
export const emptyPlaylist = (): Playlist => ({ head: ['#EXTM3U'], entries: [], tail: [], eol: '\n' });

const INFO = /^#EXTINF:\s*(-?\d+(?:\.\d+)?)[^,]*(?:,(.*))?$/i;

function parseInfo(line: string): { seconds: number; title: string | null } | null {
	const info = INFO.exec(line);
	return info ? { seconds: Number(info[1]), title: info[2]?.trim() || null } : null;
}

const sameInfo = (info: { seconds: number; title: string | null } | null, entry: PlaylistEntry) => !!info && info.seconds === entry.seconds && info.title === entry.title;

export function parsePlaylist(text: string): Playlist {
	const eol = text.includes('\r\n') ? '\r\n' : '\n';
	const bom = text.startsWith('\uFEFF');
	const lines = (bom ? text.slice(1) : text).split(/\r?\n/);
	// The line break after the last line is not a line of its own
	const open = lines.at(-1) !== '';
	if (!open) lines.pop();
	const playlist: Playlist = { head: [], entries: [], tail: [], eol, ...(bom ? { bom } : {}), ...(open && text ? { open } : {}) };
	let pending: string[] = [];
	for (const line of lines) {
		if (line.trim() === '' || line.startsWith('#')) {
			pending.push(line);
			continue;
		}
		// What stands before the first entry's own lines belongs to the file (the header)
		if (!playlist.entries.length) {
			const own = pending.findIndex((l) => !/^#EXTM3U|^#PLAYLIST|^\s*$/i.test(l));
			playlist.head = pending.splice(0, own < 0 ? pending.length : own);
		}
		const entry: PlaylistEntry = { location: line, seconds: null, title: null, extra: [] };
		for (const before of pending) {
			const parsed = entry.info ? null : parseInfo(before);
			if (parsed) {
				entry.seconds = parsed.seconds;
				entry.title = parsed.title;
				entry.info = { line: before, at: entry.extra.length };
			} else entry.extra.push(before);
		}
		playlist.entries.push(entry);
		pending = [];
	}
	if (playlist.entries.length) playlist.tail = pending;
	else playlist.head = pending;
	return playlist;
}

export function writePlaylist(playlist: Playlist): string {
	const lines = [...playlist.head];
	for (const entry of playlist.entries) {
		const before = [...entry.extra];
		const kept = entry.info && sameInfo(parseInfo(entry.info.line), entry);
		if (kept) before.splice(Math.min(entry.info!.at, before.length), 0, entry.info!.line);
		else if (entry.seconds !== null || entry.title !== null) before.splice(Math.min(entry.info?.at ?? 0, before.length), 0, `#EXTINF:${entry.seconds ?? -1},${entry.title ?? ''}`);
		lines.push(...before, entry.location);
	}
	lines.push(...playlist.tail);
	return (playlist.bom ? '\uFEFF' : '') + lines.join(playlist.eol) + (playlist.open ? '' : playlist.eol);
}

/**
 * Where an entry lies in the suite's file system, `folder` being the playlist's folder; null for what isn't a file
 * of it (an address, a drive letter, a path of another computer's file system).
 */
export function entryPath(location: string, folder: string): string | null {
	const loc = location.trim().replace(/\\/g, '/');
	if (!loc || /^[a-z][a-z0-9+.-]*:/i.test(loc) || loc.startsWith('//')) return null;
	return loc.startsWith('/') ? normalize(loc) : normalize(`${folder}/${loc}`);
}

/** The location line for a file: relative to the playlist's folder (`../` where needed), so the list moves with its files */
export function locationOf(path: string, folder: string): string {
	const from = segments(folder);
	const to = segments(path);
	let same = 0;
	while (same < from.length && same < to.length - 1 && from[same] === to[same]) same++;
	return [...from.slice(same).map(() => '..'), ...to.slice(same)].join('/');
}

/** A new entry for a file */
export const entryOf = (path: string, folder: string): PlaylistEntry => ({ location: locationOf(path, folder), seconds: null, title: null, extra: [] });

/** The name an entry is shown with: its title, else its file name */
export function entryName(entry: PlaylistEntry): string {
	return entry.title || basename(entry.location.replace(/\\/g, '/')) || entry.location;
}
