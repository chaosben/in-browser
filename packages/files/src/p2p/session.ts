import { runSync, type SyncOptions, type SyncResult } from '../sync/apply.js';
import { GONE, treeSide, type Other, type Outcome, type PackageCopies } from '../sync/tree-ops.js';
import type { LogFn } from '../sync/log.js';
import type { Base, FileState, HeldFolder, Op, Snapshot } from '../sync/plan.js';
import { DIR, stateOf } from '../sync/scan.js';
import { hiddenData } from '../sync/versions.js';
import type { Tree } from '../sync/tree.js';
import { FilesError } from '../entry.js';
import { normalize } from '../path.js';
import type { Handler, Json, Rpc } from './rpc.js';
import { inScope, intersect } from './scope.js';
import { baseOf, bump, compare, fromWire as ledgerFromWire, goneApart, isPlain, joined, later, snapshotOf, stampOf, toWire as ledgerToWire, type Entry, type Ledger, type Stamp } from './ledger.js';

export type { Tree } from '../sync/tree.js';
export { conflictPath, hashFile } from '../sync/tree-ops.js';

// Sync of two devices: the one with the smaller ID drives (plans and applies, `sync/apply.ts`), the other one only
// answers requests (`serve`) – in the role of the “disk” side of the plan. Only paths both devices take part in are
// synced (their folder choices). Deletions held for confirmation can be confirmed on either device: the answering
// one passes its permission on in `begin`, the driver reports what it held back in `end`.
//
// Devices of a group compare their ledgers (`ledger.ts`, `Keeper`): what changed is told by the versions, not by
// what the two last saw of each other. Each side notes the version of what a step left there – the driver its own,
// the answering side from the stamp that came with the step or from a `note`. A guest share has no ledger: it is a
// sync of two against the state of their last run (`base`).

/** A device's ledger, as its sessions use it */
export interface Keeper {
	/** This device (changes made here count under its name) */
	device: string;
	/** The ledger brought up to the tree as it is now (`reconcile`) */
	open(scan: Snapshot): Promise<Ledger>;
	save(ledger: Ledger): Promise<void>;
	now(): number;
}

/** A version for the answering side to take over where its path is still as `expect` (`null`: not there) */
interface Note {
	path: string;
	expect: FileState | null;
	/** A deleted path as it last was */
	was?: FileState;
	stamp: Stamp;
}

const stamped = (entry: Entry): Stamp => ({ version: entry.version, changed: entry.changed });
const sameState = (a: FileState | null, b: FileState | null) => (!a || !b ? a === b : a.kind === b.kind && a.size === b.size && a.modified === b.modified);

/** Only one session at a time per device (it may drive one or answer one) */
export class Gate {
	busy = false;
	/** Who the running session is with and since when (for the log: why another device was turned away) */
	holder = '';
	since = 0;
	enter(holder = ''): boolean {
		if (this.busy) return false;
		this.busy = true;
		this.holder = holder;
		this.since = Date.now();
		return true;
	}
	leave() {
		this.busy = false;
	}
	/** How long the running session has lasted, in ms */
	get held(): number {
		return this.busy ? Date.now() - this.since : 0;
	}
}

export interface ServeOptions {
	tree: Tree;
	gate: Gate;
	/** Called for every path a session writes or deletes here (not to be taken for a local change) */
	onWrite?: (path: string) => void;
	/** Excluded folders of this device right now (sent with every snapshot, so the driver never uses an old choice) */
	scope?: () => string[];
	/** The user confirmed held deletions on this device (passed on to the driver) */
	allowDeletes?: () => boolean;
	/** A session driven by the other device ended (what it held back for confirmation) */
	onEnd?: (summary: SessionSummary) => void;
	/** This device waits for its folder choice: sessions transfer nothing yet */
	setup?: () => boolean;
	/** New folders the user let through on this device (passed on to the driver) */
	allowFolders?: () => string[];
	/** Free bytes for files arriving here, where limited (a browser's quota) */
	free?: () => Promise<number | null>;
	/** Bytes a single arriving file may have at most right now (a disk that must not run full); none: not limited */
	room?: () => Promise<number | null>;
	/** Bytes from which a new folder arriving here waits for confirmation (`null`: never) */
	limit?: () => Promise<number | null>;
	/**
	 * Whether the driver may reach a path at all (the folders this device takes part in): the rest is neither listed
	 * nor read nor written, whatever the driver asks for
	 */
	reach?: (path: string) => boolean;
	/** Paths the driver may neither delete nor rename (what a guest share stands on) */
	keep?: (path: string) => boolean;
	/** Files the driver deletes go here instead of being removed (a guest's deletions: this device's trash) */
	trash?: (path: string) => Promise<void>;
	/** This device's ledger (sessions with the devices of its group) */
	ledger?: Keeper;
	/** The driving device's name, for the log */
	who?: () => string;
	log?: LogFn;
}

