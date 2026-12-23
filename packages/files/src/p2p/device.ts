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
import type { LogFn } from '../sync/log.js';
import type { HeldFolder } from '../sync/plan.js';
import { unchanged } from '../sync/tree.js';
import { askAboveOf, profileNameOf } from '../settings.js';
import { createOp, heads, knownKeys, knownRooms, mergeOps, resolve, roomHashOf, verifyOps, type Group, type Op } from './members.js';
import { meetingRoom } from './meeting.js';
import { uniqueDeviceName } from './names.js';
import type { Network, NetworkRoom, NetworkState } from './network.js';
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
// everybody knows. Independent of the UI and of the network (the app passes the meeting point, `meeting.ts`; the specs
// one in memory).

/** Old rooms are visited this long after a removal, so devices that were offline learn about it */
const OLD_ROOMS_FOR = 30 * 24 * 60 * 60 * 1000;
const HELLO_TIMEOUT = 10_000;
/** Choosing folders waits this long for another device's sizes */
const SIZES_WAIT = 10_000;
/** A device leaving its group waits this long for the others to take note */
const LEAVE_WAIT = 2000;
const INTERVAL = 60_000;
/** Paths a session wrote are no local changes for this long */
const OWN_WRITE_FOR = 10_000;
/** A confirmation of held deletions counts for the sessions within this time (on both devices of a session) */
const ALLOW_DELETES_FOR = 60_000;
/**
 * A live request waits this long for a device that has the path to connect (right after a page load the connections
 * are still being made) before it fails with `offline`
 */
const LIVE_CONNECT_WAIT = 15_000;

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
	/** The network of a hub that is a meeting point (`place.ts`), with the access key its owner gave; without it
	 * every place is `network` (specs with one meeting point) */
	networkAt?: (host: string, key?: string) => Network;
	/** This device is a meeting point itself (a hub): it says which rooms are open there – its own and those the
	 * devices signed in at it ask for (`meet.open`) */
	doors?: { hold(holder: unknown, rooms: string[]): void; release(holder: unknown): void };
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
	/** Bytes a file arriving from another device may have at most right now (the hub: what its disk has left) */
	roomLeft?: () => Promise<number | null>;
	/** Large new folders arriving here wait for confirmation (suite setting `sync.askAbove`). Off where nobody could
	 * confirm them (the hub) */
	holdLarge?: boolean;
}

/** Connections beside the main one, each a way of its own into the room (`meeting.ts`), so nothing large holds up
 * what is small and live: `files` carries the sync sessions, `folders` the live requests on folders of another
 * device. Opened when first needed, left again after `LANE_IDLE` without use. */
type Lane = 'files' | 'folders';
const LANES: readonly string[] = ['files', 'folders'] satisfies Lane[];
const LANE_WAIT = 15_000;
const LANE_IDLE = 5 * 60_000;

interface Peer {
	id: string;
	rpc: Rpc;
	link: Link;
	/** The room it was met in: its other connections are made there too */
	room: string;
	/** Where it was met (`spotOf`) */
	spot: string;
	/** It is a meeting point (a hub): rooms of pairing and shares are opened at it */
	meet?: boolean;
	/** Its connections beside the main one, signed in like it */
	lanes: Map<Lane, Rpc>;
	syncing: { done: number; total: number } | null;
	timer?: ReturnType<typeof setTimeout>;
	running?: boolean;
	again?: boolean;
	/** Answers live requests (`live.ts`) */
	live?: boolean;
	/** Which of several connections to the same device is used: 1 – met in the group's current room, 0 – in a replaced one */
	rank: number;
	/** Binds the device's live end to this connection (once it is the one used) */
	bindEnd?: () => void;
}

// Devices meet more than once (the current room and the replaced ones of the last 30 days): one connection per device
// is used, the same on both sides – the current room's first. A new connection takes over only once signed in and
// ranked at least as high (the same rank: the other side came back); the others stay open as spares – closed, their
// room would meet the device again – and one of them takes over when the used one goes.

export class Device {
	identity!: Identity;
	state!: P2pState;
	group: Group | null = null;
	private peers = new Map<string, Peer>();
	/** Signed-in connections to a device besides the one used (`Peer.rank`) */
	private spares = new Map<string, Peer[]>();
	private unreachable = new Set<string>();
	/** Which device a peer of a room is (known once it signed in), to name it when it can't be reached */
	private met = new Map<string, string>();
	/** Whether the meeting point is reached (`Network.onState`) */
	private meetingState: NetworkState = { state: 'connected' };
	private offState?: () => void;
	private outdated = new Set<string>();
	/** Devices with a newer protocol version (this one needs the update) */
	private newer = new Set<string>();
	private rooms = new Map<string, NetworkRoom>();
	private pairRooms = new Map<string, NetworkRoom>();
	/** Of them those of a hub's setup key: entered at the hub, not where the devices meet */
	private setupRooms = new Set<string>();
	/** Rooms of guest shares and the guests connected to each */
	private shareRooms = new Map<string, NetworkRoom>();
	private guests = new Map<string, Map<Rpc, string>>();
	/** Live channels per connection (`live-ends.ts`), and the live sessions the other ends told */
	private ends = new Map<string, Rebindable>();
	private endListeners = new Set<(end: LiveEnd) => void>();
	private sessions = new Map<string, LiveSession[]>();
	/** Word codes handing a share's key over (share id → its room and when it runs out); kept in memory only */
	private wordRooms = new Map<string, { room: NetworkRoom; expires: number }>();
	private gate = new Gate();
	private ownWrites = new Map<string, number>();
	/** Changed paths a session wrote a moment ago: whether they changed since is looked up (`changedSince`) */
	private doubtful = new Set<string>();
	private looking = false;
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

