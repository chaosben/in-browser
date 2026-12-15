import { FilesError } from '../entry.js';
import { isPackage } from '../formats.js';
import { basename, isHidden, isInside, normalize } from '../path.js';
import { inTrash, trashInTree, untrashInTree } from '../trash.js';
import { besideShare, expired, sharePath, shareRoot, tokenHash, type Share } from './shares.js';
import { shareTree } from './share-tree.js';
import { newWordCode, wordSecret, WORDS_TTL } from './words.js';
import { Rebindable, SESSIONS, sessionsOf, type LiveEnd, type LiveSession } from './live-ends.js';
import {
	answerHello,
	checkHello,
	INVITE_TTL,
	newInviteCode,
	newRoomSecret,
	nonce,
	pairProof,
	PROTOCOL,
	shareProof,
	wordsProof,
	roomId,
	type HelloAnswer
} from './auth.js';
import { deviceIdOf, type Identity } from './identity.js';
import { advance, mergeDevices, mergeLogs, record, type Change, type DeviceInfo, type Vector } from './knowledge.js';
import type { Link } from './link.js';
import { HubRoom } from './hub-room.js';
import { fingerprintOf, ticketOf, type Direct, type MeetingPoint } from './meet.js';
import { PASS_HELD, PASS_TYPES, PassEnd, passSupported, type PassType } from './pass.js';
import type { LogFn } from '../sync/log.js';
import type { HeldFolder } from '../sync/plan.js';
import { askAboveOf, profileNameOf } from '../settings.js';
import { createOp, heads, knownRooms, mergeOps, resolve, roomHashOf, verifyOps, type Group, type Op } from './members.js';
import { uniqueDeviceName } from './names.js';
import type { Network, NetworkRoom } from './network.js';
import { wireErrorOf } from './live.js';
import { rpcLiveCall } from './live-client.js';
import { serveLive } from './live-server.js';
import { RemoteError, Rpc, type Handler, type Json } from './rpc.js';
import { exclude as excludeFolder, include as includeFolder, inScope } from './scope.js';
import { reconcile, seed, type Ledger } from './ledger.js';
import { drive, Gate, serve, type DriveResult, type Keeper, type Tree } from './session.js';
import { staleness } from './staleness.js';
import { OFF_VIEW, type DeviceView, type P2pView, type ShareView } from './view.js';
import type { P2pState, Store } from './store.js';

// One device of a group: finds the others (rooms), signs them in, syncs with them, keeps the member log and what
// everybody knows. Independent of the UI and of the network (the app passes Trystero, the specs an in-page hub).

/** Old rooms are visited this long after a removal, so devices that were offline learn about it */
const OLD_ROOMS_FOR = 30 * 24 * 60 * 60 * 1000;
const HELLO_TIMEOUT = 10_000;
/** Choosing folders waits this long for another device's sizes */
const SIZES_WAIT = 10_000;
/** A device leaving its group waits this long for the others to take note */
const LEAVE_WAIT = 2000;
const INTERVAL = 60_000;
/** After a start, the rooms of used shares are entered anew this long after it (`rejoinShares`) */
const REANNOUNCE = [3000, 8000];
/** Paths a session wrote are no local changes for this long */
const OWN_WRITE_FOR = 10_000;
/** A confirmation of held deletions counts for the sessions within this time (on both devices of a session) */
const ALLOW_DELETES_FOR = 60_000;
/**
 * A live request waits this long for a device that has the path to connect (right after a page load the connections
 * are still being made) before it fails with `offline`
 */
const LIVE_CONNECT_WAIT = 15_000;
/** Reaching the hub directly waits this long before the relays are used (it took about 160 ms in a local network) */
const DIAL_WAIT = 4000;
/** A ticket the hub didn't answer is tried this often (once per start) before it is forgotten */
const DIAL_TRIES = 3;
/** Failed connections to devices in the same network within `LOCAL_HOLD` that make the view say so */
const LOCAL_FAILURES = 2;
const LOCAL_HOLD = 3 * 60_000;
/** A connection to another device through the hub waits this long to open */
const CALL_WAIT = 20_000;
/** A device the hub couldn't connect this one with is tried again after this long */
const CALL_AGAIN = 60_000;
/** A device connected only through the hub's pass is tried directly again after this long */
const CALL_AGAIN_PASSED = 10 * 60_000;
/** Two devices on the relays that haven't met there after this long get a pass through the hub */
const RELAYS_GRACE = 30_000;
/** A key of a pass's exchange is at most this long (X25519: 32 bytes) */
const PASS_KEY = 64;
/** Passes the hub keeps per device at most */
const MAX_PASSES = 8;
/** The hub waits for devices seen within this time (`MeetingPoint.keep`) */
const MEET_FOR = 30 * 24 * 60 * 60 * 1000;

export type DeviceEvent =
	| { type: 'conflicts'; paths: string[] }
	/** Another device reports changes: views of folders opened live from it reload */
	| { type: 'remoteChanged' }
	| { type: 'added'; name: string }
	| { type: 'removed'; name: string }
	| { type: 'paired' }
	/** The other end of a connection started something live (e.g. presenting a PDF): `path` is this device's */
	| { type: 'live'; end: string; peer: string; kind: string; path: string; title: string };

export interface DeviceOptions {
	store: Store;
	tree: Tree;
	network: Network;
	/** Label of a conflict copy: `conflict Laptop` / `Konflikt Laptop` */
	conflictLabel: (deviceName: string) => string;
	onChange?: (view: P2pView) => void;
	onEvent?: (event: DeviceEvent) => void;
	now?: () => number;
	/** Opt-in log for finding errors */
	log?: LogFn;
	/** A device answered with another protocol version (the hub then looks for an update) */
	onOutdated?: (version: number) => void;
	/** Free bytes for arriving files where storage is limited (a browser's quota); none: not limited */
	freeSpace?: () => Promise<number | null>;
	/** The hub: waits for the group's devices to reach it directly, and connects them with each other (`meet.ts`) */
	meeting?: MeetingPoint;
	/** A browser: reaches the hub directly with its ticket, and the other devices through the hub */
	direct?: Direct;
	/** Bytes a file arriving from another device may have at most right now (the hub: what its disk has left) */
	roomLeft?: () => Promise<number | null>;
	/** Large new folders arriving here wait for confirmation (suite setting `sync.askAbove`). Off where nobody could
	 * confirm them (the hub) */
	holdLarge?: boolean;
}

interface Peer {
	id: string;
	rpc: Rpc;
	link: Link;
	syncing: { done: number; total: number } | null;
	timer?: ReturnType<typeof setTimeout>;
	running?: boolean;
	again?: boolean;
	/** Answers live requests (`live.ts`) */
	live?: boolean;
	/** How it was found: through the relays, through the hub, or it came with its ticket to the hub (`ticket`); `pass`:
	 * no direct connection, the hub passes its frames on (`pass.ts`) */
	found: Found;
	/** Which of several connections to the same device is used (`rankOf`) */
	rank: number;
	/** Binds the device's live end to this connection (once it is the one used) */
	bindEnd?: () => void;
	/** It takes part in passes (an end, or the hub passing them on) */
	pass?: boolean;
	/** The other device is a hub that meets devices (its knowledge says so) */
	hub?: boolean;
	/** It asked this hub for a ticket: it reaches others through it */
	meets?: boolean;
}

export type Found = 'relays' | 'hub' | 'ticket' | 'pass';

/** Devices meet more than once (the hub with its ticket and in the room, the old rooms of the last 30 days): one
 * connection per device is used, the same on both sides – a direct one first, then the current room, then an old
 * one, a pass last. A new connection takes over only once signed in and ranked at least as high (the same rank: the
 * other side came back); the others stay open as spares – closed, their room would meet the device again at once –
 * and one of them takes over when the used one goes. */
function rankOf(found: Found, oldRoom: boolean): number {
	if (found === 'pass') return 0;
	if (found === 'relays') return oldRoom ? 1 : 2;
	return 3;
}

/** A device the hub can connect this one with: `direct` – it reached the hub directly (not on the relays); `pass` – it
 * can be connected through the hub when nothing direct works */
interface HubPeer {
	id: string;
	direct: boolean;
	pass: boolean;
}