export interface SessionSummary {
	/** The session was over without errors (also counts as confirmed deletions being done) */
	complete: boolean;
	pendingDeletes: number;
	usedAllowDeletes: boolean;
	/** New folders held back that would have arrived on the answering device */
	heldFolders?: HeldFolder[];
}

type WireState = [string, 'f' | 'd', number, number];

const toWire = (snapshot: Snapshot): WireState[] =>
	[...snapshot].map(([path, s]) => [path, s.kind === 'file' ? 'f' : 'd', s.size, s.modified]);
const fromWire = (wire: WireState[]): Snapshot =>
	new Map(wire.map(([path, k, size, modified]) => [path, { kind: k === 'f' ? 'file' : 'directory', size, modified }]));

const stateToJson = (s: FileState | null): Json => (s ? { kind: s.kind, size: s.size, modified: s.modified } : null);

/**
 * Answers the requests of the driving device. Returns a function to call when the connection ends: it frees this
 * device for other sessions if the driver vanished in the middle of one.
 */
export function serve(rpc: Pick<Rpc, 'handle'>, { tree, gate, onWrite, scope, allowDeletes, onEnd, setup, allowFolders, free, limit, room, reach, keep, trash, ledger: keeper, who, log }: ServeOptions): () => void {
	const reachable = (path: unknown) => typeof path === 'string' && (!reach || reach(normalize(path)));
	const within = (path: unknown): string => {
		if (!reachable(path)) throw new Error(`Not here: ${String(path)}`);
		return path as string;
	};
	// One session is one run: package copies (`PackageCopies`) are made once in it
	let copies: PackageCopies = new Map();
	const side = treeSide(tree, { onWrite, log, packages: () => copies });
	// Deleting files goes through the trash where one is given
	// A guest's deletions go into the trash, not into the earlier versions
	const trashing = trash ? treeSide({ ...tree, remove: trash, keep: undefined }, { onWrite, log }) : side;
	let holding = false;
	/** The connection has ended: a request still waiting then (for the sign-in) must not take the device any more */
	let ended = false;
	// The ledger of the running session: what its steps leave here is noted with the version that came along
	let ledger: Ledger | null = null;
	let unsaved = 0;
	const keepLedger = async (force = false) => {
		if (!keeper || !ledger || !unsaved || (!force && unsaved < 50)) return;
		unsaved = 0;
		await keeper.save(ledger);
	};
	const noted = (path: string, entry: Entry) => {
		if (!ledger) return;
		ledger.set(path, entry);
		unsaved++;
	};
	// Steps still at work (a file moving into place): the session is over only after them. Freed earlier, what arrived
	// was here without its version, and the next session took it for a change made here – a conflict nobody made
	const steps = new Set<Promise<unknown>>();
	const step = (handler: Handler): Handler => (...args) => {
		if (ended) throw new Error('Connection closed');
		const running = Promise.resolve(handler(...args));
		const settled = running.catch(() => {}).finally(() => steps.delete(settled));
		steps.add(settled);
		return running;
	};
	let releasing: Promise<void> | null = null;
	const release = () =>
		(releasing ??= (async () => {
			while (steps.size) await Promise.all(steps);
			await keepLedger(true).catch((e: unknown) => log?.('serve.ledgerFailed', { error: e instanceof Error ? e.message : String(e) }));
			ledger = null;
			if (holding) {
				log?.('serve.end', { ms: gate.held });
				gate.leave();
			}
			holding = false;
		})().finally(() => (releasing = null)));
	rpc.handle('begin', async () => {
		// The driver begins anew: its session before is over
		if (holding) await release();
		if (ended) throw new Error('Connection closed');
		// Refused: the log says which session is in the way and for how long already
		const busy = gate.busy ? { busyWith: gate.holder || '?', busyFor: gate.held } : {};
		holding = gate.enter(who?.() ?? '');
		copies = new Map();
		const allow = holding && !!allowDeletes?.();
		const settingUp = !!setup?.();
		log?.('serve.begin', { accepted: holding, allowDeletes: allow, setup: settingUp, ...busy });
		const value = { accepted: holding, allowDeletes: allow, setup: settingUp, allowFolders: allowFolders?.() ?? [], free: (await free?.()) ?? null, limit: (await limit?.()) ?? null };
		return { value };
	});
	rpc.handle('end', async (params) => {
		await release();
		if (params) onEnd?.(params as unknown as SessionSummary);
	});
	rpc.handle('snapshot', async () => {
		const entries = toWire(await tree.scan()).filter(([path]) => reachable(path));
		return { value: { scope: scope?.(), entries } as unknown as Json };
	});
	rpc.handle('ledger', async () => {
		if (!keeper || !holding) throw new Error('No session');
		ledger = await keeper.open(await tree.scan());
		return { value: { scope: scope?.(), entries: ledgerToWire(ledger, reachable) } as unknown as Json };
	});
	// Versions both sides agreed on without a step here (the same content, a conflict decided for this side's file,
	// a deletion passed on): taken over only where the path is still as the driver saw it
	rpc.handle('note', step(async (params) => {
		if (!ledger || !Array.isArray(params)) return;
		for (const { path, expect, was, stamp: raw } of params as unknown as Note[]) {
			const stamp = stampOf(raw);
			if (!stamp || !reachable(path)) continue;
			const entry = ledger.get(path);
			const here = entry ? (entry.gone ? null : entry.state) : await tree.stat(path);
			if (!sameState(here, expect ?? null)) continue;
			const state = here ?? entry?.state ?? was;
			if (state) noted(path, { state, ...(here ? {} : { gone: true as const }), ...stamp });
		}
		await keepLedger();
	}));
	rpc.handle('hash', async (params) => ({ value: await side.hash((params as string[]).filter(reachable)) }));
	rpc.handle('get', async (params) => {
		// Gone since the plan (or no longer taking part): the asking side skips the step (`isGone`)
		if (!reachable(params) || !(await tree.stat(params as string))) throw new Error(GONE);
		const file = await tree.read(params as string);
		return { value: stateToJson(stateOf(file)), download: file.stream() };
	});
	rpc.handle('put', step(async (params, upload) => {
		const { path, keep, expect, stamp } = params as { path: string; keep?: string; expect: FileState | null; stamp?: unknown };
		if (!upload) throw new Error(`No content: ${path}`);
		if (!reachable(path)) {
			await upload.cancel().catch(() => {});
			within(path);
		}
		const left = (await room?.()) ?? null;
		const reply = await side.put(path, left === null ? upload : upload.pipeThrough(atMost(left, path)), { keep, expect });
		const value: Json = 'stale' in reply ? { stale: true } : { state: stateToJson(reply.state), copy: reply.copy };
		const version = stampOf(stamp);
		if (version && !('stale' in reply)) noted(path, { state: reply.state, ...version });
		await keepLedger();
		return { value };
	}));
	rpc.handle('mkdir', step(async (params) => {
		const { path, stamp } = typeof params === 'string' ? { path: params, stamp: null } : (params as { path: string; stamp?: unknown });
		await side.mkdir(within(path));
		const version = stampOf(stamp);
		if (version) noted(path, { state: DIR, ...version });
	}));
	rpc.handle('remove', step(async (params) => {
		const { path, kind, expect, stamp } = params as { path: string; kind: FileState['kind']; expect: FileState | null; stamp?: unknown };
		within(path);
		if (keep?.(path)) throw new Error(`Kept: ${path}`);
		const outcome = await (kind === 'file' ? trashing : side).remove(path, kind, expect);
		const version = stampOf(stamp);
		const was = ledger?.get(path)?.state ?? expect;
		if (version && outcome === 'done' && was) noted(path, { state: was, gone: true, ...version });
		return { value: outcome };
	}));
	rpc.handle('rename', step(async (params) => {
		const { from, to, expect } = params as { from: string; to: string; expect: FileState | null };
		within(from);
		within(to);
		if (keep?.(from)) throw new Error(`Kept: ${from}`);
		return { value: await side.rename(from, to, expect) };
	}));
	return () => {
		ended = true;
		void release();
	};
}

