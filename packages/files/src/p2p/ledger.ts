import type { Base, BaseEntry, FileState, Snapshot } from '../sync/plan.js';

// What a device knows of every path it takes part in – the ledger. Each entry says which changes of which devices
// its version descends from (`version`: device → number of that device's last change in it), so two devices can
// tell a successor from a change made apart, whoever they met in between and whenever:
// - the same version: nothing to do
// - one descends from the other: the older side takes it over – a file or a deletion –, no copy, no look at clocks
// - made apart: a conflict. A change beats a deletion; of two files the one changed later holds (`changed`, the
//   clock of the device that changed it) and the other is kept as a conflict copy
// A deleted path keeps its entry (`gone`) for `GONE_KEEP`, so the deletion reaches devices that were away.
// Knowing less only ever brings a file back, never takes one away.
//
// Files from before the ledger have no version (`{}`): every version descends from them, and two of them are
// compared as before, against the state of the last sync of the two devices (`legacy`, the former base).

/** Device → the number of its last change the version holds */
export type Version = Record<string, number>;

export interface Entry {
	/** The path as it is here – how a change made here is noticed; of a deleted one: as it last was */
	state: FileState;
	/** Deleted here */
	gone?: true;
	version: Version;
	/** When it was changed, by the clock of the device that did (ms) */
	changed: number;
}

/** Path → entry */
export type Ledger = Map<string, Entry>;

/** What travels with a step: the version the path has after it */
export interface Stamp {
	version: Version;
	changed: number;
}

/** Deletions are remembered this long; a device away for longer brings the file back */
export const GONE_KEEP = 180 * 24 * 60 * 60 * 1000;

export const isPlain = (version: Version | undefined) => !version || Object.keys(version).length === 0;

export type Relation = 'same' | 'ahead' | 'behind' | 'apart';

/** `ahead`: `a` holds everything of `b` and more */
export function compare(a: Version, b: Version): Relation {
	let more = false;
	let less = false;
	for (const device of new Set([...Object.keys(a), ...Object.keys(b)])) {
		const x = a[device] ?? 0;
		const y = b[device] ?? 0;
		if (x > y) more = true;
		if (x < y) less = true;
	}
	return more ? (less ? 'apart' : 'ahead') : less ? 'behind' : 'same';
}

export function merge(a: Version, b: Version): Version {
	const out = { ...a };
	for (const [device, n] of Object.entries(b)) out[device] = Math.max(out[device] ?? 0, n);
	return out;
}

/**
 * A change made on `device`. The number is the time where that is more than the last one plus one: a device that
 * lost its ledger but kept its name never counts below what the others hold of it.
 */
export const bump = (version: Version, device: string, now: number): Version => ({ ...version, [device]: Math.max((version[device] ?? 0) + 1, now) });

const sameState = (a: FileState, b: FileState) => a.kind === b.kind && a.size === b.size && a.modified === b.modified;

/**
 * Brings the ledger up to what the tree holds now (`scan`): what differs from its entry was changed here, what is
 * missing was deleted here. Paths outside `keep` (the device's folders) lose their entry without a deletion –
 * leaving a folder out deletes nowhere.
 */
export function reconcile(ledger: Ledger, scan: Snapshot, device: string, now: number, keep: (path: string) => boolean = () => true): Ledger {
	const out: Ledger = new Map();
	for (const [path, state] of scan) {
		if (!keep(path)) continue;
		const entry = ledger.get(path);
		if (entry && !entry.gone && sameState(entry.state, state)) out.set(path, entry);
		else out.set(path, { state, version: bump(entry?.version ?? {}, device, now), changed: state.kind === 'file' && state.modified ? state.modified : now });
	}
	for (const [path, entry] of ledger) {
		if (scan.has(path) || !keep(path)) continue;
		if (!entry.gone) out.set(path, { state: entry.state, gone: true, version: bump(entry.version, device, now), changed: now });
		else if (now - entry.changed < GONE_KEEP) out.set(path, entry);
	}
	return out;
}

/**
 * The first ledger of a device that synced before there was one: what is as one of its former bases left it starts
 * without a version, what was changed or deleted since then is a change made here.
 */
export function seed(scan: Snapshot, bases: readonly Base[], device: string, now: number, keep: (path: string) => boolean = () => true): Ledger {
	const synced: Ledger = new Map();
	for (const base of bases) {
		for (const [path, entry] of base) {
			const state = scan.get(path);
			if (!state) {
				if (!synced.has(path)) synced.set(path, { state: entry.local, version: {}, changed: 0 });
			} else if (sameState(state, entry.local)) synced.set(path, { state, version: {}, changed: state.modified });
		}
	}
	return reconcile(synced, scan, device, now, keep);
}

/** A state no path ever has: beside it everything counts as changed */
const NONE: FileState = { kind: 'file', size: -1, modified: -1 };

/**
 * The two ledgers as the state “after the last sync” the plan works on (`sync/plan.ts`): a side counts as changed
 * exactly when the other one's version doesn't hold it. Where neither side has a version, the former base of the
 * two devices decides as it always did.
 */