	/** The secrets of the group's rooms this device is in */
	private roomSecrets = new Map<string, string>();
	/** The ways beside the main one this device has open in a room, by room and lane */
	private laneRooms = new Map<string, { room: NetworkRoom; used: number; spot: string }>();
	/** Rooms of pairing, shares and words at a hub that lets nobody in unasked: it is told to open them */
	private opened = new Set<{ name: string; spot: string; open(): void }>();
	/** The rooms this device is in, when it is a meeting point itself (`DeviceOptions.doors`) */
	private own = new Set<{ name: string }>();
	/** Where the rooms were entered last (`connect`) */
	private spotNow = '';
	private stateOf?: Network;
	private laneWaiters = new Set<() => void>();

	constructor(private options: DeviceOptions) {}

	private log: LogFn = (event, data) => this.options.log?.(event, data);

	/** Short name of a device for the log */
	private nameOf(id: string) {
		return `${this.group?.members.get(id)?.name ?? this.group?.removed.get(id)?.name ?? '?'} (${id.slice(0, 6)})`;
	}

	/** Enters a room – never once stopped (a start still running when another tab took the lead must not leave a
	 * device behind that answers in rooms) */
	private enter(id: string, secret: string, lane?: Lane, place: Place = this.place()): NetworkRoom {
		if (this.stopped) return { onLink() {}, leave() {} };
		const room = this.networkOf(place).join(id, secret, lane);
		const doors = this.options.doors;
		if (!doors) return room;
		// A meeting point keeps the rooms its own device is in open
		const entry = { name: '' };
		const hold = () => doors.hold(this, [...this.own].map((e) => e.name).filter(Boolean));
		this.own.add(entry);
		void meetingRoom(id, secret).then((name) => ((entry.name = name), this.own.has(entry) && hold()));
		return { ...room, leave: () => (this.own.delete(entry), hold(), room.leave()) };
	}

	/** Enters a room of pairing, a share or words. A locked hub must open it first (`meet.open`): the room is
	 * entered once the hub said so – before, it would only turn this device away. One a friend gave the key to
	 * opens it for the key. */
	private enterOpen(id: string, secret: string, place: Place = this.place()): NetworkRoom {
		if (place.host === null || place.key || this.stopped) return this.enter(id, secret, undefined, place);
		const handlers: Parameters<NetworkRoom['onLink']>[0][] = [];
		let room: NetworkRoom | undefined;
		const entry = {
			name: '',
			spot: spotOf(place),
			open: () => {
				if (!this.opened.has(entry)) return;
				if (room) return room.retry?.();
				room = this.enter(id, secret, undefined, place);
				for (const handler of handlers) room.onLink(handler);
			}
		};
		this.opened.add(entry);
		void meetingRoom(id, secret).then((name) => ((entry.name = name), this.opened.has(entry) && this.tellRooms()));
		return {
			onLink: (handler) => (room ? room.onLink(handler) : void handlers.push(handler)),
			leave: () => (this.opened.delete(entry), this.tellRooms(), room?.leave())
		};
	}

	/** Tells the hubs among the connected devices which rooms to keep open for this one, then enters them */
	private tellRooms() {
		for (const peer of this.peers.values()) {
			if (!peer.meet) continue;
			const mine = [...this.opened].filter((entry) => entry.name && entry.spot === peer.spot);
			peer.rpc.call('meet.open', { rooms: mine.map((entry) => entry.name) }).then(
				() => mine.forEach((entry) => entry.open()),
				() => {}
			);
		}
	}

	// --- Where the devices meet (`place.ts`) ---

	/** Where this device's group meets now; the site without a group */
	private place(): Place {
		return placeOf(this.group, this.state.placeKeys);
	}

	private networkOf(place: Place): Network {
		return (place.host !== null && this.options.networkAt?.(place.host, place.key)) || this.options.network;
	}