export class Device {
	identity!: Identity;
	state!: P2pState;
	group: Group | null = null;
	private peers = new Map<string, Peer>();
	/** Signed-in connections to a device besides the one used (`rankOf`) */
	private spares = new Map<string, Peer[]>();
	private unreachable = new Set<string>();
	/** Which device a peer of a room on the relays is (known once it signed in), to name it when it can't be reached */
	private met = new Map<string, string>();
	/** When connections to devices in the same network failed (`same-network.ts`), the newest last */
	private localFailures: number[] = [];
	private localTimer?: ReturnType<typeof setTimeout>;
	/** An address of a device in the local network that wasn't reached (`host:port`) */
	private localAddress?: string;
	private offLocalFailure?: () => void;
	private outdated = new Set<string>();
	/** Devices with a newer protocol version (this one needs the update) */
	private newer = new Set<string>();
	private rooms = new Map<string, NetworkRoom>();
	private pairRooms = new Map<string, NetworkRoom>();
	/** Rooms of guest shares and the guests connected to each */
	private shareRooms = new Map<string, NetworkRoom>();
	private guests = new Map<string, Map<Rpc, string>>();
	/** Live channels per connection (`live-ends.ts`), and the live sessions the other ends told */
	private ends = new Map<string, Rebindable>();
	private endListeners = new Set<(end: LiveEnd) => void>();
	private sessions = new Map<string, LiveSession[]>();
	/** Word codes handing a share's key over (share id → its room and when it runs out); kept in memory only */
	private wordRooms = new Map<string, { room: NetworkRoom; expires: number }>();
	private reannounce: ReturnType<typeof setTimeout>[] = [];
	private gate = new Gate();
	private ownWrites = new Map<string, number>();
	/** The ledger as last read or saved (one session at a time works on it, `Gate`) */
	private ledger: Ledger | null = null;
	/**
	 * This device's ledger for its sessions: brought up to the tree before each one, limited to its folders (a folder
	 * left out loses its entries without a deletion). A device from before the ledger makes its first one from the
	 * bases of its last syncs.
	 */
	private readonly keeper: Keeper = {
		device: '',
		now: () => this.now(),
		open: async (scan) => {
			const { store } = this.options;
			const keep = (path: string) => inScope(path, this.state.scope);
			const known = this.ledger ?? (await store.loadLedger());
			const now = this.now();
			const ledger = known
				? reconcile(known, scan, this.identity.id, now, keep)
				: seed(scan, await Promise.all(Object.keys(this.state.devices).map((peer) => store.loadBase(peer))), this.identity.id, now, keep);
			if (!known) this.log('ledger.seeded', { entries: ledger.size });
			this.ledger = ledger;
			await store.saveLedger(ledger);
			return ledger;
		},
		save: async (ledger) => {
			this.ledger = ledger;
			await this.options.store.saveLedger(ledger);
		}
	};
	/** Until when held deletions may go through (the user confirmed them) */
	private allowDeletesUntil = 0;
	/** Deletions held for confirmation, per device (from the last session with it, whoever drove) */
	private pendingDeletes = new Map<string, number>();
	/** New folders held for confirmation that would arrive here, per device (from the last session with it) */
	private pendingFolders = new Map<string, HeldFolder[]>();
	/** New folders the user let through on this device (until they are here) */
	private allowedFolders = new Set<string>();
	private failed = 0;
	private interval?: ReturnType<typeof setInterval>;
	private saving: Promise<void> = Promise.resolve();
	private stopped = false;
	/** Raised when this device leaves its group: answers of connections from before are dropped */
	private epoch = 0;
	/** The group's current room when it goes to the hub first (`hub-room.ts`) */
	private hubRoom: HubRoom | null = null;
	/** Devices the hub can connect this one with (its last list), connections being made through it, and failed ones */
	private hubPeers: HubPeer[] = [];
	private hubVia: Peer | null = null;
	private calling = new Set<string>();
	private callFailed = new Map<string, number>();
	private tellTimer?: ReturnType<typeof setTimeout>;
	/** Since when the hub lists a device (two on the relays get a pass after `RELAYS_GRACE`) */
	private listedSince = new Map<string, number>();
	private graceTimer?: ReturnType<typeof setTimeout>;
	/** This device takes part in passes (`pass.ts`): a hub always, a browser with X25519 */
	private canPass = false;
	/** Ends of passes of this device, by pass id */
	private passEnds = new Map<string, { end: PassEnd; peer: string; via: Peer }>();
	/** The hub: passes it passes on, by id, with the bytes it holds for them */
	private passes = new Map<string, { ends: [string, string]; held: number }>();

	constructor(private options: DeviceOptions) {}

	private log: LogFn = (event, data) => this.options.log?.(event, data);

	/** Short name of a device for the log */
	private nameOf(id: string) {
		return `${this.group?.members.get(id)?.name ?? this.group?.removed.get(id)?.name ?? '?'} (${id.slice(0, 6)})`;
	}

	/** Enters a room – never once stopped (a start still running when another tab took the lead must not leave a
	 * device behind that answers in rooms) */
	private enter(id: string, secret: string): NetworkRoom {
		if (this.stopped) return { onLink() {}, leave() {} };
		return this.options.network.join(id, secret);
	}

	private now() {
		return this.options.now?.() ?? Date.now();
	}

	async start() {
		this.identity = await this.options.store.identity();
		this.keeper.device = this.identity.id;
		this.canPass = !!this.options.meeting || (!!this.options.direct && (await passSupported()));
		this.state = await this.options.store.load();
		this.state.invites = this.state.invites.filter((invite) => invite.expires > this.now());
		this.group = resolve(this.state.ops, this.state.rooms);
		this.options.meeting?.onLink((link, device) => this.attach(link, 'ticket', device));
		this.offLocalFailure = this.options.network.onLocalFailure?.((address) => this.localFailed(address));
		this.log('device.start', { self: this.nameOf(this.identity.id), members: this.group ? [...this.group.members.keys()].map((id) => this.nameOf(id)) : [], scope: this.state.scope });
		await this.connect();
		await this.endExpired();
		for (const share of this.shares()) await this.listenForShare(share);
		// Stopped while starting (another tab took the lead): nothing keeps running
		if (this.stopped) return;
		// A guest that was connected comes back right now (this page reloaded): rooms announce themselves mostly in
		// their first seconds, so the shares' rooms are entered anew twice while no guest is back yet
		for (const delay of REANNOUNCE) this.reannounce.push(setTimeout(() => void this.rejoinShares(), delay));
		this.interval = setInterval(() => {
			this.scheduleAll(0);
			void this.endExpired();
			this.keepWaiting();
			this.meetOthers();
		}, INTERVAL);
		this.emit();
	}

	/** The rooms this device is in now (each is announced regularly: their number is what public relays limit) */
	roomCount(): { devices: number; old: number; shares: number } {
		return { devices: this.rooms.size, old: Math.max(0, this.rooms.size - (this.group?.room != null ? 1 : 0)), shares: this.shareRooms.size + this.wordRooms.size + this.pairRooms.size };
	}

	/** Everything this device saved so far is written (after `stop`, before another tab reads the state) */
	settled(): Promise<void> {
		return this.saving;
	}

	stop() {
		this.stopped = true;
		this.reannounce.forEach(clearTimeout);
		clearInterval(this.interval);
		clearTimeout(this.tellTimer);
		clearTimeout(this.graceTimer);
		clearTimeout(this.localTimer);
		this.offLocalFailure?.();
		this.leaveDevices();
		for (const room of this.shareRooms.values()) room.leave();
		this.shareRooms.clear();
		for (const words of this.wordRooms.values()) words.room.leave();
		this.wordRooms.clear();
		this.ends.clear();
		this.sessions.clear();
		for (const rpcs of this.guests.values()) for (const rpc of rpcs.keys()) rpc.close();
		this.guests.clear();
	}

	/** Leaves the rooms of the group and of pairing and closes every connection to another device */
	private leaveDevices() {
		for (const room of [...this.rooms.values(), ...this.pairRooms.values()]) room.leave();
		this.rooms.clear();
		this.hubRoom = null;
		this.hubPeers = [];
		this.hubVia = null;
		this.pairRooms.clear();
		for (const peer of [...this.spares.values()].flat()) peer.rpc.close();
		this.spares.clear();
		for (const peer of this.peers.values()) peer.rpc.close();
		this.peers.clear();
	}

	// --- Guest shares (`shares.ts`) ---

	private shares(): Share[] {
		return this.state.shares ?? [];
	}

	/**
	 * Shares `folder` with a guest – with `single` only that entry (a file, a package) – until ended or, with a
	 * duration, until it runs out; the link carries the returned share's code
	 */
	async share(folder: string, mode: Share['mode'], options: { single?: boolean; duration?: number | null } = {}): Promise<Share> {
		folder = normalize(folder);
		// Hidden entries (tool data, the trash) and the whole of My files are never shared
		if (isHidden(folder) || folder === '/') throw new FilesError('notFound', folder);
		if (mode !== 'view' && mode !== 'edit') mode = 'view';
		const duration = typeof options.duration === 'number' && options.duration > 0 ? options.duration : null;
		const share: Share = {
			id: crypto.randomUUID(),
			folder,
			mode,
			code: newInviteCode(),
			...(options.single && { single: true as const }),
			...(duration && { expires: this.now() + duration })
		};
		this.state.shares = [...this.shares(), share];
		await this.save();
		await this.listenForShare(share);
		this.log('share.start', { folder, mode });
		this.emit();
		return share;
	}

	// --- Live channels (`live-ends.ts`) ---

	/** The ends whose connection is there now */
	liveEnds(): LiveEnd[] {
		return [...this.ends.values()].filter((end) => end.open);
	}

	/** Tells about ends that open (or open again); returns how to stop */
	onLiveEnd(listener: (end: LiveEnd) => void): () => void {
		this.endListeners.add(listener);
		return () => this.endListeners.delete(listener);
	}

	/** The end of a connection, bound to it (made the first time; its live sessions are heard from then on) */
	private bindEnd(id: string, peer: () => { kind: 'guest' | 'device'; name: string; share?: string }, rpc: Rpc, link: Link, handle: (method: string, handler: Handler) => void) {
		let end = this.ends.get(id);
		if (!end) {
			const made = new Rebindable({ id, ...peer() });
			made.onMessage(SESSIONS, (message) => this.setSessions(made, sessionsOf(message)));
			this.ends.set(id, made);
			end = made;
		}
		const bound = end;
		bound.bind(rpc, handle);
		link.onClose(() => {
			bound.unbind(rpc);
			if (!bound.open && this.sessions.delete(id)) this.emit();
		});
		for (const listener of [...this.endListeners]) listener(bound);
	}

	/** What an end offers live now; new ones are told as events, with this device's path */
	private setSessions(end: Rebindable, list: LiveSession[]) {
		const before = this.sessions.get(end.peer.id) ?? [];
		this.sessions.set(end.peer.id, list);
		for (const session of list) {
			if (before.some((s) => s.kind === session.kind && s.path === session.path)) continue;
			const path = this.hostPath(end, session.path);
			if (path) this.options.onEvent?.({ type: 'live', end: end.peer.id, peer: end.peer.name, kind: session.kind, path, title: session.title });
		}
		this.emit();
	}

	/** Where a path an end names lies here: a guest's inside its share, a device's as it is; null when unreachable */
	private hostPath(end: LiveEnd, path: string): string | null {
		if (end.peer.kind !== 'guest') return normalize(path);
		const share = this.shares().find((s) => s.id === end.peer.share);
		return share ? sharePath(share, path) : null;
	}

	/** Ends the shares that ran out (on start and every minute) */
	private async endExpired() {
		for (const share of this.shares()) if (expired(share, this.now())) await this.endShare(share.id);
		for (const [id, words] of this.wordRooms) if (words.expires <= this.now()) this.dropWords(id);
	}