/** Passes at most `max` bytes on, then fails as a full storage does */
function atMost(max: number, path: string): TransformStream<Uint8Array, Uint8Array> {
	let size = 0;
	return new TransformStream({
		transform(chunk, controller) {
			size += chunk.length;
			if (size > max) throw new FilesError('full', path);
			controller.enqueue(chunk);
		}
	});
}

/** The answering device as the other side of a sync */
function rpcSide(rpc: Rpc): Other {
	return {
		hash: async (paths) => (await rpc.call('hash', paths)) as Record<string, string | null>,
		get: async (path, target) => (await rpc.call('get', path, { download: target })) as unknown as FileState,
		async put(path, upload, { keep, expect, stamp }) {
			const reply = (await rpc.call('put', { path, ...(keep ? { keep } : {}), expect: stateToJson(expect), ...(stamp ? { stamp: stamp as unknown as Json } : {}) }, { upload })) as unknown as
				| { state: FileState; copy: string | null }
				| { stale: true };
			return reply;
		},
		mkdir: async (path, stamp) => void (await rpc.call('mkdir', stamp ? { path, stamp: stamp as unknown as Json } : path)),
		remove: async (path, kind, expect, stamp) =>
			(await rpc.call('remove', { path, kind, expect: stateToJson(expect), ...(stamp ? { stamp: stamp as unknown as Json } : {}) })) as Outcome,
		rename: async (from, to, expect) => (await rpc.call('rename', { from, to, expect: stateToJson(expect) })) as Outcome
	};
}