	/** The state of the meeting point shown is that of the place the devices meet at */
	private watchState() {
		const network = this.networkOf(this.place());
		if (network === this.stateOf) return;
		this.offState?.();
		this.stateOf = network;
		this.meetingState = { state: 'connected' };
		this.offState = network.onState?.((state) => {
			if (state.state !== this.meetingState.state) this.log('network.state', { ...state });
			this.meetingState = state;
			this.emit();
		});
	}

	/** Makes a hub where the devices meet from now on (`null`: the site again); `key`: the access key of a hub whose
	 * owner shares it. The devices connected now hear it before this one goes there; the others at the place of
	 * before, visited for 30 days. */
	async setPlace(host: string | null, key?: string) {
		if (!this.group) throw new Error('No group');
		await this.addOp({ type: 'place', host, ...(this.group.members.size === 1 && { alone: true as const }) }, (op) => {
			if (host !== null && key) this.state.placeKeys = { ...this.state.placeKeys, [op.id]: key };
		});
	}

	/** Takes in a hub that waits with its setup key at `host` (its own meeting point) and makes it where the devices
	 * meet; resolves once it joined */
	async adoptHub(host: string, code: string, timeout = 60_000): Promise<void> {
		if (!this.group) throw new Error('No group');
		const invite = { code, expires: this.now() + Math.max(timeout, 60_000), hub: host };
		this.state.invites = [...this.state.invites.filter((i) => i.code !== code), invite];
		await this.save();
		await this.listenForPairing(code, { host });
		const end = Date.now() + timeout;
		while (this.state.invites.includes(invite) || this.group?.place !== host) {
			if (Date.now() > end || this.stopped) {
				this.state.invites = this.state.invites.filter((i) => i !== invite);
				this.pairRooms.get(code)?.leave();
				this.pairRooms.delete(code);
				await this.save();
				throw new Error('timeout');
			}
			await new Promise((r) => setTimeout(r, 100));
		}
	}

	// --- Connections beside the main one ---

	/** Enters `lane` of a room of the group (`false`: not a room of this device) and notes its use */
	private enterLane(roomId: string, lane: Lane): boolean {
		const key = `${roomId}\n${lane}`;
		const open = this.laneRooms.get(key);
		if (open) {
			open.used = this.now();
			return true;
		}
		const secret = this.roomSecrets.get(roomId);
		if (secret === undefined || this.stopped) return false;
		const room = this.enter(roomId, secret, lane);
		const spot = spotOf(this.place());
		room.onLink((link) => this.attachLane(link, lane, key, roomId, spot));
		this.laneRooms.set(key, { room, used: this.now(), spot });
		return true;
	}

	/** The connection for `lane` to a device, opened on both sides when it isn't there yet */
	private async lane(peer: Peer, lane: Lane): Promise<Rpc> {
		const gone = () => this.peers.get(peer.id) !== peer;
		if (gone() || !this.enterLane(peer.room, lane)) throw new Error('Connection closed');
		if (peer.lanes.has(lane)) return peer.lanes.get(lane)!;
		await peer.rpc.call('lane.open', { lane, room: peer.room });
		if (!(await this.laneWait(() => gone() || peer.lanes.has(lane))) || gone()) throw new Error('Connection closed');
		return peer.lanes.get(lane)!;
	}

	/** Waits until `done` holds (looked at whenever connections change); `false` after `LANE_WAIT` */
	private async laneWait(done: () => boolean): Promise<boolean> {
		const end = Date.now() + LANE_WAIT;
		while (!done()) {
			const left = end - Date.now();
			if (left <= 0) return false;
			await new Promise<void>((resolve) => {
				const wake = () => {
					clearTimeout(timer);
					this.laneWaiters.delete(wake);
					resolve();
				};
				const timer = setTimeout(wake, left);
				this.laneWaiters.add(wake);
			});
		}
		return true;
	}

	private wakeLanes() {
		[...this.laneWaiters].forEach((wake) => wake());
	}