	/**
	 * Four words that hand the share's key to the first browser typing them (`words.ts`): valid for `WORDS_TTL`, once;
	 * a new code replaces the share's earlier one. Returns the words' numbers and when they run out.
	 */
	async shareWords(id: string): Promise<{ code: number[]; expires: number }> {
		const share = this.shares().find((s) => s.id === id);
		if (!share || expired(share, this.now())) throw new FilesError('ended', '/');
		this.dropWords(id);
		const code = newWordCode();
		const secret = await wordSecret(code);
		const expires = Math.min(this.now() + WORDS_TTL, share.expires ?? Infinity);
		const room = this.enter(await roomId('words', secret), secret);
		room.onLink((link) => {
			const rpc = new Rpc(link);
			rpc.handle('words.hello', async (params) => {
				const { proof } = (params ?? {}) as { proof?: string };
				const fingerprints = link.fingerprints();
				const current = this.shares().find((s) => s.id === id);
				const words = this.wordRooms.get(id);
				if (!current || expired(current, this.now()) || words?.room !== room || words.expires <= this.now() || proof !== (await wordsProof(secret, 'guest', fingerprints)))
					throw wireErrorOf('ended');
				// Once: the words are gone as soon as the key is handed over
				this.dropWords(id, 2000);
				this.log('share.words', { folder: current.folder });
				return { value: { proof: await wordsProof(secret, 'host', fingerprints), code: current.code } };
			});
			link.onClose(() => rpc.close());
		});
		this.wordRooms.set(id, { room, expires });
		return { code, expires };
	}

	/** A share's word code stops working (its room is left – after `delay`, so the last answer still goes out) */
	private dropWords(id: string, delay = 0) {
		const words = this.wordRooms.get(id);
		if (!words) return;
		this.wordRooms.delete(id);
		if (delay) setTimeout(() => words.room.leave(), delay);
		else words.room.leave();
	}

	/** Ends a share: the guest is disconnected, the link no longer works */
	async endShare(id: string) {
		this.dropWords(id);
		const share = this.state.shares?.find((s) => s.id === id);
		this.state.shares = (this.state.shares ?? []).filter((s) => s.id !== id);
		await this.save();
		// The guest learns it right away – before the room goes, which ends the connection
		const guests = [...(this.guests.get(id)?.keys() ?? [])];
		this.guests.delete(id);
		await Promise.all(
			guests.map(async (rpc) => {
				await Promise.race([rpc.call('share.ended').catch(() => {}), new Promise((r) => setTimeout(r, 2000))]);
				rpc.close();
			})
		);
		if (share) {
			this.shareRooms.get(share.code)?.leave();
			this.shareRooms.delete(share.code);
			this.log('share.end', { folder: share.folder });
		}
		this.emit();
	}

	/** Enters the rooms of shares a guest used and isn't connected to now again (announced anew) */
	private async rejoinShares() {
		for (const share of this.shares()) {
			if (this.stopped || !share.used || expired(share, this.now()) || this.guests.get(share.id)?.size) continue;
			this.shareRooms.get(share.code)?.leave();
			this.shareRooms.delete(share.code);
			// A room still being left can't be entered yet: the next round (or the guest's own attempts) brings it back
			await this.listenForShare(share).catch((e: unknown) => this.log('share.rejoin', { error: e instanceof Error ? e.message : String(e) }));
		}
	}

	private async listenForShare(share: Share) {
		if (this.shareRooms.has(share.code)) return;
		const room = this.enter(await roomId('share', share.code), share.code);
		room.onLink((link) => this.attachGuest(share.id, link));
		this.shareRooms.set(share.code, room);
	}

	/** A guest's browser connected: sign in with the share's key (one guest at a time), then its sync sessions */
	private attachGuest(id: string, link: Link) {
		const rpc = new Rpc(link);
		const current = () => {
			return this.state.shares?.find((s) => s.id === id) ?? null;
		};
		let signedIn = false;
		rpc.handle('share.hello', async (params) => {
			const { proof, token } = params as { proof: string; token: string };
			const share = current();
			const fingerprints = link.fingerprints();
			if (!share || expired(share, this.now()) || proof !== (await shareProof(share.code, 'guest', fingerprints))) throw wireErrorOf('ended');
			const guest = await tokenHash(token);
			const rpcs = this.guests.get(id) ?? new Map<Rpc, string>();
			// One guest at a time: another browser waits; the same one (a reload, another of its tabs) comes in
			if ([...rpcs.values()].some((other) => other !== guest)) throw wireErrorOf('taken');
			if (!share.used) {
				share.used = true;
				await this.save();
			}
			signedIn = true;
			rpcs.set(rpc, guest);
			// Its live channels (one end per share: the guest's tabs share it, the newest connection carries it)
			this.bindEnd(`guest:${id}`, () => ({ kind: 'guest', name: '', share: id }), rpc, link, guarded);
			this.guests.set(id, rpcs);
			this.emit();
			// Who shares: the user's name from the settings, else this device's
			const host = (await profileNameOf(this.options.tree)) || (this.group?.members.get(this.identity.id)?.name ?? '');
			return {
				value: {
					proof: await shareProof(share.code, 'host', fingerprints),
					folder: basename(share.folder),
					host,
					mode: share.mode,
					...(share.single && { single: true }),
					...(share.expires !== undefined && { expires: share.expires })
				}
			};
		});
		const guarded = (method: string, handler: Handler) =>
			rpc.handle(method, async (params, upload) => {
				const share = current();
				if (!signedIn || !share || expired(share, this.now())) throw wireErrorOf('ended');
				return handler(params, upload);
			});
		// The guest syncs its copy of the share with this device (it drives, `session.ts`): the tree of the share and
		// nothing else, never written for viewing; what the guest deletes lands in this device's trash, and what it
		// writes counts as a change made here (the sync with the other devices passes it on)
		const release = serve(
			{ handle: guarded },
			{
				tree: shareTree(this.options.tree, current),
				gate: new Gate(),
				keep: (path) => {
					const share = current();
					return !share || besideShare(share, path) || normalize(path) === shareRoot(share);
				},
				trash: async (path) => {
					const share = current();
					const host = share && sharePath(share, path);
					if (!host || share.mode !== 'edit' || besideShare(share, path)) throw wireErrorOf('readOnly');
					await trashInTree(this.options.tree, host, this.now());
				},
				log: (event, data) => this.log(event, { ...data, guest: id })
			}
		);
		link.onClose(() => {
			release();
			this.guests.get(id)?.delete(rpc);
			this.emit();
		});
	}

	// --- Group ---

	async createGroup(name: string) {
		if (this.group) return;
		const op = await createOp(this.identity, [], { type: 'create', key: this.identity.key, name, room: newRoomSecret() }, this.now());
		await this.setOps([op]);
		this.state.removed = undefined;
		await this.connect();
	}

	/** New one-time key; this device listens for the new one while it is valid */
	async invite(): Promise<{ code: string; expires: number }> {
		if (!this.group) throw new Error('No group');
		const invite = { code: newInviteCode(), expires: this.now() + INVITE_TTL };
		this.state.invites = [...this.state.invites, invite];
		await this.save();
		await this.listenForPairing(invite.code);
		this.emit();
		return invite;
	}

	async cancelInvites() {
		this.state.invites = [];
		for (const room of this.pairRooms.values()) room.leave();
		this.pairRooms.clear();
		await this.save();
		this.emit();
	}

	/**
	 * Joins the group of another device with its one-time key (both online); resolves once paired. With `setup`,
	 * nothing is transferred until `finishSetup` (the user first chooses the folders).
	 */
	async join(code: string, name: string, timeout = 120_000, { setup = false, scope }: { setup?: boolean; scope?: string[] } = {}): Promise<void> {
		if (this.group) throw new Error('Already in a group');
		if (this.state.removed) {
			this.identity = await this.options.store.resetIdentity();
			this.keeper.device = this.identity.id;
			this.state = { ...this.state, removed: undefined, ops: [], rooms: undefined, devices: {}, log: [], vector: {}, hub: undefined };
		}
		const room = this.enter(await roomId('pair', code), code);
		try {
			await new Promise<void>((resolveJoin, rejectJoin) => {
				const timer = setTimeout(() => rejectJoin(new Error('timeout')), timeout);
				room.onLink(async (link) => {
					const rpc = new Rpc(link);
					try {
						const fingerprints = link.fingerprints();
						const reply = (await rpc.call('pair', {
							v: PROTOCOL,
							key: this.identity.key,
							name,
							proof: await pairProof(code, 'new', fingerprints)
						})) as unknown as { ops: Op[]; rooms?: Record<string, string>; proof: string };
						if (reply.proof !== (await pairProof(code, 'inviter', fingerprints))) throw new Error('Wrong proof');
						const ops = await verifyOps(reply.ops);
						if (!resolve(ops)?.members.has(this.identity.id)) throw new Error('Not added');
						clearTimeout(timer);
						if (setup) this.state.setupPending = true;
						if (scope) this.state.scope = scope;
						this.state.rooms = await knownRooms(ops, reply.rooms ?? {});
						await this.setOps(ops);
						resolveJoin();
					} catch (e) {
						console.warn('[P2P] pairing failed', e);
					} finally {
						rpc.close();
					}
				});
			});
		} finally {
			room.leave();
		}
		this.options.onEvent?.({ type: 'paired' });
		await this.connect();
	}

	async rename(name: string) {
		await this.addOp({ type: 'rename', name });
	}

	/** Removes another device (or this one: leaving the group) */
	async remove(device: string) {
		const name = this.group?.members.get(device)?.name ?? '';
		// The log only gets the hash of the new room secret: the removed device receives the log too
		const room = newRoomSecret();
		const roomHash = await roomHashOf(room);
		this.state.rooms = { ...this.state.rooms, [roomHash]: room };
		await this.addOp({ type: 'remove', device, roomHash });
		this.closeDevice(device);
		if (device !== this.identity.id) this.options.onEvent?.({ type: 'removed', name });
	}

	/** Leaves the group: removes itself, forgets everything about it (files stay) */
	async leave() {
		if (this.group?.members.has(this.identity.id)) await this.remove(this.identity.id);
		await this.forget();
	}

	/** After being removed or leaving: back to “no group” (a new key pair for a later pairing) */
	async forget() {
		this.epoch++;
		this.log('device.reset');
		const peers = Object.keys(this.state.devices);
		this.leaveDevices();
		await this.options.store.clearBases(peers);
		this.ledger = null;
		this.identity = await this.options.store.resetIdentity();
		this.keeper.device = this.identity.id;
		this.state = { ...this.state, ops: [], rooms: undefined, devices: {}, log: [], vector: {}, invites: [], removed: undefined, hub: undefined };
		this.group = null;
		await this.save();
		this.emit();
	}