export interface DriveOptions {
	tree: Tree;
	gate: Gate;
	/** Excluded folders of both devices (theirs as last known; the snapshot brings the current one) */
	scope: { mine: string[]; theirs: string[] };
	/** The other device's current excluded folders, from its snapshot */
	onTheirScope?: (scope: string[]) => void;
	/**
	 * State after the last sync with this device. With a ledger only for files from before it, which have no
	 * version: they are compared as they always were
	 */
	base: Base;
	saveBase: (base: Base) => Promise<void>;
	/** This device's ledger: the session compares versions (devices of a group) */
	ledger?: Keeper;
	/** Label of a conflict copy, e.g. `conflict Laptop` (the device whose version lost) */
	conflictLabel: (side: 'mine' | 'theirs') => string;
	/** Deletions that would wait for confirmation go through (after the user confirmed) */
	allowDeletes?: boolean;
	/** Large new folders wait for confirmation: the limit (suite setting), free bytes here, folders let through here */
	holdLarge?: { limit: number | null; free: number | null; allowed: string[] };
	/**
	 * This side only follows the other one (a guest's copy of a share for viewing): whatever differs here is taken
	 * from there, what is gone there goes here, nothing is ever sent or deleted there
	 */
	mirror?: boolean;
	/** Asked with both snapshots before anything moves; `false` leaves the session without syncing (`waiting`) */
	confirm?: (local: Snapshot, remote: Snapshot) => boolean | Promise<boolean>;
	onWrite?: (path: string) => void;
	onProgress?: (done: number, total: number) => void;
	/** The other device's name, for the log */
	who?: string;
	log?: LogFn;
}

export interface DriveResult extends Omit<SyncResult, 'held'> {
	/** The other device was busy with another session: try again later */
	busy?: true;
	/** Held deletions were let through because one of the two devices confirmed them */
	usedAllowDeletes?: boolean;
	/** The other device waits for its folder choice: nothing was synced */
	setup?: true;
	/** New folders held back that would have arrived on the other device */
	theirHeldFolders?: HeldFolder[];
	/** `confirm` said no: nothing was synced */
	waiting?: true;
}

