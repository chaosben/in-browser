// What a player and its remote control (another device: a phone, a tablet) say to each other over the suite's live
// channels (`@in-browser/files/live-offer.js`) – the same pattern as the PDF Editor's presentation: the player alone
// decides where it stands and answers every message with its state, so a control that missed something is right
// again with the next answer. Places are absolute (“go to 4”), never “one further”, so nothing is skipped when a
// message comes twice. Another device may send anything: every message is checked on arrival.

export type MediaKind = 'image' | 'video' | 'audio';
export type Repeat = 'off' | 'all' | 'one';
export const REPEATS: readonly Repeat[] = ['off', 'all', 'one'];
const KINDS: readonly MediaKind[] = ['image', 'video', 'audio'];

/** A piece as a remote control sees it: its path relative to the folder of the live session (null: outside it), so
 * the control shows its own copy (decided by the user, 2026-12-10, as the PDF Editor's remote control does) */
export interface RemoteItem {
	name: string;
	kind: MediaKind;
	path: string | null;
	size: number | null;
}

/** A control to the player */
export type ToPlayer =
	/** Asks for the list and the state (a control that just came or came back) */
	| { t: 'hello' }
	| { t: 'go'; index: number }
	/** The piece after or before as the player counts it (shuffled, repeated) */
	| { t: 'next' }
	| { t: 'previous' }
	| { t: 'play'; on: boolean }
	| { t: 'seek'; time: number }
	| { t: 'shuffle'; on: boolean }
	| { t: 'repeat'; mode: Repeat }
	/** Asks for full screen: the player's browser needs a click there for it */
	| { t: 'fullscreen'; on: boolean }
	/** The control leaves: the player takes its own keys again at once */
	| { t: 'bye' };

/** The player to its controls */
export type FromPlayer =
	/** The pieces, sent when they change and on `hello` (not with every state: a list may be long) */
	| { t: 'items'; list: string; items: RemoteItem[] }
	| {
			t: 'state';
			/** Which list the index counts in */
			list: string;
			index: number;
			/** The piece that comes next (null: none) – a control shows it small */
			next: number | null;
			playing: boolean;
			/** Seconds into the piece when sent – a control counts on from when it heard it (clocks of devices differ) */
			time: number;
			duration: number;
			shuffle: boolean;
			repeat: Repeat;
			fullscreen: boolean;
			/** Asked for full screen and waiting for a click there */
			askedFullscreen: boolean;
			/** Tells a player started anew (reloaded) from the one before */
			run: string;
	  }
	/** The player was closed */
	| { t: 'gone' };

/** One end of a connection between a player and a control */
export interface MediaLink<In, Out> {
	send(message: Out): void;
	onMessage(handler: (message: In) => void): () => void;
	close(): void;
}

/** Limits of what is taken from another device */
export const MAX_ITEMS = 5000;
const MAX_NAME = 512;
const MAX_PATH = 2048;

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const flag = (v: unknown): v is boolean => typeof v === 'boolean';
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

/**
 * A path inside the session's folder: relative, no `..`, no empty or `.` parts, no backslash – else null. A remote
 * control reads only below the folder it was told (another device must not make it read anything else).
 */
export function insidePath(path: unknown): string | null {
	if (!text(path, MAX_PATH) || !path || path.startsWith('/') || path.includes('\\') || path.includes('\0')) return null;
	const parts = path.split('/');
	return parts.every((p) => p !== '' && p !== '.' && p !== '..') ? path : null;
}

/** A message to the player, checked: null when it isn't one */
export function toPlayer(raw: unknown): ToPlayer | null {
	if (!raw || typeof raw !== 'object') return null;
	const m = raw as Record<string, unknown>;
	switch (m.t) {
		case 'hello':
		case 'next':
		case 'previous':
		case 'bye':
			return { t: m.t };
		case 'go':
			return finite(m.index) && m.index >= 0 ? { t: 'go', index: Math.floor(m.index) } : null;
		case 'play':
		case 'shuffle':
		case 'fullscreen':
			return flag(m.on) ? { t: m.t, on: m.on } : null;
		case 'seek':
			return finite(m.time) ? { t: 'seek', time: Math.max(0, m.time) } : null;
		case 'repeat':
			return REPEATS.includes(m.mode as Repeat) ? { t: 'repeat', mode: m.mode as Repeat } : null;
	}
	return null;
}

function remoteItem(raw: unknown): RemoteItem | null {
	if (!raw || typeof raw !== 'object') return null;
	const i = raw as Record<string, unknown>;
	if (!text(i.name, MAX_NAME) || !KINDS.includes(i.kind as MediaKind)) return null;
	return {
		name: i.name,
		kind: i.kind as MediaKind,
		path: insidePath(i.path),
		size: finite(i.size) ? i.size : null
	};
}

/** A message from the player, checked: null when it isn't one */
export function fromPlayer(raw: unknown): FromPlayer | null {
	if (!raw || typeof raw !== 'object') return null;
	const m = raw as Record<string, unknown>;
	if (m.t === 'gone') return { t: 'gone' };
	if (m.t === 'items' && text(m.list, 64) && Array.isArray(m.items) && m.items.length <= MAX_ITEMS) {
		const items = m.items.map(remoteItem);
		return items.every((i) => i !== null) ? { t: 'items', list: m.list, items: items as RemoteItem[] } : null;
	}
	if (
		m.t === 'state' &&
		text(m.list, 64) &&
		finite(m.index) &&
		(m.next === null || finite(m.next)) &&
		flag(m.playing) &&
		finite(m.time) &&
		finite(m.duration) &&
		flag(m.shuffle) &&
		REPEATS.includes(m.repeat as Repeat) &&
		flag(m.fullscreen) &&
		flag(m.askedFullscreen) &&
		text(m.run, 64)
	)
		return {
			t: 'state',
			list: m.list,
			index: Math.max(0, Math.floor(m.index)),
			next: m.next === null ? null : Math.max(0, Math.floor(m.next as number)),
			playing: m.playing,
			time: Math.max(0, m.time),
			duration: Math.max(0, m.duration),
			shuffle: m.shuffle,
			repeat: m.repeat as Repeat,
			fullscreen: m.fullscreen,
			askedFullscreen: m.askedFullscreen,
			run: m.run
		};
	return null;
}
