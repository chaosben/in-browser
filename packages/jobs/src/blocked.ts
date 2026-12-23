// What a browser remembers of the servers it read directly: most feed servers keep web pages out, and asking them
// again each time only fails again. Per device and per job (`<kind>/<key>`), never in the synced job file (several
// browsers would write it). Pure: where it is kept is the client's matter.

export interface DirectEntry {
	/** The last try that told something (ms) */
	at: number;
	/** The server keeps web pages out */
	blocked: boolean;
	/** This browser could read it before */
	read: boolean;
}

export type Direct = Record<string, DirectEntry>;

const DAY = 24 * 60 * 60_000;
/** Servers change their mind: tried again after this time */
const KEEP = 30 * DAY;
/** One that could be read before: an outage's error page looks like a refusal, so it is tried again soon */
const KEEP_AFTER_READ = DAY;

/** The stored value, without entries of another shape */
export function parseDirect(raw: unknown): Direct {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
	return Object.fromEntries(
		Object.entries(raw as Record<string, Partial<DirectEntry> | null>).filter(
			(e): e is [string, DirectEntry] => Number.isFinite(e[1]?.at) && typeof e[1]?.blocked === 'boolean' && typeof e[1].read === 'boolean'
		)
	);
}

/** Known to keep web pages out; a time in the future doesn't count (the clock was changed) */
export function isBlocked(direct: Direct, id: string, now: number): boolean {
	const entry = direct[id];
	return !!entry?.blocked && entry.at <= now && now - entry.at < (entry.read ? KEEP_AFTER_READ : KEEP);
}

/** With what a try told; the same object when nothing is worth storing. Entries long past go. */
export function noted(direct: Direct, id: string, what: 'read' | 'blocked', now: number): Direct {
	const before = direct[id];
	if (what === 'read' && before && !before.blocked && before.at <= now && now - before.at < DAY) return direct;
	const kept = Object.entries(direct).filter(([, e]) => e.at <= now && now - e.at < 2 * KEEP);
	// Refused again a day after it was first refused: no outage, the long time counts
	const read = what === 'read' || (!!before && before.read && !before.blocked);
	return { ...Object.fromEntries(kept), [id]: { at: now, blocked: what === 'blocked', read } };
}