/** Runs one sync with the other device (this one drives) */
export async function drive(rpc: Rpc, options: DriveOptions): Promise<DriveResult> {
	const { gate } = options;
	const empty: DriveResult = { applied: 0, failed: 0, skipped: 0, conflicts: [], pendingDeletes: 0, heldFolders: [] };
	if (!gate.enter(options.who ?? '')) {
		options.log?.('session.waits', { busyWith: gate.holder || '?', busyFor: gate.held });
		return { ...empty, busy: true };
	}
	try {
		const begun = (await rpc.call('begin')) as unknown as Begun;
		if (!begun.accepted) return { ...empty, busy: true };
		if (begun.setup) {
			await rpc.call('end').catch(() => {});
			return { ...empty, setup: true };
		}
		let result: DriveResult = empty;
		const allowDeletes = !!options.allowDeletes || begun.allowDeletes;
		const hold = options.holdLarge && {
			limit: { in: options.holdLarge.limit, out: begun.limit ?? null },
			free: { in: options.holdLarge.free, out: begun.free ?? null },
			allowed: [...options.holdLarge.allowed, ...(begun.allowFolders ?? [])]
		};
		try {
			const ran = await (options.ledger ? runLedger(rpc, { ...options, allowDeletes }, options.ledger, hold) : run(rpc, { ...options, allowDeletes }, hold));
			if (!ran) return (result = { ...empty, waiting: true });
			const { held: _, heldFolders, ...rest } = ran;
			// Folders held on their way to the other device are its to confirm
			const flip = (f: HeldFolder): HeldFolder => ({ ...f, direction: 'in' });
			result = {
				...rest,
				heldFolders: heldFolders.filter((f) => f.direction === 'in'),
				theirHeldFolders: heldFolders.filter((f) => f.direction === 'out').map(flip),
				usedAllowDeletes: allowDeletes
			};
		} finally {
			const summary: SessionSummary = {
				complete: result !== empty && !result.failed && !result.waiting,
				pendingDeletes: result.pendingDeletes,
				usedAllowDeletes: allowDeletes,
				heldFolders: result.theirHeldFolders ?? []
			};
			await rpc.call('end', summary as unknown as Json).catch(() => {});
		}
		return result;
	} finally {
		gate.leave();
	}
}

interface Begun {
	accepted: boolean;
	allowDeletes: boolean;
	/** Missing from devices before protocol 3 */
	setup?: boolean;
	allowFolders?: string[];
	free?: number | null;
	limit?: number | null;
}

async function run(rpc: Rpc, options: DriveOptions, holdLarge?: SyncOptions['holdLarge']): Promise<SyncResult | null> {
	const { tree } = options;
	const snapshot = (await rpc.call('snapshot')) as unknown as { scope: string[]; entries: WireState[] };
	const scope = { mine: options.scope.mine, theirs: snapshot.scope ?? options.scope.theirs };
	options.onTheirScope?.(scope.theirs);
	const local = intersect(await tree.scan(), scope.mine, scope.theirs);
	const remote = intersect(fromWire(snapshot.entries), scope.mine, scope.theirs);
	// Outside the folders both take part in, the base is forgotten: a folder taken in again starts like a first sync
	// (both sides merged, nothing deleted)
	const base = options.mirror ? mirrorBase(local, options.base) : intersect(options.base, scope.mine, scope.theirs);
	options.log?.('sync.start', { scope, local: local.size, remote: remote.size, base: base.size });
	if (options.confirm && !(await options.confirm(local, remote))) return null;
	return runSync(tree, rpcSide(rpc), local, remote, {
		base,
		saveBase: options.saveBase,
		conflictLabel: options.conflictLabel,
		hold: options.mirror ? [] : ['deleteLocal', 'deleteDisk'],
		allowDeletes: options.allowDeletes,
		holdLarge,
		onWrite: options.onWrite,
		onProgress: options.onProgress,
		log: options.log
	});
}