	/** A device connected in a lane: it signs in as on the main connection, and counts only for a device that is
	 * signed in there – what the lane carries is answered for nobody else. It belongs to the main connection of its own
	 * room, used or spare: devices meet in several rooms, and lanes of two rooms on one connection would close each
	 * other over and over */
	private attachLane(link: Link, lane: Lane, key: string, roomId: string, spot: string) {
		const rpc = new Rpc(link);
		let peer: Peer | undefined;
		let verified!: (ok: boolean) => void;
		const signedIn = new Promise<boolean>((resolve) => (verified = resolve));
		const handle = (method: string, handler: Handler) =>
			rpc.handle(method, async (params, upload) => {
				if (!(await signedIn) || !peer || this.peers.get(peer.id) !== peer || this.state.removed) throw new Error('Not signed in');
				const open = this.laneRooms.get(key);
				if (open) open.used = this.now();
				return handler(params, upload);
			});
		rpc.handle('hello', async (params) => {
			const answer = await answerHello(this.identity, this.state.ops, (params as { nonce: string }).nonce, link.fingerprints());
			return { value: answer as unknown as Json };
		});
		link.onClose(lane === 'files' ? this.serveSessions(handle, () => peer?.id ?? null) : this.serveFolders(handle));
		let closed = false;
		link.onClose(() => (closed = true));
		const timer = setTimeout(() => (verified(false), rpc.close()), HELLO_TIMEOUT);
		const myNonce = nonce();
		rpc
			.call('hello', { nonce: myNonce })
			.then(async (reply) => {
				const answer = reply as unknown as HelloAnswer;
				const check = await checkHello(answer, myNonce, link.fingerprints(), this.state.ops);
				clearTimeout(timer);
				// Not a device of the group: left idle, so the room doesn't meet it anew
				if (!check.ok || !this.group?.members.has(answer.id)) {
					verified(false);
					return rpc.drop();
				}
				// Its main connection may still be signing in on this side
				const main = () => [this.peers.get(answer.id), ...(this.spares.get(answer.id) ?? []).toReversed()].find((p) => p?.room === roomId && p.spot === spot);
				await this.laneWait(() => closed || !!main());
				const owner = main();
				// Gone while it waited: nothing may start on it any more
				if (!owner || closed) {
					verified(false);
					return rpc.close();
				}
				owner.lanes.get(lane)?.close();
				owner.lanes.set(lane, rpc);
				peer = owner;
				link.onClose(() => owner.lanes.get(lane) === rpc && owner.lanes.delete(lane));
				verified(true);
				this.log('lane.open', { peer: this.nameOf(owner.id), lane });
				this.wakeLanes();
			})
			.catch(() => (verified(false), rpc.close()));
	}

	private closeLanes(peer: Peer) {
		for (const rpc of peer.lanes.values()) rpc.close();
		peer.lanes.clear();
		this.wakeLanes();
	}

	/** Lanes nobody used for a while are left (their connections end; the next use opens them again) */
	private leaveIdleLanes() {
		const busy = this.gate.busy || [...this.peers.values()].some((peer) => peer.running);
		for (const [key, open] of this.laneRooms) {
			const gone = !this.roomSecrets.has(key.split('\n')[0]) || open.spot !== spotOf(this.place());
			if (!gone && (open.used > this.now() - LANE_IDLE || (busy && key.endsWith('\nfiles')))) continue;
			open.room.leave();
			this.laneRooms.delete(key);
		}
	}