	/** Folders this device takes part in; `deleted`: excluded folders whose local copy was deleted */
	async setScope(next: string[]) {
		const dropped = next.filter((folder) => !this.state.scope.includes(folder));
		this.log('scope.set', { scope: next, newlyExcluded: dropped });
		this.state.scope = next;
		// Forget the base below newly excluded folders: deleting the local copy must not count as a deletion later,
		// and including them again starts like a first sync (nothing gets deleted). The ledger drops what lies
		// outside the folders by itself (`keeper`)
		if (dropped.length) {
			for (const peer of Object.keys(this.state.devices)) {
				const base = await this.options.store.loadBase(peer);
				for (const path of [...base.keys()]) if (dropped.some((folder) => isInside(path, folder))) base.delete(path);
				await this.options.store.saveBase(peer, base);
			}
		}
		this.touchSelf();
		await this.save();
		// Tell the others first (their sessions with us use our folders), then sync again
		for (const peer of this.peers.values()) {
			peer.rpc
				.call('knowledge', this.knowledge() as unknown as Json)
				.then(async () => {
					if (this.drives(peer.id)) this.schedule(peer, 0);
					else await peer.rpc.call('changed');
				})
				.catch(() => {});
		}
		this.emit();
	}

	/** Ends the setup after joining: the chosen excluded folders apply and syncing starts */
	async finishSetup(scope: string[]) {
		this.log('setup.done', { scope });
		this.state.setupPending = undefined;
		await this.setScope(scope);
		this.syncNow();
	}

	/** A new folder held for confirmation comes to this device after all */
	allowFolder(folder: string) {
		this.log('folders.allowed', { folder });
		this.allowedFolders.add(folder);
		this.syncNow();
	}

	/** What the last session with `peer` held back of new folders arriving here */
	private setPendingFolders(peer: string, folders: HeldFolder[]) {
		if (folders.length) this.pendingFolders.set(peer, folders);
		else this.pendingFolders.delete(peer);
		// Let-through folders that are here now are no longer new
		for (const folder of this.allowedFolders) {
			void this.options.tree.stat(folder).then((state) => state && this.allowedFolders.delete(folder)).catch(() => {});
		}
	}

	async excludeFolder(folder: string) {
		await this.setScope(excludeFolder(this.state.scope, folder));
	}

	async includeFolder(folder: string) {
		await this.setScope(includeFolder(this.state.scope, folder));
	}

	/** A session is running right now (driven or answered) */
	get busy() {
		return this.gate.busy;
	}

	syncNow() {
		this.scheduleAll(0);
		for (const peer of this.peers.values()) if (!this.drives(peer.id)) peer.rpc.call('changed').catch(() => {});
	}

	applyDeletes() {
		this.allowDeletesUntil = this.now() + ALLOW_DELETES_FOR;
		this.log('deletes.allowed');
		this.syncNow();
	}

	private deletesAllowed() {
		return this.now() < this.allowDeletesUntil;
	}

	/** What the last session with `peer` held back; the confirmation ends once nothing waits anymore */
	private setPending(peer: string, count: number) {
		if (count) this.pendingDeletes.set(peer, count);
		else this.pendingDeletes.delete(peer);
		if (!this.pendingDeletes.size) this.allowDeletesUntil = 0;
	}

	/** Guests whose share holds one of the changed paths sync their copy again */
	private tellGuests(paths: string[]) {
		for (const share of this.shares()) {
			const guests = this.guests.get(share.id);
			if (!guests?.size || !paths.some((path) => isInside(path, share.folder) || isInside(share.folder, path))) continue;
			for (const rpc of guests.keys()) rpc.call('share.changed').catch(() => {});
		}
	}

	/** Changes of the local file system (from `watch`); those a session wrote itself are skipped */
	async localChange(paths: string[]) {
		if (!this.state) return;
		this.tellGuests(paths);
		if (!this.group) return;
		const now = this.now();
		// Changes in excluded folders concern only this device
		const own = paths.filter((path) => {
			const until = this.ownWrites.get(path);
			return (!until || until < now) && inScope(path, this.state.scope);
		});
		const skipped = paths.filter((path) => !own.includes(path));
		if (skipped.length) this.log('local.skipped', { paths: skipped, reason: 'written by a sync or outside the folders' });
		if (!own.length) return;
		this.log('local.change', { paths: own });
		let { log, vector } = this.state;
		for (const path of own) ({ log, vector } = record(log, vector, this.identity.id, path));
		this.state.log = log;
		this.state.vector = vector;
		this.touchSelf();
		await this.save();
		for (const peer of this.peers.values()) {
			if (this.drives(peer.id)) this.schedule(peer, 2000);
			else peer.rpc.call('changed').catch(() => {});
		}
		this.emit();
	}

	// --- Rooms and peers ---

	/** Joins the rooms of the group (current and recently replaced) and the pairing rooms of open invites */
	private async connect() {
		if (this.stopped) return;
		const wanted = new Map<string, string>();
		let current: string | null = null;
		if (this.group && this.group.members.has(this.identity.id)) {
			// Without the current secret (a removal this device only has the entry of) the old rooms lead to the others
			if (this.group.room !== null) wanted.set((current = await roomId('group', this.group.room)), this.group.room);
			for (const old of this.group.oldRooms) {
				if (old.until > this.now() - OLD_ROOMS_FOR) wanted.set(await roomId('group', old.room), old.room);
			}
		}
		for (const [id, room] of this.rooms) {
			if (!wanted.has(id)) {
				room.leave();
				this.rooms.delete(id);
				if (room === this.hubRoom) this.hubRoom = null;
			}
		}
		for (const [id, secret] of wanted) {
			if (this.rooms.has(id)) continue;
			// The current room goes to the hub first (a browser with a ticket); old rooms, pairing and shares stay on the relays
			const room = id === current && this.options.direct && !this.stopped ? (this.hubRoom = new HubRoom(() => this.dialHub(), () => this.enter(id, secret))) : this.enter(id, secret);
			room.onLink((link, peerId) => {
				const direct = room instanceof HubRoom && peerId === 'hub';
				this.attach(link, direct ? 'ticket' : 'relays', undefined, id !== current, direct ? undefined : peerId);
			});
			room.onUnreachable?.((peerId) => {
				// The room names its own ids: the device is known when it signed in before
				const device = this.met.get(peerId);
				this.log('peer.unreachable', { peer: device ? this.nameOf(device) : '?', room: peerId.slice(0, 6), oldRoom: id !== current });
				if (!device) return;
				this.unreachable.add(device);
				this.emit();
			});
			this.rooms.set(id, room);
		}
		for (const invite of this.state.invites) await this.listenForPairing(invite.code);
	}

	private async listenForPairing(code: string) {
		if (this.pairRooms.has(code) || !this.group) return;
		const room = this.enter(await roomId('pair', code), code);
		room.onLink((link) => {
			const rpc = new Rpc(link);
			rpc.handle('pair', (params) => this.pair(code, params, link.fingerprints()));
			link.onClose(() => rpc.close());
		});
		this.pairRooms.set(code, room);
	}

	/** The inviting side of a pairing */
	private async pair(code: string, params: Json, fingerprints: string) {
		const { v, key, name, proof } = params as { v: number; key: string; name: string; proof: string };
		const invite = this.state.invites.find((i) => i.code === code && i.expires > this.now());
		if (!invite || v !== PROTOCOL || proof !== (await pairProof(code, 'new', fingerprints))) throw new Error('Pairing refused');
		const device = await deviceIdOf(key);
		// A key adds one device: taken before the first wait, so a second request arriving meanwhile finds none
		if (!this.state.invites.includes(invite)) throw new Error('Pairing refused');
		this.state.invites = this.state.invites.filter((i) => i !== invite);
		const taken = [...(this.group?.members.values() ?? [])].map((m) => m.name);
		const unique = uniqueDeviceName(name.trim() || 'Device', taken);
		try {
			await this.addOp({ type: 'add', device, key, name: unique });
		} catch (e) {
			this.state.invites.push(invite);
			throw e;
		}
		await this.save();
		// Leave the pairing room once the answer is out
		const room = this.pairRooms.get(code);
		this.pairRooms.delete(code);
		setTimeout(() => room?.leave(), 3000);
		this.log('pair.added', { device: unique });
		this.options.onEvent?.({ type: 'added', name: unique });
		this.emit();
		return { value: { ops: this.state.ops, rooms: this.state.rooms ?? {}, proof: await pairProof(code, 'inviter', fingerprints) } as unknown as Json };
	}