export function baseOf(mine: Ledger, theirs: Ledger, legacy: Base): Base {
	const base: Base = new Map();
	for (const path of new Set([...mine.keys(), ...theirs.keys(), ...legacy.keys()])) {
		const m = mine.get(path);
		const t = theirs.get(path);
		if (isPlain(m?.version) && isPlain(t?.version)) {
			const known = legacy.get(path);
			if (known) base.set(path, known);
			continue;
		}
		const relation = compare(m?.version ?? {}, t?.version ?? {});
		const here = m && !m.gone ? m.state : null;
		const there = t && !t.gone ? t.state : null;
		let entry: BaseEntry | null = null;
		if (relation === 'same') entry = here && there ? { local: here, disk: there } : null;
		// What a deleted path last was stands for it: a rename in upper/lower case only is then seen as one
		else if (relation === 'ahead') entry = there ? { local: here ? NONE : (m?.state ?? NONE), disk: there } : null;
		else if (relation === 'behind') entry = here ? { local: here, disk: there ? NONE : (t?.state ?? NONE) } : null;
		if (entry) base.set(path, entry);
	}
	return base;
}

/** Of two files changed apart: whose holds – the one changed later; `null`: the clocks don't say */
export function later(mine: Entry | undefined, theirs: Entry | undefined): 'mine' | 'theirs' | null {
	if (!mine || !theirs || isPlain(mine.version) || isPlain(theirs.version) || mine.changed === theirs.changed) return null;
	return mine.changed > theirs.changed ? 'mine' : 'theirs';
}

/**
 * The version of a path both sides agreed on (a conflict decided, or the same content found): it holds both. Two
 * versions without one get one of `device`, so the devices that still have the other file follow without a
 * conflict of their own.
 */
export function joined(mine: Entry | undefined, theirs: Entry | undefined, holds: 'mine' | 'theirs', differs: boolean, device: string, now: number): Stamp {
	const version = merge(mine?.version ?? {}, theirs?.version ?? {});
	const changed = (holds === 'mine' ? mine : theirs)?.changed ?? now;
	return { version: differs && isPlain(version) ? bump(version, device, now) : version, changed };
}

/**
 * Paths neither side has any more whose entries differ: the deletion is passed on, so it reaches a third device
 * through one that never had the file. `mine`/`theirs`: the side that takes the other's entry (both: made apart).
 */
export function goneApart(mine: Ledger, theirs: Ledger, now: number): { path: string; stamp: Stamp; mine: boolean; theirs: boolean }[] {
	const out: { path: string; stamp: Stamp; mine: boolean; theirs: boolean }[] = [];
	for (const path of new Set([...mine.keys(), ...theirs.keys()])) {
		const m = mine.get(path);
		const t = theirs.get(path);
		if ((m && !m.gone) || (t && !t.gone)) continue;
		const relation = compare(m?.version ?? {}, t?.version ?? {});
		if (relation === 'same') continue;
		const changed = Math.max(m?.changed ?? 0, t?.changed ?? 0);
		if (now - changed >= GONE_KEEP) continue;
		out.push({ path, stamp: { version: merge(m?.version ?? {}, t?.version ?? {}), changed }, mine: relation !== 'ahead', theirs: relation !== 'behind' });
	}
	return out;
}

/** What goes over the wire: path, kind (`F`/`D`: deleted), size, modified, version, changed */
export type WireEntry = [string, 'f' | 'd' | 'F' | 'D', number, number, Version, number];

export const toWire = (ledger: Ledger, reach: (path: string) => boolean = () => true): WireEntry[] =>
	[...ledger]
		.filter(([path]) => reach(path))
		.map(([path, e]) => [path, e.state.kind === 'file' ? (e.gone ? 'F' : 'f') : e.gone ? 'D' : 'd', e.state.size, e.state.modified, e.version, e.changed]);

/** Another device's ledger; whatever isn't an entry is left out (it is that device's word, not ours) */
export function fromWire(wire: unknown): Ledger {
	const out: Ledger = new Map();
	if (!Array.isArray(wire)) return out;
	for (const item of wire) {
		if (!Array.isArray(item)) continue;
		const [path, k, size, modified, version, changed] = item as unknown[];
		if (typeof path !== 'string' || typeof k !== 'string' || !'fdFD'.includes(k) || k.length !== 1) continue;
		if (typeof size !== 'number' || typeof modified !== 'number' || typeof changed !== 'number') continue;
		const stamp = stampOf({ version, changed });
		if (!stamp) continue;
		const gone = k === 'F' || k === 'D';
		out.set(path, { state: { kind: k === 'f' || k === 'F' ? 'file' : 'directory', size, modified }, ...(gone ? { gone: true as const } : {}), ...stamp });
	}
	return out;
}

/** A stamp as another device sent it, `null` when it isn't one */
export function stampOf(value: unknown): Stamp | null {
	if (!value || typeof value !== 'object') return null;
	const { version, changed } = value as { version?: unknown; changed?: unknown };
	if (!version || typeof version !== 'object' || Array.isArray(version) || typeof changed !== 'number') return null;
	const out: Version = {};
	for (const [device, n] of Object.entries(version)) {
		if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return null;
		out[device] = n;
	}
	return { version: out, changed };
}

/** The files and folders of a ledger (without the deleted ones) */
export function snapshotOf(ledger: Ledger): Snapshot {
	const out: Snapshot = new Map();
	for (const [path, entry] of ledger) if (!entry.gone) out.set(path, entry.state);
	return out;
}