	/** Answers the sync sessions of the device `who` names (`session.ts`); returns how to end it */
	private serveSessions(handle: (method: string, handler: Handler) => void, who: () => string | null): () => void {
		return serve(
			{ handle },
			{
				tree: this.options.tree,
				gate: this.gate,
				who: () => (who() ? this.nameOf(who()!) : '?'),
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
					const id = who();
					if (!id) return;
					this.setPending(id, summary.pendingDeletes);
					this.setPendingFolders(id, summary.heldFolders ?? []);
					this.emit();
				},
				log: (event, data) => this.log(event, { ...data, from: who() ? this.nameOf(who()!) : '?' })
			}
		);
	}

	/** Answers live requests on folders the other device doesn't sync: only what this device has, never the trash
	 * or files still arriving */
	private serveFolders(handle: (method: string, handler: Handler) => void): () => void {
		return serveLive(handle, {
			tree: this.options.tree,
			resolve: (path) => (inScope(path, this.state.scope) && !inTrash(path) ? path : null),
			trash: (path) => trashInTree(this.options.tree, path, this.now()),
			untrash: (ref) => untrashInTree(this.options.tree, ref)
		});
	}

	private now() {
		return this.options.now?.() ?? Date.now();
	}

	async start() {
		this.identity = await this.options.store.identity();
		this.keeper.device = this.identity.id;
		this.state = await this.options.store.load();
		this.state.invites = this.state.invites.filter((invite) => invite.expires > this.now());
		this.group = resolve(this.state.ops, this.state.rooms);
		this.log('device.start', { self: this.nameOf(this.identity.id), members: this.group ? [...this.group.members.keys()].map((id) => this.nameOf(id)) : [], scope: this.state.scope });
		await this.connect();
		await this.endExpired();
		// Stopped while starting (another tab took the lead): nothing keeps running
		if (this.stopped) return;
		this.interval = setInterval(() => {
			this.scheduleAll(0);
			void this.endExpired();
			this.leaveIdleLanes();
		}, INTERVAL);
		this.emit();
	}

	/** The rooms this device is in now (each is a connection to the meeting point) */
	roomCount(): { devices: number; old: number; shares: number } {
		return { devices: this.rooms.size, old: Math.max(0, this.rooms.size - (this.group?.room != null ? 1 : 0)), shares: this.shareRooms.size + this.wordRooms.size + this.pairRooms.size };
	}

	/** Everything this device saved so far is written (after `stop`, before another tab reads the state) */
	settled(): Promise<void> {
		return this.saving;
	}

	stop() {
		this.stopped = true;
		clearInterval(this.interval);
		this.offState?.();
		this.options.doors?.release(this);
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
		for (const room of [...this.rooms.values(), ...this.pairRooms.values(), ...[...this.laneRooms.values()].map((open) => open.room)]) room.leave();
		this.rooms.clear();
		this.laneRooms.clear();
		this.roomSecrets = new Map();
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
		const room = this.enterOpen(await roomId('words', secret), secret);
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

	private async listenForShare(share: Share) {
		if (this.shareRooms.has(share.code)) return;
		const room = this.enterOpen(await roomId('share', share.code), share.code);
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
	async join(code: string, name: string, timeout = 120_000, { setup = false, scope, at = null }: { setup?: boolean; scope?: string[]; at?: string | null } = {}): Promise<void> {
		if (this.group) throw new Error('Already in a group');
		if (this.state.removed) {
			this.identity = await this.options.store.resetIdentity();
			this.keeper.device = this.identity.id;
			this.state = { ...this.state, removed: undefined, ops: [], rooms: undefined, placeKeys: undefined, devices: {}, log: [], vector: {} };
		}
		// Where the link says (`at`): the inviting device keeps the room open there
		const room = this.enter(await roomId('pair', code), code, undefined, { host: at });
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
						})) as unknown as { ops: Op[]; rooms?: Record<string, string>; keys?: Record<string, string>; proof: string };
						if (reply.proof !== (await pairProof(code, 'inviter', fingerprints))) throw new Error('Wrong proof');
						const ops = await verifyOps(reply.ops);
						if (!resolve(ops)?.members.has(this.identity.id)) throw new Error('Not added');
						clearTimeout(timer);
						if (setup) this.state.setupPending = true;
						if (scope) this.state.scope = scope;
						this.state.rooms = await knownRooms(ops, reply.rooms ?? {});
						this.state.placeKeys = knownKeys(ops, reply.keys ?? {});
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
		this.state = { ...this.state, ops: [], rooms: undefined, placeKeys: undefined, devices: {}, log: [], vector: {}, invites: [], removed: undefined };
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

	/** Of the paths a session wrote lately, those that aren't as it left them any more were changed here: without this a
	 * file edited right after it arrived waited for the next round, a minute later */
	private async changedSince(paths: string[]) {
		for (const path of paths) this.doubtful.add(path);
		if (this.looking) return;
		this.looking = true;
		try {
			// What a session leaves behind is known once it is over
			while (this.gate.busy && !this.stopped) await new Promise((r) => setTimeout(r, 250));
			const ledger = this.ledger;
			const looked = [...this.doubtful];
			this.doubtful.clear();
			if (!ledger || this.stopped) return;
			const changed: string[] = [];
			for (const path of looked) {
				const known = ledger.get(path);
				if (!unchanged(await this.options.tree.stat(path), known && !known.gone ? known.state : null)) changed.push(path);
			}
			for (const path of changed) this.ownWrites.delete(path);
			if (changed.length) await this.localChange(changed);
		} catch (e) {
			console.warn('[P2P] local change', e);
		} finally {
			this.looking = false;
			if (this.doubtful.size && !this.stopped) void this.changedSince([]);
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
		const doubtful = skipped.filter((path) => inScope(path, this.state.scope));
		if (doubtful.length) void this.changedSince(doubtful);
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

	/** Joins the rooms of the group (current and recently replaced) where it meets – and, for the member log alone,
	 * where it met in the last 30 days –, the pairing rooms of open invites and the rooms of the shares */
	private async connect() {
		if (this.stopped) return;
		const place = this.place();
		const spot = spotOf(place);
		const wanted = new Map<string, { id: string; secret: string; place: Place; old: boolean }>();
		const secrets = new Map<string, string>();
		if (this.group && this.group.members.has(this.identity.id)) {
			const rooms: { id: string; secret: string; old: boolean }[] = [];
			// Without the current secret (a removal this device only has the entry of) the old rooms lead to the others
			if (this.group.room !== null) rooms.push({ id: await roomId('group', this.group.room), secret: this.group.room, old: false });
			for (const old of this.group.oldRooms) {
				if (old.until > this.now() - OLD_ROOMS_FOR) rooms.push({ id: await roomId('group', old.room), secret: old.room, old: true });
			}
			const before = this.group.oldPlaces.filter((old) => old.until > this.now() - OLD_ROOMS_FOR).map((old) => placeAt(old.place, old.op, this.state.placeKeys));
			for (const at of [place, ...before]) {
				for (const room of rooms) if (!wanted.has(`${spotOf(at)}\n${room.id}`)) wanted.set(`${spotOf(at)}\n${room.id}`, { ...room, place: at });
			}
			for (const room of rooms) secrets.set(room.id, room.secret);
		}
		this.roomSecrets = secrets;
		// Another place: nobody met at the one before is synced with any longer, and shares are reached at the new one
		const moved = spot !== this.spotNow;
		this.spotNow = spot;
		if (moved) {
			for (const id of new Set([...this.peers.keys(), ...this.spares.keys()])) this.closeDevice(id);
			for (const room of this.shareRooms.values()) room.leave();
			this.shareRooms.clear();
			// A hub's setup key is answered at the hub itself, wherever the devices meet
			for (const [code, room] of this.pairRooms) {
				if (this.setupRooms.has(code)) continue;
				room.leave();
				this.pairRooms.delete(code);
			}
			for (const id of [...this.wordRooms.keys()]) this.dropWords(id);
		}
		this.watchState();
		for (const [key, room] of this.rooms) {
			if (!wanted.has(key)) {
				room.leave();
				this.rooms.delete(key);
			}
		}
		this.leaveIdleLanes();
		for (const [key, { id, secret, place: at, old }] of wanted) {
			if (this.rooms.has(key)) continue;
			const room = this.enter(id, secret, undefined, at);
			room.onLink((link, peerId) => this.attach(link, id, old, peerId, spotOf(at)));
			room.onUnreachable?.((peerId) => {
				// The room names its own ids: the device is known when it signed in before
				const device = this.met.get(peerId);
				this.log('peer.unreachable', { peer: device ? this.nameOf(device) : '?', room: peerId.slice(0, 6), oldRoom: old });
				if (!device) return;
				this.unreachable.add(device);
				this.emit();
			});
			this.rooms.set(key, room);
		}
		for (const invite of this.state.invites) await this.listenForPairing(invite.code, invite.hub ? { host: invite.hub } : undefined);
		for (const share of this.shares()) await this.listenForShare(share);
	}

	private async listenForPairing(code: string, place?: Place) {
		if (this.pairRooms.has(code) || !this.group) return;
		// A hub waiting with its setup key holds that room open itself
		const room = place ? this.enter(await roomId('pair', code), code, undefined, place) : this.enterOpen(await roomId('pair', code), code);
		if (place) this.setupRooms.add(code);
		room.onLink((link) => {
			const rpc = new Rpc(link);
			rpc.handle('pair', (params) => this.pair(code, params, link.fingerprints()));
			link.onClose(() => {
				rpc.close();
				// Paired and the other side has gone (a hub's setup ends with it): nothing is left to wait for here
				if (this.pairRooms.get(code) !== room) room.leave();
			});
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
			// A hub taken in with its setup key is where the devices meet from now on: it learns so with its first log
			if (invite.hub) await this.addOp({ type: 'place', host: invite.hub, ...(this.group?.members.size === 2 && { alone: true as const }) });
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
		return { value: { ops: this.state.ops, rooms: this.state.rooms ?? {}, keys: this.state.placeKeys ?? {}, proof: await pairProof(code, 'inviter', fingerprints) } as unknown as Json };
	}

	/** A device connected in a room of the group: sign in both ways, then sync */
	private attach(link: Link, room: string, oldRoom = false, roomPeer?: string, spot = spotOf(this.place())) {
		const rpc = new Rpc(link);
		const epoch = this.epoch;
		const current = () => epoch === this.epoch && !this.state.removed;
		/** Met where the devices no longer meet: the member log passes (a latecomer learns where they went), nothing else */
		const away = () => spot !== spotOf(this.place());
		let peerId: string | null = null;
		let verified!: (ok: boolean) => void;
		const signedIn = new Promise<boolean>((resolveSignIn) => (verified = resolveSignIn));
		const guarded = (handler: Handler, anywhere = false): Handler => async (params, upload) => {
			if (!(await signedIn) || !current() || (!anywhere && away())) throw new Error('Not signed in');
			return handler(params, upload);
		};
		const handle = (method: string, handler: Handler) => rpc.handle(method, guarded(handler));

		// Answered before the asker is known (it needs the log to know us): the log and nothing else – no room
		// secrets, nothing about files or devices. A removed device that still finds a room learns only its removal.
		rpc.handle('hello', async (params) => {
			const answer = await answerHello(this.identity, this.state.ops, (params as { nonce: string }).nonce, link.fingerprints());
			return { value: answer as unknown as Json };
		});
		handle('changed', async () => {
			if (peerId) this.scheduleById(peerId, 500);
			this.options.onEvent?.({ type: 'remoteChanged' });
		});
		// The other device needs a connection beside this one: this side enters its lane too
		handle('lane.open', async (params) => {
			const { lane, room } = params as { lane: string; room: string };
			if (!LANES.includes(lane) || !this.enterLane(room, lane as Lane)) throw new Error('No such lane');
			return { value: null };
		});
		rpc.handle(
			'members',
			guarded(async (params) => {
				const { ops, rooms, keys } = params as unknown as { ops: Op[]; rooms?: Record<string, string>; keys?: Record<string, string> };
				await this.mergeMembers(await verifyOps(ops ?? []), rooms, keys);
			}, true)
		);
		// This device is a meeting point: the rooms a device of its group wants open there (pairing, shares, words)
		handle('meet.open', async (params) => {
			const rooms = (params as { rooms?: unknown })?.rooms;
			if (!this.options.doors || !Array.isArray(rooms) || rooms.length > 64 || !rooms.every((name) => typeof name === 'string' && /^[0-9a-f]{64}$/.test(name))) throw new Error('No meeting point');
			this.options.doors.hold(rpc, rooms as string[]);
			return { value: null };
		});
		link.onClose(() => this.options.doors?.release(rpc));
		handle('knowledge', async (params) => {
			const theirs = params as unknown as Knowledge;
			if (peerId) await this.takeKnowledge(peerId, theirs, theirs.syncedWith === this.identity.id);
			return { value: this.knowledge() as unknown as Json };
		});
		handle('sizes', async (params) => ({ value: (await this.folderSizes(params as string)) as unknown as Json }));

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
				// Never this device itself (another tab of this browser that still runs it)
				if (answer.id === this.identity.id) return fail();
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
				this.outdated.delete(peerId);
				this.newer.delete(peerId);
				this.unreachable.delete(peerId);
				const peer: Peer = { id: peerId, rpc, link, room, spot, lanes: new Map(), syncing: null, rank: oldRoom ? 0 : 1 };
				let closed = false;
				link.onClose(() => {
					closed = true;
					this.log('peer.closed', { peer: this.nameOf(peer.id) });
					clearTimeout(peer.timer);
					this.closeLanes(peer);
					this.unspare(peer);
					if (this.peers.get(peer.id) !== peer) return;
					this.peers.delete(peer.id);
					this.promote(peer);
					this.emit();
				});
				await this.mergeMembers(check.ops);
				if (!this.group?.members.has(peerId)) return refuse();
				verified(true);
				if (away()) {
					rpc.call('members', this.membersMessage()).catch(() => {});
					this.log('signIn.away', { peer: this.nameOf(peerId) });
					return;
				}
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
				peer.meet = !!knowledge.meet;
				await this.takeKnowledge(peerId, knowledge, false);
				if (closed || !current() || away()) return;
				if (!this.adopt(peer)) {
					this.log('peer.spare', { peer: this.nameOf(peerId), rank: peer.rank });
					return;
				}
				peer.bindEnd();
				if (peer.meet) this.tellRooms();
				this.log('signIn.ok', { peer: this.nameOf(peerId), drives: this.drives(peerId), oldRoom });
				this.emit();
				if (this.drives(peerId)) this.schedule(peer, 0);
			})
			.catch(fail);
	}

	/** A signed-in connection becomes the one used unless the device has a higher-ranked one (`Peer.rank`); the one it
	 * replaces stays open as a spare (a session running on it ends there) */
	private adopt(peer: Peer): boolean {
		const used = this.peers.get(peer.id);
		if (used && used.rank > peer.rank) {
			this.addSpare(peer);
			return false;
		}
		if (used) {
			clearTimeout(used.timer);
			this.closeLanes(used);
			this.addSpare(used);
			this.log('peer.spare', { peer: this.nameOf(used.id), rank: used.rank });
		}
		this.peers.set(peer.id, peer);
		this.wakeLanes();
		return true;
	}

	/** The used connection went: the best spare takes over (the newest of the highest rank) */
	private promote(gone: Peer): Peer | null {
		const list = this.spares.get(gone.id);
		if (!list?.length) return null;
		const next = list.reduce((best, peer) => (peer.rank >= best.rank ? peer : best));
		this.unspare(next);
		this.peers.set(next.id, next);
		this.wakeLanes();
		next.bindEnd?.();
		if (next.meet) this.tellRooms();
		this.log('peer.promoted', { peer: this.nameOf(next.id), rank: next.rank });
		if (this.drives(next.id)) this.schedule(next, 0);
		return next;
	}

	private addSpare(peer: Peer) {
		const list = this.spares.get(peer.id) ?? [];
		if (!list.includes(peer)) list.push(peer);
		this.spares.set(peer.id, list);
		this.wakeLanes();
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
			result = await drive(await this.lane(peer, 'files'), {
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

	private async addOp(body: Op['body'], prepare?: (op: Op) => void) {
		const op = await createOp(this.identity, heads(this.state.ops), body, this.now());
		prepare?.(op);
		this.log('members.add', { type: body.type, ...('device' in body ? { device: this.nameOf(body.device) } : {}), ...('name' in body ? { name: body.name } : {}) });
		const ops = [...this.state.ops, op];
		// Leaving, or meeting elsewhere: the others must hear it (and get the new room secret) before the connections go
		if ((body.type === 'remove' && body.device === this.identity.id) || body.type === 'place') {
			await Promise.race([this.announce(ops), new Promise((r) => setTimeout(r, LEAVE_WAIT))]);
		}
		await this.setOps(ops);
		void this.announce(this.state.ops);
		await this.connect();
	}

	/** The member log for a signed-in device; the room secrets only for one that is a member by `ops` */
	private membersMessage(ops = this.state.ops, member = true): Json {
		return { ops, rooms: member ? (this.state.rooms ?? {}) : {}, keys: member ? (this.state.placeKeys ?? {}) : {} } as unknown as Json;
	}

	/** Sends the log to every connected device – a device it removes gets the entry, but no room secret */
	private announce(ops: Op[]) {
		const members = resolve(ops, this.state.rooms)?.members;
		return Promise.all([...this.peers.values()].map((peer) => peer.rpc.call('members', this.membersMessage(ops, !!members?.has(peer.id))).catch(() => {})));
	}

	private async mergeMembers(ops: Op[], rooms: Record<string, string> = {}, keys: Record<string, string> = {}) {
		const merged = mergeOps(this.state.ops, ops);
		// Secrets count only for removals of the log, checked against their hash; access keys for its places
		const known = await knownRooms(merged, { ...rooms, ...this.state.rooms });
		const knownPlaces = knownKeys(merged, { ...keys, ...this.state.placeKeys });
		const learnedKey = Object.keys(knownPlaces).length !== Object.keys(this.state.placeKeys ?? {}).length;
		const learned = Object.keys(known).length !== Object.keys(this.state.rooms ?? {}).length || learnedKey;
		if (merged.length === this.state.ops.length && !learned) return;
		if (learned) this.state.rooms = known;
		if (learnedKey) this.state.placeKeys = knownPlaces;
		const roomBefore = this.group?.room;
		const spotBefore = spotOf(this.place());
		const had = new Set(this.state.ops.map((op) => op.id));
		this.log('members.merged', { new: ops.filter((op) => !had.has(op.id)).map((op) => `${op.body.type} by ${this.nameOf(op.author)}`), learnedRoom: learned });
		await this.setOps(merged);
		for (const id of new Set([...this.peers.keys(), ...this.spares.keys()])) if (!this.group?.members.has(id)) this.closeDevice(id);
		if (this.group?.room !== roomBefore || spotOf(this.place()) !== spotBefore || !this.group?.members.has(this.identity.id)) await this.connect();
	}

	private async setOps(ops: Op[]) {
		this.state.ops = ops;
		this.group = resolve(ops, this.state.rooms);
		if (this.group?.removed.has(this.identity.id)) {
			this.log('members.selfRemoved');
			this.state.removed = true;
			this.leaveDevices();
		}
		this.touchSelf();
		await this.save();
		this.emit();
	}

	// --- What devices know ---

	private knowledge(): Knowledge {
		return { log: this.state.log, vector: this.state.vector, scope: this.state.scope, devices: this.state.devices, live: true, ...(this.options.doors && { meet: true }) };
	}

	/** Merges what another device knows; `synced`: right after a sync without failures with it */
	private async takeKnowledge(peer: string, theirs: Knowledge, synced: boolean) {
		const now = this.now();
		const connected = this.peers.get(peer);
		if (connected) connected.live = !!theirs.live;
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
	async connectionStats(): Promise<{ id: string; name: string; connection: string; rtt: number | null }[]> {
		return Promise.all(
			[...this.peers.values()].map(async (peer) => {
				const stats = (await peer.link.stats?.().catch(() => null)) ?? { type: 'unknown', rtt: null };
				return { id: peer.id, name: this.group?.members.get(peer.id)?.name ?? '', connection: stats.type, rtt: stats.rtt };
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
			return rpcLiveCall(await this.lane(peer, 'folders'))(method, params, upload);
		}
		const path = p.path ?? p.from ?? '/';
		const candidates = await this.liveCandidates(path);
		let last: unknown = null;
		for (const peer of candidates) {
			try {
				const result = await rpcLiveCall(await this.lane(peer, 'folders'))(method, params, upload);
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
			meeting: this.meetingState
		};
	}

	private view0(): P2pView {
		const invite = this.state.invites.filter((i) => i.expires > this.now() && !i.hub).at(-1) ?? null;
		const place = this.place();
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
			place: place.host === null ? null : { host: place.host, friend: !!place.key },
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
	/** Is a meeting point (a hub): opens rooms for the devices of its group (`meet.open`) */
	meet?: boolean;
}

/** Where devices meet: the site (`host` null) or a hub, with the access key its owner gave a friend */
interface Place {
	host: string | null;
	key?: string;
}

const placeAt = (host: string | null, op: string | null, keys: Record<string, string> = {}): Place => (host === null ? { host } : { host, ...(op && keys[op] ? { key: keys[op] } : {}) });
const placeOf = (group: Group | null, keys?: Record<string, string>): Place => (group ? placeAt(group.place, group.placeOp, keys) : { host: null });
/** A place as one string: rooms and connections are told apart by it */
const spotOf = (place: Place) => (place.host === null ? '' : `${place.host}|${place.key ?? ''}`);