	/** A device connected (in a group room, through the hub or with its ticket – then it must be `expected`): sign in
	 * both ways, then sync */
	private attach(link: Link, found: Found = 'relays', expected?: string, oldRoom = false, roomPeer?: string) {
		const rpc = new Rpc(link);
		const epoch = this.epoch;
		const current = () => epoch === this.epoch && !this.state.removed;
		let peerId: string | null = null;
		/** This connection's device, also before it is the one used (`adopt`) */
		let self: Peer | undefined;
		let signed = false;
		let verified!: (ok: boolean) => void;
		const signedIn = new Promise<boolean>((resolveSignIn) => (verified = resolveSignIn));
		const guarded = (handler: Handler): Handler => async (params, upload) => {
			if (!(await signedIn) || !current()) throw new Error('Not signed in');
			return handler(params, upload);
		};
		const handle = (method: string, handler: Handler) => rpc.handle(method, guarded(handler));

		// Answered before the asker is known (it needs the log to know us): the log and nothing else – no room
		// secrets, nothing about files or devices. A removed device that still finds a room learns only its removal.
		rpc.handle('hello', async (params) => {
			const answer = await answerHello(this.identity, this.state.ops, (params as { nonce: string }).nonce, link.fingerprints());
			return { value: answer as unknown as Json };
		});
		const release = serve(
			{ handle },
			{
				tree: this.options.tree,
				gate: this.gate,
				who: () => (peerId ? this.nameOf(peerId) : '?'),
				onWrite: (path) => this.ownWrite(path),
				scope: () => this.state.scope,
				reach: (path) => inScope(path, this.state.scope),
				allowDeletes: () => this.deletesAllowed(),
				setup: () => !!this.state.setupPending,
				allowFolders: () => [...this.allowedFolders],
				free: () => this.free(),
				limit: () => this.limit(),
				room: async () => (await this.options.roomLeft?.().catch(() => null)) ?? null,
				ledger: this.keeper,
				onEnd: (summary) => {
					if (!peerId) return;
					this.setPending(peerId, summary.pendingDeletes);
					this.setPendingFolders(peerId, summary.heldFolders ?? []);
					this.emit();
				},
				log: (event, data) => this.log(event, { ...data, from: peerId ? this.nameOf(peerId) : '?' })
			}
		);
		link.onClose(release);
		handle('changed', async () => {
			if (peerId) this.scheduleById(peerId, 500);
			this.options.onEvent?.({ type: 'remoteChanged' });
		});
		// Folders the other device doesn't sync: it opens them live from here (only what this device has, never the
		// trash or files still arriving)
		link.onClose(
			serveLive(handle, {
				tree: this.options.tree,
				resolve: (path) => (inScope(path, this.state.scope) && !inTrash(path) ? path : null),
				trash: (path) => trashInTree(this.options.tree, path, this.now()),
				untrash: (ref) => untrashInTree(this.options.tree, ref)
			})
		);
		handle('members', async (params) => {
			const { ops, rooms } = params as unknown as { ops: Op[]; rooms?: Record<string, string> };
			await this.mergeMembers(await verifyOps(ops ?? []), rooms);
		});
		handle('knowledge', async (params) => {
			const theirs = params as unknown as Knowledge;
			if (peerId) await this.takeKnowledge(peerId, theirs, theirs.syncedWith === this.identity.id);
			return { value: this.knowledge() as unknown as Json };
		});
		handle('sizes', async (params) => ({ value: (await this.folderSizes(params as string)) as unknown as Json }));
		this.handleMeeting(
			handle,
			(method, handler) => rpc.handleNotice(method, (params, body) => void (signed && current() && handler(params, body))),
			() => self
		);

		const fail = () => {
			verified(false);
			rpc.close();
		};
		// A sign-in both sides refuse (another version, not a member): the connection stays idle, so the room doesn't
		// meet the device anew every few seconds
		const refuse = () => {
			verified(false);
			rpc.drop();
		};
		const timer = setTimeout(fail, HELLO_TIMEOUT);
		const myNonce = nonce();
		rpc
			.call('hello', { nonce: myNonce })
			.then(async (reply) => {
				const answer = reply as unknown as HelloAnswer;
				const check = await checkHello(answer, myNonce, link.fingerprints(), this.state.ops);
				clearTimeout(timer);
				if (epoch !== this.epoch) return fail();
				// Never this device itself (a pass bent back to where it came from)
				if (answer.id === this.identity.id) return fail();
				if (check.ok && expected && answer.id !== expected) {
					this.log('signIn.rejected', { peer: this.nameOf(answer.id), reason: 'not the ticket’s device' });
					return fail();
				}
				if (!check.ok) {
					this.log('signIn.rejected', { peer: answer.id ? this.nameOf(answer.id) : '?', reason: check.reason });
					if (check.reason === 'version') {
						// Say which side has to update: the older one
						(answer.v > PROTOCOL ? this.newer : this.outdated).add(answer.id);
						this.options.onOutdated?.(answer.v);
						this.emit();
					}
					return refuse();
				}
				peerId = answer.id;
				if (roomPeer) this.met.set(roomPeer, peerId);
				// A device reached without the hub's help: the local network lets connections through
				if (found !== 'pass') this.localWorks();
				this.outdated.delete(peerId);
				this.newer.delete(peerId);
				this.unreachable.delete(peerId);
				// A pass never takes the place of a direct connection (both can come about at the same moment)
				if (found === 'pass' && this.connectedDirectly(peerId)) return fail();
				const peer: Peer = { id: peerId, rpc, link, syncing: null, found, rank: rankOf(found, oldRoom) };
				self = peer;
				let closed = false;
				link.onClose(() => {
					closed = true;
					this.log('peer.closed', { peer: this.nameOf(peer.id) });
					clearTimeout(peer.timer);
					this.unspare(peer);
					if (this.peers.get(peer.id) !== peer) return;
					this.peers.delete(peer.id);
					const next = this.promote(peer);
					if (peer.meets) {
						if (next) next.meets = true;
						this.tellMeeting();
					}
					this.endPasses(peer);
					// Lost a device the hub can bring back (it is still there)
					if (!next && !peer.hub && this.hubPeers.some((p) => p.id === peer.id)) setTimeout(() => this.meetOthers(), 2000);
					this.emit();
				});
				await this.mergeMembers(check.ops);
				if (!this.group?.members.has(peerId)) return refuse();
				verified(true);
				signed = true;
				const signedPeer = peerId;
				peer.bindEnd = () => this.bindEnd(`device:${signedPeer}`, () => ({ kind: 'device', name: this.group?.members.get(signedPeer)?.name ?? '' }), rpc, link, handle);
				// Only now, and only once the partner has signed us in too (its handlers wait for that): the room secrets,
				// entries it didn't have when it answered (e.g. a rename made during the sign-in), and what both know
				const theirs = new Set((answer.ops ?? []).map((op) => op.id));
				if (this.state.ops.some((op) => !theirs.has(op.id)) || Object.keys(this.state.rooms ?? {}).length) {
					rpc.call('members', this.membersMessage()).catch(() => {});
				}
				const knowledge = (await rpc.call('knowledge', this.knowledge() as unknown as Json)) as unknown as Knowledge;
				peer.live = !!knowledge.live;
				peer.hub = !!knowledge.meet;
				peer.pass = !!knowledge.pass;
				await this.takeKnowledge(peerId, knowledge, false);
				if (closed || !current()) return;
				if (!this.adopt(peer)) {
					this.log('peer.spare', { peer: this.nameOf(peerId), found, rank: peer.rank });
					return;
				}
				peer.bindEnd();
				this.log('signIn.ok', { peer: this.nameOf(peerId), drives: this.drives(peerId), found });
				this.emit();
				if (peer.hub) void this.fetchTicket(peer);
				if (this.drives(peerId)) this.schedule(peer, 0);
			})
			.catch(fail);
	}

	/** A signed-in connection becomes the one used unless the device has a higher-ranked one (`rankOf`); the one it
	 * replaces stays open as a spare (a session running on it ends there) */
	private adopt(peer: Peer): boolean {
		const used = this.peers.get(peer.id);
		if (used && used.rank > peer.rank) {
			this.addSpare(peer);
			return false;
		}
		if (used) {
			clearTimeout(used.timer);
			if (used.meets) peer.meets = true;
			this.endPasses(used);
			this.addSpare(used);
			this.log('peer.spare', { peer: this.nameOf(used.id), found: used.found, rank: used.rank });
		}
		this.peers.set(peer.id, peer);
		return true;
	}

	/** The used connection went: the best spare takes over (the newest of the highest rank) */
	private promote(gone: Peer): Peer | null {
		const list = this.spares.get(gone.id);
		if (!list?.length) return null;
		const next = list.reduce((best, peer) => (peer.rank >= best.rank ? peer : best));
		this.unspare(next);
		this.peers.set(next.id, next);
		next.bindEnd?.();
		this.log('peer.promoted', { peer: this.nameOf(next.id), found: next.found });
		if (this.drives(next.id)) this.schedule(next, 0);
		return next;
	}

	private addSpare(peer: Peer) {
		const list = this.spares.get(peer.id) ?? [];
		if (!list.includes(peer)) list.push(peer);
		this.spares.set(peer.id, list);
	}

	private unspare(peer: Peer) {
		const list = this.spares.get(peer.id)?.filter((p) => p !== peer);
		if (list?.length) this.spares.set(peer.id, list);
		else this.spares.delete(peer.id);
	}

	/** Closes every connection to a device (spares first, so none takes over) */
	private closeDevice(id: string) {
		const spares = this.spares.get(id) ?? [];
		this.spares.delete(id);
		for (const peer of spares) peer.rpc.close();
		this.peers.get(id)?.rpc.close();
	}

	// --- The local network ---

	/** A connection to a device in the same network failed: after `LOCAL_FAILURES` within `LOCAL_HOLD` the view says
	 * that the local network lets nothing through, until a device is reached directly or nothing failed for that long */
	private localFailed(address?: string) {
		if (this.stopped) return;
		this.localAddress = address ?? this.localAddress;
		const now = Date.now();
		this.localFailures = [...this.localFailures.filter((time) => now - time < LOCAL_HOLD), now];
		this.log('network.localFailed', { count: this.localFailures.length });
		clearTimeout(this.localTimer);
		this.localTimer = setTimeout(() => this.localWorks(), LOCAL_HOLD);
		// The first one already names the address (the browser is asked for the local network, `local-network.ts`)
		this.emit();
	}

	private localWorks() {
		if (!this.localFailures.length) return;
		this.localFailures = [];
		clearTimeout(this.localTimer);
		this.emit();
	}

	private get localBlocked(): boolean {
		return this.localFailures.length >= LOCAL_FAILURES;
	}

