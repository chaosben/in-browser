import { mkdir, readdir, stat, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import { hostname } from 'node:os';
import { newInviteCode, parseInviteCode } from '@in-browser/files/p2p/auth.js';
import { meetOrigin, placeOf } from '@in-browser/files/p2p/place.js';
import type { Network } from '@in-browser/files/p2p/network.js';
import { normalize } from '@in-browser/files/path.js';
import { Device } from '@in-browser/files/p2p/device.js';
import type { P2pView } from '@in-browser/files/p2p/view.js';
import { resolve } from '@in-browser/files/p2p/members.js';
import { meetingNetwork } from '@in-browser/files/p2p/meeting.js';
import { BRAND } from '@in-browser/brand/brand.js';
import { cleanTrash, DEFAULT_RETENTION, retentionOf, TRASH_ROOT } from '@in-browser/files/trash.js';
import { cleanVersions, listVersions } from '@in-browser/files/sync/versions.js';
import de from '@in-browser/files/i18n/de.js';
import en from '@in-browser/files/i18n/en.js';
import { EXIT_REMOVED, PAIR_LINK, WEB_CONFIG, type FromPeer, type ToPeer } from './ipc.js';
import { friendsFile, startWeb, type Web, type WebConfig } from './web.js';
import { fileStore } from './store.js';
import { fsTree } from './tree.js';
import { watchTree } from './watch.js';
import { startJobs } from './jobs.js';
import { nodeNet } from './net.js';

// The sync process of one hub instance (the bundle the site serves as `/hub/peer-<commit>.js`). The
// starter runs it with Node's permission model: it may read and write only its instance folder and the synced
// folder. Usage: `peer.js run|pair|setup|status <instance folder> <synced folder> [link] [device name] [excluded folder …]`.

const [command, instanceDir, folder, ...rest] = process.argv.slice(2);
const send = (message: FromPeer) => process.send?.(message);
const log = (...args: unknown[]) => console.log(new Date().toISOString(), ...args);

const german = /^de\b/i.test(process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale);
const messages = german ? de : en;

/** What `hub.log` always tells (the rest of the sync's log only with `IN_BROWSER_DEBUG`): who signed in, and who held the one session at a time for how long – enough to see why a device waited, no paths */
const LOGGED = new Set(['signIn.ok', 'signIn.rejected', 'peer.closed', 'session.end', 'session.error', 'serve.begin', 'serve.end', 'network.state']);
/** What the sync replaces or deletes here is kept for a while (`sync/versions.ts`), next to the device's state */
const versionsDir = join(instanceDir ?? '', 'versions');
const tree = fsTree(folder, { versions: versionsDir });
/** Expired entries of the trash go this often (the retention, a suite setting, is synced into this folder too) */
const TRASH_INTERVAL = 60 * 60 * 1000;
/** Kept free on the disk of the synced folder: a file that would take more is refused (a full disk stops more than the sync) */
const DISK_RESERVE = 512 * 1024 * 1024;
/** Where the devices meet: the site (its Worker); `IN_BROWSER_ORIGIN` names another one (development, tests) */
const site = () => (process.env.IN_BROWSER_ORIGIN || BRAND.suiteUrl).replace(/\/+$/, '');
const meetingOrigin = () => site().replace(/^http/, 'ws');
/** The web server of this instance (`listen` of the starter): with it the hub is a meeting point itself */
const webConfig = process.env[WEB_CONFIG] ? (JSON.parse(process.env[WEB_CONFIG]) as WebConfig) : null;
let web: Web | null = null;

/** `serve`: with the web server, where the instance has one (never for a command beside the running hub) */
async function device(onChange?: (view: P2pView) => void, serve = false) {
	await mkdir(folder, { recursive: true });
	let made: Device | null = null;
	if (serve && webConfig) {
		web = await startWeb({
			config: webConfig,
			site: site(),
			device: () => (made?.group ? made.identity.id : null),
			friends: friendsFile(join(instanceDir, 'friends.json')),
			log
		});
		log(`Meeting point: ${webConfig.host} (port ${web.port}${webConfig.proxy ? ', behind a web server' : webConfig.cert ? ', with its own certificate' : ', without a certificate'}).`);
	}
	// At its own meeting point the hub's device is in the rooms without a connection; other hubs are reached like the site
	const local = web ? meetingNetwork({ origin: () => 'ws://hub', connect: web.point.connect }) : null;
	const others = new Map<string, Network>();
	const networkAt = (host: string, key?: string) => {
		if (local && host === webConfig?.host) return local;
		const id = `${host}\n${key ?? ''}`;
		if (!others.has(id)) others.set(id, meetingNetwork({ origin: () => meetOrigin(host), key }));
		return others.get(id)!;
	};
	return (made = new Device({
		store: await fileStore(instanceDir),
		tree,
		network: meetingNetwork({ origin: meetingOrigin }),
		networkAt,
		...(web && { doors: web.doors }),
		conflictLabel: (name) => messages.p2p.conflictLabel(name),
		onChange,
		onEvent: (event) => {
			if (event.type === 'conflicts') log(`Conflict copies kept for: ${event.paths.join(', ')}`);
			else if (event.type === 'added') log(`Device added: ${event.name}`);
			else if (event.type === 'removed') log(`Device removed: ${event.name}`);
		},
		onOutdated: (version) => send({ type: 'outdated', version }),
		roomLeft: async () => {
			const disk = await statfs(folder);
			return Math.max(0, disk.bavail * disk.bsize - DISK_RESERVE);
		},
		log: (event, data) => {
			if (process.env.IN_BROWSER_DEBUG || LOGGED.has(event)) log(event, JSON.stringify(data));
		}
	}));
}

/** One line whenever the online devices or the state change */
function reporter() {
	let last = '';
	return (view: P2pView) => {
		const online = view.devices.filter((d) => !d.self && d.online).map((d) => d.name);
		const outdated = view.devices.filter((d) => d.outdated).map((d) => d.name);
		const line = [
			`state: ${view.state}`,
			`online: ${online.join(', ') || '–'}`,
			outdated.length ? `other version: ${outdated.join(', ')}` : '',
			view.failed ? `failed: ${view.failed}` : '',
			view.pendingDeletes ? `deletions waiting for confirmation in a browser: ${view.pendingDeletes}` : ''
		]
			.filter(Boolean)
			.join(' · ');
		if (line !== last) log(line);
		last = line;
		if (view.state === 'removed') {
			log('This device was removed from its devices. Pair it again to keep syncing.');
			process.exit(EXIT_REMOVED);
		}
	};
}

async function run() {
	const d = await device(reporter(), true);
	await d.start();
	if (!d.group) {
		log('Not paired yet: run "pair" first.');
		process.exit(EXIT_REMOVED);
	}
	// Jobs of the user's devices (fetching feeds, `jobs.ts`): optional work beside the sync
	const jobs = startJobs(d, tree, nodeNet, log);
	const unwatch = watchTree(folder, (paths) => {
		void d.localChange(paths);
		jobs.changed(paths);
	});
	const clean = async () => {
		await cleanTrash(tree);
		const retention = await retentionOf(tree).catch(() => DEFAULT_RETENTION);
		await cleanVersions(fsTree(versionsDir), retention).catch((e) => log('Cleaning up earlier versions failed:', e));
	};
	void clean();
	setInterval(() => void clean(), TRASH_INTERVAL);
	let stopping = false;
	const stop = async () => {
		if (stopping) return;
		stopping = true;
		unwatch();
		jobs.stop();
		// Let a running sync finish (transfers are atomic, so cutting one off after a while is safe too)
		for (let waited = 0; d.busy && waited < 60_000; waited += 500) await new Promise((r) => setTimeout(r, 500));
		d.stop();
		web?.close();
		process.exit(0);
	};
	process.on('message', (message: ToPeer) => message.type === 'stop' && void stop());
	process.on('SIGTERM', () => void stop());
	process.on('SIGINT', () => void stop());
}

async function pair() {
	// From the starter's environment (arguments show in the list of processes); as an argument from starters before 3
	const code = parseInviteCode(process.env[PAIR_LINK] || rest[0] || '');
	if (!code) throw new Error('Expected the link "Add device" shows in Files (…/files#pair=…)');
	const name = rest[1] || hostname();
	const d = await device();
	await d.start();
	if (d.group) throw new Error('This instance is already paired. Use another name for a second one.');
	// Folders of My files this device leaves out from the start (`--exclude`, e.g. `Videos` or `/Photos/2019`)
	const scope = rest.slice(2).filter(Boolean).map((folder) => normalize('/' + folder.replace(/\\/g, '/')));
	log(`Pairing as "${name}"${scope.length ? ` without ${scope.join(', ')}` : ''} – keep the browser with the link open …`);
	// The link names where the devices meet when that is not the site (`…&at=<host>`)
	await d.join(code, name, 10 * 60_000, { scope, at: placeOf(process.env[PAIR_LINK] || rest[0] || '') });
	log(`Paired with: ${[...d.group!.members.values()].map((m) => m.name).join(', ')}`);
	d.stop();
	process.exit(0);
}

/** How long a setup key is good for */
const SETUP_TTL = 24 * 60 * 60 * 1000;

/** Pairing without the site: the hub waits at its own meeting point with a setup key the user types into Files
 * (“Own hub”); the browser takes it in as a device and makes it where the devices meet */
async function setup() {
	if (!webConfig) throw new Error('This instance has no web server yet. Set it up first: listen <name> --host <host name> --port <port> …');
	const name = rest[1] || hostname();
	const d = await device(undefined, true);
	await d.start();
	if (d.group) throw new Error('This instance is already paired. In Files, enter its address under "Meeting point" to meet at it.');
	const scope = rest.slice(2).filter(Boolean).map((folder) => normalize('/' + folder.replace(/\\/g, '/')));
	const code = newInviteCode();
	console.log(`\nIn Files on a device of yours: "Sync" → "Meeting point" → "Own hub", and enter\n`);
	console.log(`  Address:    ${webConfig.host}`);
	console.log(`  Setup key:  ${code.replace(/(.{5})(?=.)/g, '$1-')}\n`);
	console.log('The key works once, for 24 hours, while this command runs.\n');
	await d.join(code, name, SETUP_TTL, { scope, at: webConfig.host });
	log(`Paired with: ${[...d.group!.members.values()].map((m) => m.name).join(', ')}`);
	// The answer of the last step still goes out
	await new Promise((r) => setTimeout(r, 1000));
	d.stop();
	web?.close();
	process.exit(0);
}

async function status() {
	const store = await fileStore(instanceDir);
	const [identity, state] = await Promise.all([store.identity(), store.load()]);
	const group = resolve(state.ops);
	console.log(`Device ID: ${identity.id}`);
	console.log(`Folder: ${folder}`);
	const trashDir = join(folder, ...TRASH_ROOT.split('/').filter(Boolean));
	const trash = await trashSize(trashDir);
	const days = await retentionOf(tree).catch(() => undefined);
	console.log(
		`Trash: ${trash.files} files, ${(trash.bytes / 1e6).toFixed(1)} MB in ${trashDir}` +
			(days === undefined ? '' : days === null ? ' (kept until emptied)' : ` (kept ${days} days)`)
	);
	const versions = await listVersions(fsTree(versionsDir)).catch(() => []);
	console.log(`Earlier versions (replaced or deleted by the sync): ${versions.length} files, ${(versions.reduce((sum, v) => sum + v.size, 0) / 1e6).toFixed(1)} MB in ${versionsDir}`);
	if (state.removed) console.log('Removed from its devices – pair it again.');
	else if (!group) console.log('Not paired yet.');
	else {
		console.log('Devices:');
		for (const [id, member] of group.members) console.log(`  ${member.name}${id === identity.id ? ' (this one)' : ''}`);
	}
	process.exit(0);
}

/** Files and bytes in the trash (what the user deleted, synced from the other devices) */
async function trashSize(dir: string): Promise<{ files: number; bytes: number }> {
	const total = { files: 0, bytes: 0 };
	const entries = await readdir(dir, { withFileTypes: true, recursive: true }).catch(() => []);
	for (const entry of entries) {
		if (!entry.isFile()) continue;
		total.files++;
		total.bytes += (await stat(join(entry.parentPath, entry.name)).catch(() => ({ size: 0 }))).size;
	}
	return total;
}

const commands: Record<string, () => Promise<void>> = { run, pair, setup, status };
if (!commands[command] || !instanceDir || !folder) {
	console.error('Usage: peer.js run|pair|setup|status <instance folder> <synced folder> [link] [device name]');
	process.exit(2);
}
commands[command]().catch((e: unknown) => {
	console.error(e instanceof Error ? e.message : e);
	process.exit(1);
});