/** One sync by the ledgers of both devices: the versions say what changed, `runSync` carries it out */
async function runLedger(rpc: Rpc, options: DriveOptions, keeper: Keeper, holdLarge?: SyncOptions['holdLarge']): Promise<SyncResult> {
	const { tree, log } = options;
	const reply = (await rpc.call('ledger')) as unknown as { scope?: string[]; entries: unknown };
	const scope = { mine: options.scope.mine, theirs: reply.scope ?? options.scope.theirs };
	options.onTheirScope?.(scope.theirs);
	const shared = (ledger: Ledger): Ledger => new Map([...ledger].filter(([path]) => inScope(path, scope.mine) && inScope(path, scope.theirs)));
	// Everything this device knows; the session works on the paths both take part in and notes what it did
	const all = await keeper.open(await tree.scan());
	const mine = shared(all);
	const theirs = shared(ledgerFromWire(reply.entries));
	const local = snapshotOf(mine);
	const remote = snapshotOf(theirs);
	const now = keeper.now();
	const unversioned = (path: string) => isPlain(mine.get(path)?.version) && isPlain(theirs.get(path)?.version);
	const base = baseOf(mine, theirs, intersect(options.base, scope.mine, scope.theirs));
	log?.('sync.start', { scope, local: local.size, remote: remote.size, ledger: { mine: mine.size, theirs: theirs.size } });

	// The version both sides hold after agreeing on a path: one for both, whichever of them notes it
	const agreed = new Map<string, Stamp>();
	const agree = (path: string, holds: 'mine' | 'theirs', differs: boolean): Stamp => {
		const known = agreed.get(path);
		if (known) return known;
		const stamp = joined(mine.get(path), theirs.get(path), holds, differs, keeper.device, now);
		agreed.set(path, stamp);
		return stamp;
	};
	const notes: Note[] = [];
	const stamp = (op: Op): Stamp | undefined => {
		const m = mine.get(op.path);
		if (op.type === 'toDisk') return op.both ? agree(op.path, 'mine', true) : m && stamped(m);
		if (op.type === 'mkdirDisk' || op.type === 'deleteDisk') return m && stamped(m);
		return undefined;
	};
	const onApplied = (op: Op, here: FileState | null, there: FileState | null) => {
		const { path } = op;
		const m = mine.get(path);
		const t = theirs.get(path);
		if (op.type === 'toLocal' && here) {
			all.set(path, { state: here, ...(op.both ? agree(path, 'theirs', true) : t ? stamped(t) : { version: {}, changed: now }) });
			if (op.both) notes.push({ path, expect: there, stamp: agree(path, 'theirs', true) });
		} else if (op.type === 'toDisk' && here && op.both) all.set(path, { state: here, ...agree(path, 'mine', true) });
		else if (op.type === 'mkdirLocal') all.set(path, { state: DIR, ...(t ? stamped(t) : { version: {}, changed: now }) });
		else if (op.type === 'deleteLocal' && m) all.set(path, { state: m.state, gone: true, ...(t ? stamped(t) : { version: bump(m.version, keeper.device, now), changed: now }) });
		else if (op.type === 'remember' && here && there) {
			const both = agree(path, later(m, t) ?? 'mine', false);
			if (!m || compare(m.version, both.version) !== 'same') all.set(path, { state: here, ...both });
			if (!t || compare(t.version, both.version) !== 'same') notes.push({ path, expect: there, stamp: both });
		}
	};
	const tell = async () => {
		for (let i = 0; i < notes.length; i += 500) await rpc.call('note', notes.slice(i, i + 500) as unknown as Json);
		notes.length = 0;
	};
	const result = await runSync(tree, rpcSide(rpc), local, remote, {
		base,
		// Of the base only what stands for files without a version is kept; the rest is in the ledger
		saveBase: async (known) => {
			await options.saveBase(new Map([...known].filter(([path]) => unversioned(path) && isPlain(all.get(path)?.version) && all.has(path))));
			await keeper.save(all);
		},
		conflictLabel: options.conflictLabel,
		hold: ['deleteLocal', 'deleteDisk'],
		allowDeletes: options.allowDeletes,
		holdLarge,
		// Of two files without a version nobody knows which one is the newer: both are kept, hidden data too
		copyless: (path) => hiddenData(path) && !unversioned(path),
		prefer: (path) => later(mine.get(path), theirs.get(path)),
		stamp,
		onApplied,
		onWrite: options.onWrite,
		onProgress: options.onProgress,
		log: log && ((event, data) => log(event, event === 'sync.plan' && typeof data?.path === 'string' ? { ...data, mine: mine.get(data.path)?.version ?? null, theirs: theirs.get(data.path)?.version ?? null } : data))
	});
	// Deletions the other side doesn't know yet, and the other way round
	for (const gone of goneApart(mine, theirs, now)) {
		const state = (mine.get(gone.path) ?? theirs.get(gone.path))!.state;
		if (gone.mine) all.set(gone.path, { state, gone: true, ...gone.stamp });
		if (gone.theirs) notes.push({ path: gone.path, expect: null, was: state, stamp: gone.stamp });
	}
	await tell();
	await keeper.save(all);
	return result;
}

/**
 * The base of a mirror: everything here counts as unchanged since the last sync, so the plan only ever follows the
 * other side – a file that differs here is fetched again, one that is gone there is removed here, and nothing here
 * looks new or changed (which would be sent)
 */
function mirrorBase(local: Snapshot, saved: Base): Base {
	const base: Base = new Map();
	for (const [path, state] of local) {
		const was = saved.get(path);
		// Still as the last sync left it: unchanged there too unless the other side says otherwise. Anything else
		// here never came from there: it counts as changed there, so it is fetched again
		const kept = was && was.local.kind === state.kind && was.local.size === state.size && was.local.modified === state.modified;
		base.set(path, { local: state, disk: kept ? was.disk : state });
	}
	return base;
}