	/** The hub's address in the local network, from this device's ticket */
	private hubAddress(): string | undefined {
		const host = this.state.hub?.ticket.hosts.find(([address]) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address));
		return host && `${host[0]}:${host[1]}`;
	}

	// --- The hub as meeting point (`meet.ts`) ---

	/** Reaches the hub with this device's ticket; null when there is none or the hub doesn't answer in time */
	private async dialHub(): Promise<Link | null> {
		const kept = this.state.hub;
		const direct = this.options.direct;
		if (!kept || !direct || !this.group?.members.has(kept.hub)) return null;
		const started = Date.now();
		try {
			const link = await direct.dial(kept.ticket, DIAL_WAIT);
			this.log('hub.reached', { hub: this.nameOf(kept.hub), ms: Date.now() - started });
			return link;
		} catch (e) {
			const tries = (kept.tries ?? 0) + 1;
			this.log('hub.notReached', { hub: this.nameOf(kept.hub), error: e instanceof Error ? e.message : String(e), tries });
			// The hub may only have been away for a moment (asleep, the network not up yet): the ticket is tried at the
			// next starts too, and forgotten after `DIAL_TRIES` – every try makes the start wait (a sign-in through the
			// relays brings a new one meanwhile)
			if (this.state.hub === kept) {
				this.state.hub = tries < DIAL_TRIES ? { ...kept, tries } : undefined;
				await this.save();
			}
			return null;
		}
	}

	/** Leaves this device's certificate with a hub and keeps the ticket it gives for next time (on every sign-in: a
	 * ticket is used once) */
	private async fetchTicket(peer: Peer) {
		const direct = this.options.direct;
		if (!direct) return;
		// Asking for a new ticket ends the hub's waiting connection – not while it is being dialed
		await this.hubRoom?.dialing;
		if (this.peers.get(peer.id) !== peer) return;
		try {
			const fingerprint = await direct.fingerprint();
			const ticket = ticketOf(await peer.rpc.call('meet.ticket', { fingerprint }));
			if (this.peers.get(peer.id) !== peer) return;
			this.state.hub = ticket ? { hub: peer.id, ticket } : undefined;
			this.log('hub.ticket', { hub: this.nameOf(peer.id), ticket: !!ticket });
			await this.save();
		} catch (e) {
			this.log('hub.ticket', { hub: this.nameOf(peer.id), error: e instanceof Error ? e.message : String(e) });
		}
	}

	/** The requests of the meeting point on a signed-in connection: a hub hands out tickets and passes offers on, a
	 * browser hears who else is there and answers offers – only ever between members of the group */
	private handleMeeting(
		handle: (method: string, handler: Handler) => void,
		notice: (method: string, handler: (params: Json, body: Uint8Array) => void) => void,
		peerOf: () => Peer | undefined
	) {
		const { meeting, direct } = this.options;
		const refused = () => new Error('Refused');
		if (meeting) {
			handle('meet.ticket', async (params) => {
				const peer = peerOf();
				const fingerprint = fingerprintOf((params as { fingerprint?: unknown } | null)?.fingerprint);
				if (!peer || !fingerprint || !this.group?.members.has(peer.id)) throw refused();
				peer.meets = true;
				// Asked on a connection not (yet) used: the one used meets too
				const used = this.peers.get(peer.id);
				if (used) used.meets = true;
				this.tellMeeting();
				return { value: (await meeting.ticket(peer.id, fingerprint)) as unknown as Json };
			});
			handle('meet.connect', async (params) => {
				const peer = peerOf();
				const { to, offer } = (params ?? {}) as { to?: unknown; offer?: unknown };
				const target = typeof to === 'string' ? this.peers.get(to) : undefined;
				if (!peer?.meets || !target?.meets || target === peer || typeof offer !== 'string' || offer.length > 20_000) throw refused();
				if (!this.group?.members.has(peer.id) || !this.group.members.has(target.id)) throw refused();
				return { value: await target.rpc.call('meet.offer', { from: peer.id, offer }) };
			});
			notice('meet.pass', (params, body) => {
				const peer = peerOf();
				if (peer) this.passOn(peer, params, body);
			});
		}
		if (direct) {
			handle('meet.online', async (params) => {
				const hub = peerOf();
				if (!hub?.hub) throw refused();
				this.hubVia = hub;
				this.hubPeers = (Array.isArray(params) ? params : []).flatMap((p) => {
					const { id, direct, pass } = (p ?? {}) as { id?: unknown; direct?: unknown; pass?: unknown };
					return typeof id === 'string' ? [{ id, direct: direct === true, pass: pass === true }] : [];
				});
				const now = this.now();
				for (const id of [...this.listedSince.keys()]) if (!this.hubPeers.some((p) => p.id === id)) this.listedSince.delete(id);
				for (const p of this.hubPeers) if (!this.listedSince.has(p.id)) this.listedSince.set(p.id, now);
				clearTimeout(this.graceTimer);
				this.graceTimer = setTimeout(() => this.meetOthers(), RELAYS_GRACE + 500);
				this.meetOthers();
			});
			handle('meet.offer', async (params) => {
				const hub = peerOf();
				const { from, offer } = (params ?? {}) as { from?: unknown; offer?: unknown };
				if (!hub?.hub || typeof from !== 'string' || typeof offer !== 'string' || from === this.identity.id || !this.group?.members.has(from)) throw refused();
				if (this.connectedDirectly(from)) throw new Error('Connected already');
				const { answer, link } = await direct.accept(offer, CALL_WAIT);
				link.then(
					(made) => this.attach(made, 'hub'),
					(e: unknown) => this.notMet(from, e)
				);
				return { value: answer };
			});
			notice('meet.pass', (params, body) => {
				const hub = peerOf();
				if (hub?.hub) this.passReceived(hub, params, body);
			});
		}
	}

	/** Connected to `id` other than through a pass */
	private connectedDirectly(id: string) {
		const peer = this.peers.get(id);
		return !!peer && peer.found !== 'pass';
	}

	/** Connects this device through the hub with those there it has no connection to. Who starts: a device that reached
	 * the hub directly, towards one on the relays, or the smaller ID of two direct ones. Two on the relays meet there –
	 * when they haven't after `RELAYS_GRACE`, the smaller ID opens a pass. A device connected through a pass only is
	 * tried directly again now and then (a direct connection replaces the pass). */
	private meetOthers() {
		const { direct } = this.options;
		const via = this.hubVia;
		if (!direct || !via || this.peers.get(via.id) !== via) return;
		const mine = !!this.hubRoom?.direct;
		for (const other of this.hubPeers) {
			if (other.id === this.identity.id || this.connectedDirectly(other.id) || this.calling.has(other.id) || !this.group?.members.has(other.id)) continue;
			if (!mine && !other.direct) {
				if (this.identity.id < other.id && this.now() - (this.listedSince.get(other.id) ?? this.now()) >= RELAYS_GRACE) this.openPass(other.id);
				continue;
			}
			if (!mine || (other.direct && this.identity.id > other.id)) continue;
			const passed = this.peers.get(other.id)?.found === 'pass';
			if ((this.callFailed.get(other.id) ?? -Infinity) > this.now() - (passed ? CALL_AGAIN_PASSED : CALL_AGAIN)) continue;
			this.calling.add(other.id);
			this.log('meet.call', { peer: this.nameOf(other.id) });
			direct
				.call(async (offer) => String(await via.rpc.call('meet.connect', { to: other.id, offer })), CALL_WAIT)
				.then(
					(link) => {
						this.callFailed.delete(other.id);
						this.attach(link, 'hub');
					},
					(e: unknown) => this.notMet(other.id, e, true)
				)
				.finally(() => this.calling.delete(other.id));
		}
	}

	/** No direct connection came about through the hub; the side that called opens a pass instead (it alone surely
	 * knows: the offer may not have reached the other side) */
	private notMet(id: string, e: unknown, called = false) {
		this.log('meet.failed', { peer: this.nameOf(id), error: e instanceof Error ? e.message : String(e) });
		this.callFailed.set(id, this.now());
		if (this.peers.has(id)) return;
		this.unreachable.add(id);
		this.emit();
		if (called) this.openPass(id);
	}

	/** Sends towards `to` through the hub `via`, for pass `s` */
	private passWire(via: Peer, to: string, s: string) {
		return (type: PassType, body?: Uint8Array, count?: number) => via.rpc.notice('meet.pass', { to, s, t: type, ...(count !== undefined && { n: count }) }, body);
	}

	/** Opens a pass to `id` through the hub (both ends take part, no connection to it yet) */
	private openPass(id: string) {
		const via = this.hubVia;
		if (!this.canPass || !via?.pass || this.peers.get(via.id) !== via || this.peers.has(id)) return;
		if (!this.hubPeers.some((p) => p.id === id && p.pass) || [...this.passEnds.values()].some((p) => p.peer === id)) return;
		const s = crypto.randomUUID();
		const end = new PassEnd(this.passWire(via, id, s));
		this.passEnds.set(s, { end, peer: id, via });
		this.log('pass.open', { peer: this.nameOf(id) });
		end.start().then(
			(link) => this.attachPass(s, link),
			(e: unknown) => {
				this.passEnds.delete(s);
				end.close();
				this.log('pass.failed', { peer: this.nameOf(id), error: e instanceof Error ? e.message : String(e) });
			}
		);
	}

	private attachPass(s: string, link: Link) {
		link.onClose(() => this.passEnds.delete(s));
		this.attach(link, 'pass');
	}

	/** A browser: what the hub passed on for one of its passes, or the opening of a new one */
	private passReceived(hub: Peer, params: Json, body: Uint8Array) {
		const { from, s, t, n } = (params ?? {}) as { from?: unknown; s?: unknown; t?: unknown; n?: unknown };
		if (typeof from !== 'string' || typeof s !== 'string' || !PASS_TYPES.includes(t as PassType)) return;
		const count = typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : undefined;
		const known = this.passEnds.get(s);
		if (t !== 'open') {
			if (known && known.peer === from && known.via === hub) known.end.receive(t as PassType, body, count);
			return;
		}
		const wire = this.passWire(hub, from, s);
		if (known || !this.canPass || from === this.identity.id || !this.group?.members.has(from) || this.connectedDirectly(from)) return void wire('close').catch(() => {});
		const end = new PassEnd(wire);
		this.passEnds.set(s, { end, peer: from, via: hub });
		end.accept(body).then(
			(link) => this.attachPass(s, link),
			() => {
				this.passEnds.delete(s);
				end.close();
			}
		);
	}

	/** The hub: passes a frame of a pass on to its other end – only between signed-in members that take part, with at
	 * most `PASS_HELD` bytes held per pass (an end that sends more than it may loses the pass) */
	private passOn(peer: Peer, params: Json, body: Uint8Array) {
		const { to, s, t, n } = (params ?? {}) as { to?: unknown; s?: unknown; t?: unknown; n?: unknown };
		if (typeof s !== 'string' || s.length > 64 || !PASS_TYPES.includes(t as PassType)) return;
		const forward = (target: Peer, type: PassType, data?: Uint8Array) =>
			target.rpc.notice('meet.pass', { from: peer.id, s, t: type, ...(typeof n === 'number' && { n }) }, data);
		const refuse = () => void peer.rpc.notice('meet.pass', { from: typeof to === 'string' ? to : '', s, t: 'close' }).catch(() => {});
		const member = (id: string) => !!this.group?.members.has(id);
		if (t === 'open') {
			const target = typeof to === 'string' ? this.peers.get(to) : undefined;
			const count = (id: string) => [...this.passes.values()].filter((p) => p.ends.includes(id)).length;
			if (!peer.meets || !peer.pass || !target?.meets || !target.pass || target === peer || !member(peer.id) || !member(target.id)) return refuse();
			if (body.length > PASS_KEY || this.passes.has(s) || count(peer.id) >= MAX_PASSES || count(target.id) >= MAX_PASSES) return refuse();
			this.passes.set(s, { ends: [peer.id, target.id], held: 0 });
			this.log('pass.on', { from: this.nameOf(peer.id), to: this.nameOf(target.id) });
			void forward(target, 'open', body).catch(() => {});
			return;
		}
		const pass = this.passes.get(s);
		// A pass that is gone (or never was this device's): its end hears so
		if (!pass || !pass.ends.includes(peer.id)) return t === 'close' ? undefined : refuse();
		const target = this.peers.get(pass.ends[0] === peer.id ? pass.ends[1] : pass.ends[0]);
		if (t === 'close' || !target || (t === 'accept' && body.length > PASS_KEY) || pass.held + body.length > PASS_HELD) {
			this.passes.delete(s);
			if (target) void forward(target, 'close').catch(() => {});
			if (t !== 'close') refuse();
			return;
		}
		pass.held += body.length;
		const done = () => void (pass.held -= body.length);
		forward(target, t as PassType, body).then(done, done);
	}

	/** A connection went: the passes through it end (the hub tells the other ends) */
	private endPasses(peer: Peer) {
		for (const p of this.passEnds.values()) if (p.via === peer) p.end.close();
		for (const [s, pass] of this.passes) {
			if (!pass.ends.includes(peer.id)) continue;
			this.passes.delete(s);
			const other = this.peers.get(pass.ends[0] === peer.id ? pass.ends[1] : pass.ends[0]);
			void other?.rpc.notice('meet.pass', { from: peer.id, s, t: 'close' }).catch(() => {});
		}
	}

	/** The hub tells every device that meets through it who else does (shortly after a change, once for several) */
	private tellMeeting() {
		if (!this.options.meeting) return;
		clearTimeout(this.tellTimer);
		this.tellTimer = setTimeout(() => {
			const meeting = [...this.peers.values()].filter((peer) => peer.meets);
			for (const peer of meeting) {
				const others = meeting.filter((other) => other !== peer).map((other) => ({ id: other.id, direct: other.found === 'ticket', pass: !!other.pass }));
				peer.rpc.call('meet.online', others).catch(() => {});
			}
		}, 300);
	}

	/** The hub waits only for members seen within `MEET_FOR` */
	private keepWaiting() {
		const { meeting } = this.options;
		if (!meeting) return;
		const since = this.now() - MEET_FOR;
		const members = [...(this.group?.members.keys() ?? [])];
		meeting.keep(new Set(members.filter((id) => id !== this.identity.id && (this.peers.has(id) || (this.state.devices[id]?.lastSeen ?? 0) > since))));
	}

	/** This device drives the sync with `peer` (the smaller ID drives) */
	private drives(peer: string) {
		return this.identity.id < peer;
	}

	private scheduleAll(delay: number) {
		for (const peer of this.peers.values()) if (this.drives(peer.id)) this.schedule(peer, delay);
	}

	private scheduleById(id: string, delay: number) {
		const peer = this.peers.get(id);
		if (peer && this.drives(id)) this.schedule(peer, delay);
	}

	private schedule(peer: Peer, delay: number) {
		clearTimeout(peer.timer);
		peer.timer = setTimeout(() => {
			if (peer.running) peer.again = true;
			else void this.syncWith(peer);
		}, delay);
	}

	private async limit() {
		return this.options.holdLarge ? askAboveOf(this.options.tree) : null;
	}

	private async free() {
		return (await this.options.freeSpace?.().catch(() => null)) ?? null;
	}

	private async syncWith(peer: Peer) {
		if (this.peers.get(peer.id) !== peer) return;
		// Nothing moves before the user chose the folders (after joining)
		if (this.state.setupPending) return;
		peer.running = true;
		let result: DriveResult | null = null;
		let began = 0;
		try {
			const info = this.state.devices[peer.id];
			const base = await this.options.store.loadBase(peer.id);
			const names = (id: string) => this.group?.members.get(id)?.name ?? '';
			const allow = this.deletesAllowed();
			this.log('session.start', { peer: this.nameOf(peer.id), base: base.size, theirScope: info?.scope ?? [] });
			began = Date.now();
			result = await drive(peer.rpc, {
				tree: this.options.tree,
				gate: this.gate,
				who: this.nameOf(peer.id),
				scope: { mine: this.state.scope, theirs: info?.scope ?? [] },
				base,
				saveBase: (b) => this.options.store.saveBase(peer.id, b),
				ledger: this.keeper,
				conflictLabel: (side) => this.options.conflictLabel(names(side === 'mine' ? this.identity.id : peer.id)),
				onTheirScope: (scope) => {
					const known = this.state.devices[peer.id];
					if (known) known.scope = scope;
				},
				allowDeletes: allow,
				holdLarge: { limit: await this.limit(), free: await this.free(), allowed: [...this.allowedFolders] },
				onWrite: (path) => this.ownWrite(path),
				onProgress: (done, total) => {
					peer.syncing = { done, total };
					this.emit();
				},
				log: (event, data) => this.log(event, { ...data, peer: this.nameOf(peer.id) })
			});
			if (result.busy) {
				this.log('session.busy', { peer: this.nameOf(peer.id) });
				this.schedule(peer, 2000 + Math.random() * 2000);
				return;
			}
			if (result.setup) {
				this.log('session.setup', { peer: this.nameOf(peer.id) });
				return;
			}
			this.setPending(peer.id, result.pendingDeletes);
			this.setPendingFolders(peer.id, result.heldFolders);
			this.failed = result.failed;
			if (result.conflicts.length) this.options.onEvent?.({ type: 'conflicts', paths: result.conflicts });
			if (!result.failed && !result.pendingDeletes && !result.skipped && !result.heldFolders.length && !result.theirHeldFolders?.length) {
				const theirs = (await peer.rpc.call('knowledge', { ...this.knowledge(), syncedWith: peer.id } as unknown as Json)) as unknown as Knowledge;
				await this.takeKnowledge(peer.id, theirs, true);
			}
		} catch (e) {
			console.warn('[P2P] sync failed', e);
			this.log('session.error', { peer: this.nameOf(peer.id), error: e instanceof Error ? e.message : String(e) });
		} finally {
			if (began && !result?.busy && !result?.setup) this.log('session.end', { peer: this.nameOf(peer.id), ms: Date.now() - began });
			peer.running = false;
			peer.syncing = null;
			this.emit();
			// Conflict copies are new files: one more run brings them over; skipped steps (changed meanwhile) as well
			if (peer.again || result?.conflicts.length || result?.skipped) {
				peer.again = false;
				this.schedule(peer, result?.skipped ? 2000 : 500);
			}
		}
	}

	// --- Member log ---

	private async addOp(body: Op['body']) {
		const op = await createOp(this.identity, heads(this.state.ops), body, this.now());
		this.log('members.add', { type: body.type, ...('device' in body ? { device: this.nameOf(body.device) } : {}), ...('name' in body ? { name: body.name } : {}) });
		const ops = [...this.state.ops, op];
		// Leaving: the others must hear it (and get the new room secret) before the connections go
		if (body.type === 'remove' && body.device === this.identity.id) {
			await Promise.race([this.announce(ops), new Promise((r) => setTimeout(r, LEAVE_WAIT))]);
		}
		await this.setOps(ops);
		void this.announce(this.state.ops);
		await this.connect();
	}

	/** The member log for a signed-in device; the room secrets only for one that is a member by `ops` */
	private membersMessage(ops = this.state.ops, member = true): Json {
		return { ops, rooms: member ? (this.state.rooms ?? {}) : {} } as unknown as Json;
	}

	/** Sends the log to every connected device – a device it removes gets the entry, but no room secret */
	private announce(ops: Op[]) {
		const members = resolve(ops, this.state.rooms)?.members;
		return Promise.all([...this.peers.values()].map((peer) => peer.rpc.call('members', this.membersMessage(ops, !!members?.has(peer.id))).catch(() => {})));
	}

	private async mergeMembers(ops: Op[], rooms: Record<string, string> = {}) {
		const merged = mergeOps(this.state.ops, ops);
		// Secrets count only for removals of the log, checked against their hash
		const known = await knownRooms(merged, { ...rooms, ...this.state.rooms });
		const learned = Object.keys(known).length !== Object.keys(this.state.rooms ?? {}).length;
		if (merged.length === this.state.ops.length && !learned) return;
		if (learned) this.state.rooms = known;
		const roomBefore = this.group?.room;
		const had = new Set(this.state.ops.map((op) => op.id));
		this.log('members.merged', { new: ops.filter((op) => !had.has(op.id)).map((op) => `${op.body.type} by ${this.nameOf(op.author)}`), learnedRoom: learned });
		await this.setOps(merged);
		for (const id of new Set([...this.peers.keys(), ...this.spares.keys()])) if (!this.group?.members.has(id)) this.closeDevice(id);
		if (this.group?.room !== roomBefore || !this.group?.members.has(this.identity.id)) await this.connect();
	}

	private async setOps(ops: Op[]) {
		this.state.ops = ops;
		this.group = resolve(ops, this.state.rooms);
		if (this.group?.removed.has(this.identity.id)) {
			this.log('members.selfRemoved');
			this.state.removed = true;
			this.leaveDevices();
		}
		this.keepWaiting();
		this.touchSelf();
		await this.save();
		this.emit();
	}

	// --- What devices know ---

	private knowledge(): Knowledge {
		return { log: this.state.log, vector: this.state.vector, scope: this.state.scope, devices: this.state.devices, live: true, ...(this.options.meeting && { meet: true }), ...(this.canPass && { pass: true }) };
	}

	/** Merges what another device knows; `synced`: right after a sync without failures with it */
	private async takeKnowledge(peer: string, theirs: Knowledge, synced: boolean) {
		const now = this.now();
		const connected = this.peers.get(peer);
		if (connected) {
			connected.live = !!theirs.live;
			connected.hub = !!theirs.meet;
			connected.pass = !!theirs.pass;
		}
		const log = mergeLogs(this.state.log, theirs.log ?? []);
		this.state.log = log;
		this.state.devices = mergeDevices(this.state.devices, theirs.devices ?? {}, peer);
		const info = this.state.devices[peer] ?? { lastSeen: 0, lastSync: 0, scope: [], vector: {} };
		this.state.devices[peer] = { lastSeen: now, lastSync: info.lastSync, scope: theirs.scope ?? [], vector: theirs.vector ?? {} };
		if (synced) {
			const theirVector = theirs.vector ?? {};
			const theirScope = theirs.scope ?? [];
			const before = this.state.vector;
			this.state.vector = advance(this.state.vector, this.state.scope, theirVector, theirScope, log);
			this.log('knowledge.synced', { peer: this.nameOf(peer), before, after: this.state.vector, theirs: theirVector });
			// The partner takes over our numbers the same way; compute its result here too, so both sides know it
			this.state.devices[peer].vector = advance(theirVector, theirScope, this.state.vector, this.state.scope, log);
			this.state.devices[peer].lastSync = now;
			this.markSynced(now);
		}
		this.touchSelf();
		await this.save();
		this.emit();
	}

	private markSynced(now: number) {
		this.touchSelf();
		this.state.devices[this.identity.id].lastSync = now;
	}

	private touchSelf() {
		if (!this.identity) return;
		const info = this.state.devices[this.identity.id] ?? { lastSeen: 0, lastSync: 0, scope: [], vector: {} };
		this.state.devices[this.identity.id] = { lastSeen: this.now(), lastSync: info.lastSync, scope: this.state.scope, vector: this.state.vector };
	}

	private ownWrite(path: string) {
		this.ownWrites.set(path, this.now() + OWN_WRITE_FOR);
		if (this.ownWrites.size > 5000) {
			const now = this.now();
			for (const [p, until] of this.ownWrites) if (until < now) this.ownWrites.delete(p);
		}
	}

	/** Sizes of the subfolders of `folder` (for choosing folders): a file directly in it is no subfolder – it was shown
	 * as one, and leaving it out would have excluded a file. A package counts like a file (`scopeFolder`) */
	async folderSizes(folder: string): Promise<Record<string, number>> {
		const sizes: Record<string, number> = {};
		const prefix = folder === '/' ? '/' : folder + '/';
		for (const [path, state] of await this.options.tree.scan()) {
			if (!path.startsWith(prefix) || path === folder) continue;
			const rest = path.slice(prefix.length);
			const slash = rest.indexOf('/');
			const name = slash < 0 ? rest : rest.slice(0, slash);
			if (isPackage(name, 'directory')) continue;
			const child = prefix + name;
			if (slash < 0) {
				// The subfolder itself (also an empty one); a file here belongs to no subfolder
				if (state.kind === 'directory') sizes[child] ??= 0;
				continue;
			}
			if (state.kind === 'file') sizes[child] = (sizes[child] ?? 0) + state.size;
		}
		return sizes;
	}

	/** How the connections to the other devices run (diagnostics) */
	async connectionStats(): Promise<{ id: string; name: string; connection: string; rtt: number | null; found: Found }[]> {
		return Promise.all(
			[...this.peers.values()].map(async (peer) => {
				const stats = (await peer.link.stats?.().catch(() => null)) ?? { type: 'unknown', rtt: null };
				return { id: peer.id, name: this.group?.members.get(peer.id)?.name ?? '', connection: stats.type, rtt: stats.rtt, found: peer.found };
			})
		);
	}

	/** Write sessions of live requests: their pieces go to the device that opened them */
	private liveSessions = new Map<string, Peer>();
	/** Live requests waiting for a device to connect, woken on every change */
	private connectWaiters = new Set<() => void>();

	/**
	 * A live request (`live.ts`) to a connected device that has the path (not excluded there), trying the next one
	 * if a connection fails; `offline` when none can answer.
	 */
	async live(method: string, params: Json, upload?: Uint8Array): Promise<{ value: Json; bytes?: Uint8Array }> {
		const p = (params ?? {}) as { path?: string; from?: string; id?: string };
		const session = typeof params === 'string' ? params : p.id;
		if (session && method !== 'live.open') {
			const peer = this.liveSessions.get(session);
			if (!peer || this.peers.get(peer.id) !== peer) throw new FilesError('offline', '/');
			if (method !== 'live.chunk') this.liveSessions.delete(session);
			return rpcLiveCall(peer.rpc)(method, params, upload);
		}
		const path = p.path ?? p.from ?? '/';
		const candidates = await this.liveCandidates(path);
		let last: unknown = null;
		for (const peer of candidates) {
			try {
				const result = await rpcLiveCall(peer.rpc)(method, params, upload);
				if (method === 'live.open') this.liveSessions.set(result.value as string, peer);
				return result;
			} catch (e) {
				// Answers of the device (missing file, not allowed …) count; only a lost connection tries the next one
				if (e instanceof RemoteError) throw e;
				last = e;
			}
		}
		if (last) console.warn('[P2P] live request failed', last);
		throw new FilesError('offline', path);
	}

	/**
	 * Connected devices that answer live requests for `path`; while none is connected but a device of the group has
	 * the path, waits up to `LIVE_CONNECT_WAIT` for one (connections are made anew after every page load)
	 */
	private async liveCandidates(path: string): Promise<Peer[]> {
		const connected = () => [...this.peers.values()].filter((peer) => peer.live && inScope(path, this.state.devices[peer.id]?.scope ?? []));
		let found = connected();
		if (found.length || !this.holdersOf(path).length) return found;
		const deadline = Date.now() + LIVE_CONNECT_WAIT;
		while (!found.length && Date.now() < deadline) {
			await new Promise<void>((resolve) => {
				const wake = () => (clearTimeout(timer), this.connectWaiters.delete(wake), resolve());
				const timer = setTimeout(wake, deadline - Date.now());
				this.connectWaiters.add(wake);
			});
			found = connected();
		}
		return found;
	}

	/** Devices that have `path` (for the message when none is connected) */
	holdersOf(path: string): string[] {
		return Object.entries(this.state.devices)
			.filter(([id, info]) => id !== this.identity.id && this.group?.members.has(id) && inScope(path, info.scope ?? []))
			.map(([id]) => this.nameOf(id));
	}

	/** Sizes of the subfolders of `folder` on every connected device (for choosing folders) */
	async remoteSizes(folder: string): Promise<Record<string, Record<string, number>>> {
		const out: Record<string, Record<string, number>> = {};
		await Promise.all(
			// A device that doesn't answer in time is left out: choosing folders must never wait for it (it did, forever)
			[...this.peers.values()].map(async (peer) => {
				let timer: ReturnType<typeof setTimeout> | undefined;
				const late = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), SIZES_WAIT)));
				const sizes = await Promise.race([peer.rpc.call('sizes', folder).catch(() => null), late]);
				clearTimeout(timer);
				if (sizes) out[peer.id] = sizes as Record<string, number>;
			})
		);
		out[this.identity.id] = await this.folderSizes(folder);
		return out;
	}

	private save() {
		// Stopped (another tab leads now and has read the state): nothing of this one's is written any more
		if (this.stopped) return this.saving;
		const snapshot = structuredClone(this.state);
		this.saving = this.saving.then(() => this.options.store.save(snapshot)).catch((e) => console.error('[P2P]', e));
		return this.saving;
	}

	// --- View ---

	view(): P2pView {
		const group = this.group;
		if (!this.identity || !this.state) return OFF_VIEW;
		if (this.state.removed) return { ...this.view0(), state: 'removed' };
		if (!group) return this.view0();
		const mine = { vector: this.state.vector, scope: this.state.scope };
		const devices: DeviceView[] = [...group.members].map(([id, member]) => {
			const info = this.state.devices[id];
			const self = id === this.identity.id;
			const peer = this.peers.get(id);
			return {
				id,
				name: member.name,
				self,
				online: self || !!peer,
				unreachable: !peer && this.unreachable.has(id),
				throughHub: peer?.found === 'pass',
				outdated: this.outdated.has(id),
				newer: this.newer.has(id),
				syncing: peer?.syncing ?? null,
				lastSync: info?.lastSync ?? 0,
				lastSeen: info?.lastSeen ?? 0,
				via: info?.via ? (group.members.get(info.via)?.name ?? null) : null,
				missing: self || !info ? null : staleness(info, this.state.log, mine),
				scope: info?.scope ?? []
			};
		});
		devices.sort((a, b) => Number(b.self) - Number(a.self) || a.name.localeCompare(b.name));
		return {
			...this.view0(),
			state: 'online',
			self: { id: this.identity.id, name: group.members.get(this.identity.id)?.name ?? '' },
			devices,
			behind: devices.some((d) => d.missing?.ahead),
			localBlocked: this.localBlocked,
			localAddress: this.localFailures.length ? (this.localAddress ?? this.hubAddress()) : undefined
		};
	}

	private view0(): P2pView {
		const invite = this.state.invites.filter((i) => i.expires > this.now()).at(-1) ?? null;
		return {
			state: 'off',
			self: null,
			devices: [],
			invite,
			scope: this.state.scope,
			pendingDeletes: [...this.pendingDeletes.values()].reduce((sum, n) => sum + n, 0),
			pendingFolders: mergeHeld([...this.pendingFolders.values()].flat()),
			setup: !!this.state.setupPending,
			failed: this.failed,
			lastSync: this.state.devices[this.identity.id]?.lastSync ?? 0,
			behind: false,
			live: [...this.sessions].flatMap(([id, list]) => {
				const end = this.ends.get(id);
				if (!end?.open) return [];
				return list.flatMap((s) => {
					const path = this.hostPath(end, s.path);
					return path ? [{ end: id, peer: end.peer.name, kind: s.kind, path, title: s.title }] : [];
				});
			}),
			shares: this.shares().map((share) => ({
				id: share.id,
				folder: share.folder,
				mode: share.mode,
				code: share.code,
				...(share.single && { single: true as const }),
				...(share.expires !== undefined && { expires: share.expires }),
				connected: (this.guests.get(share.id)?.size ?? 0) > 0,
				used: !!share.used
			}))
		};
	}

	private emit() {
		for (const wake of [...this.connectWaiters]) wake();
		this.options.onChange?.(this.view());
	}
}

/** One entry per folder (the largest amount any device would send) */
function mergeHeld(folders: HeldFolder[]): HeldFolder[] {
	const byPath = new Map<string, HeldFolder>();
	for (const f of folders) {
		const known = byPath.get(f.path);
		if (!known || f.bytes > known.bytes) byPath.set(f.path, { ...f, full: f.full || !!known?.full });
	}
	return [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
}

export interface Knowledge {
	log: Change[];
	vector: Vector;
	scope: string[];
	devices: Record<string, DeviceInfo>;
	/** Set when sent right after a sync with the receiver */
	syncedWith?: string;
	/** Answers live requests: folders another device doesn't sync can be opened from it */
	live?: boolean;
	/** A hub that meets devices (`meet.ts`): it hands out tickets and connects devices with each other */
	meet?: boolean;
	/** Takes part in passes through the hub (`pass.ts`) */
	pass?: boolean;
}
