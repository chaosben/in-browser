import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { appendFileSync, existsSync, renameSync, statSync } from 'node:fs';
import { lstat, mkdir, readdir, readFile, readlink, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { EXIT_REMOVED, PAIR_LINK, WEB_CONFIG, type FromPeer, type ToPeer } from './ipc.js';
import type { Friend, WebConfig } from './web.js';
import { sandboxArgs } from './sandbox.js';
import { install, removeServices, uninstall } from './service.js';
import { launcherFiles, writeLauncher } from './launcher.js';
import { removeExcept } from './remove.js';
import { readJson, writeAtomic } from './json.js';
import { updater } from './updates.js';

// The starter of the hub (`starter.js`, installed once by `/hub/install.sh` or `install.ps1`). It keeps
// the instances, fetches the sync process from the site (signed, see `release.ts`), runs it with Node's permission
// model (only its own folders, network) and swaps it for a new version when the site was updated.
//
// Data folder (`IN_BROWSER_HUB_HOME`, else ~/.local/share/in-browser-hub or %LOCALAPPDATA%\…):
//   config.json                  { origin, bin? } – bin: the folder of the link to the command (Linux, macOS)
//   starter.js                   this program
//   in-browser-hub               the command (`launcher.ts`; Windows: in-browser-hub.cmd and launch.ps1)
//   bundles/current.json         version to run (see updates.ts)
//   bundles/peer-<commit>.js     sync processes (the current one and the one before)
//   instances/<name>/config.json { folder, web? } – web: its web server (`listen`), with which it is a meeting point
//   instances/<name>/sync/       identity, state, bases, friends.json (the only place the sync process may write besides the folder)
//   instances/<name>/files/      synced folder unless another one was chosen
//   instances/<name>/hub.log    log (also on stdout)

/** Node major version: the permission model with `--allow-net` (25) and the build target of the sync process */
const NODE_MIN = 26;
const CHECK_EVERY = 60 * 60_000;
const OUTDATED_CHECK_GAP = 5 * 60_000;
const LOG_LIMIT = 1 << 20;

const home =
	process.env.IN_BROWSER_HUB_HOME ||
	(process.platform === 'win32'
		? join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'in-browser-hub')
		: join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'in-browser-hub'));
const bundles = join(home, 'bundles');
const instanceDir = (name: string) => join(home, 'instances', name);
const self = fileURLToPath(import.meta.url);

const log = (text: string) => console.log(new Date().toISOString(), text);

async function origin(): Promise<string> {
	const configured = process.env.IN_BROWSER_ORIGIN || (await readJson<{ origin?: string }>(join(home, 'config.json')))?.origin;
	if (!configured) throw new Error(`No origin in ${join(home, 'config.json')} – run the installer again`);
	return configured.replace(/\/+$/, '');
}

const updates = updater({
	bundles,
	origin,
	// Only the installed starter replaces itself (not one run from elsewhere, e.g. while developing)
	starter: self === join(home, 'starter.js') ? self : null,
	log
});

// --- Instances ---

interface InstanceConfig {
	folder: string;
	web?: WebConfig;
}

function checkName(name: string | undefined): string {
	if (!name || !/^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/.test(name)) {
		throw new Error('Name of the instance: letters, digits and "-" (e.g. "home" or "anna")');
	}
	return name;
}

async function instance(name: string): Promise<{ dir: string; sync: string; folder: string; web?: WebConfig }> {
	const dir = instanceDir(name);
	const config = await readJson<InstanceConfig>(join(dir, 'config.json'));
	if (!config) throw new Error(`No instance "${name}" – pair it first: pair ${name}`);
	return { dir, sync: join(dir, 'sync'), folder: config.folder, web: config.web };
}

/** What the sync process gets for its web server: the settings, and leave to read the certificate */
const webEnv = (web: WebConfig | undefined): Record<string, string> => (web ? { [WEB_CONFIG]: JSON.stringify(web) } : {});
const webFiles = (web: WebConfig | undefined) => (web && !web.proxy ? [web.cert, web.key].filter((file): file is string => !!file) : []);

function logTo(file: string) {
	return (chunk: Buffer) => {
		process.stdout.write(chunk);
		try {
			if (existsSync(file) && statSync(file).size > LOG_LIMIT) renameSync(file, `${file}.1`);
			appendFileSync(file, chunk, { mode: 0o600 });
		} catch {
			// Logging must never stop the sync
		}
	};
}

function startPeer(bundle: string, command: string, sync: string, folder: string, args: string[], logFile?: string, env?: Record<string, string>, readable: string[] = []): ChildProcess {
	const child = spawn(process.execPath, [...sandboxArgs(bundle, sync, folder, readable), bundle, command, sync, folder, ...args], {
		stdio: logFile ? ['ignore', 'pipe', 'pipe', 'ipc'] : ['inherit', 'inherit', 'inherit', 'ipc'],
		windowsHide: true,
		...(env && { env: { ...process.env, ...env } })
	});
	if (logFile) {
		child.stdout!.on('data', logTo(logFile));
		child.stderr!.on('data', logTo(logFile));
	}
	return child;
}

const exited = (child: ChildProcess) =>
	new Promise<number>((done) => child.on('exit', (code, signal) => done(code ?? (signal ? 1 : 0))));

async function pair(name: string, given: string | undefined, options: Record<string, string>, excluded: string[]) {
	const dir = instanceDir(checkName(name));
	// The link is a key: asked for here, so it is neither in the shell's history nor in the list of processes
	let link = given;
	if (!link) {
		const input = createInterface({ input: process.stdin, output: process.stdout });
		link = (await input.question('Link from "Add device" in Files: ')).trim();
		input.close();
	}
	const configFile = join(dir, 'config.json');
	const existing = await readJson<InstanceConfig>(configFile);
	const folder = options.folder ? resolve(options.folder) : (existing?.folder ?? join(dir, 'files'));
	await mkdir(join(dir, 'sync'), { recursive: true, mode: 0o700 });
	await mkdir(folder, { recursive: true });
	await writeAtomic(configFile, JSON.stringify({ ...existing, folder } satisfies InstanceConfig));
	const now = await updates.ensure();
	const code = await exited(startPeer(join(bundles, now.file), 'pair', join(dir, 'sync'), folder, ['', options.name ?? '', ...excluded], undefined, { [PAIR_LINK]: link }));
	if (code === 0) {
		console.log(`\nSynced folder: ${folder}`);
		console.log(`Run it in the background: in-browser-hub install ${name}`);
	}
	process.exitCode = code;
}

/** The web server of an instance: with it the hub is where its devices meet (`web.ts`) */
async function listen(name: string, options: Record<string, string>) {
	const dir = instanceDir(checkName(name));
	const configFile = join(dir, 'config.json');
	const existing = await readJson<InstanceConfig>(configFile);
	if ('off' in options) {
		if (existing?.web) await writeAtomic(configFile, JSON.stringify({ folder: existing.folder } satisfies InstanceConfig));
		return console.log(`"${name}" has no web server any more. Restart it when it runs. Devices that meet at it must be told another meeting point in Files first.`);
	}
	const host = (options.host ?? existing?.web?.host ?? '').toLowerCase();
	const port = Number(options.port ?? existing?.web?.port ?? /:(\d+)$/.exec(host)?.[1] ?? 443);
	const proxy = 'behind-proxy' in options;
	if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/.test(host)) throw new Error('Usage: listen <name> --host <host name[:port]> [--port <port>] (--cert <file> --key <file> | --behind-proxy)\n--host is the name your devices reach the hub by, with the port unless it is 443.');
	if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('--port: a number from 1 to 65535');
	const loopback = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
	if (!proxy && !loopback && (!options.cert || !options.key)) throw new Error('Browsers reach a hub only with a certificate: give --cert <file> --key <file>, or --behind-proxy when a web server in front has it.');
	const web: WebConfig = { host, port, ...(proxy ? { proxy: true } : options.cert && options.key ? { cert: resolve(options.cert), key: resolve(options.key) } : {}) };
	for (const file of webFiles(web)) if (!existsSync(file)) throw new Error(`No such file: ${file}`);
	await mkdir(join(dir, 'sync'), { recursive: true, mode: 0o700 });
	await writeAtomic(configFile, JSON.stringify({ folder: existing?.folder ?? join(dir, 'files'), web } satisfies InstanceConfig));
	console.log(`"${name}" listens on port ${port}${proxy ? ' of this computer only, for the web server in front' : ''} as ${host}.`);
	console.log(existing ? `Restart it to apply: in-browser-hub uninstall ${name} && in-browser-hub install ${name}` : `Pair it without the site: in-browser-hub setup ${name}`);
}

/** Pairs an instance at its own meeting point, with a setup key typed into Files */
async function setup(name: string, options: Record<string, string>, excluded: string[]) {
	const dir = instanceDir(checkName(name));
	const configFile = join(dir, 'config.json');
	const existing = await readJson<InstanceConfig>(configFile);
	if (!existing?.web) throw new Error(`Set up its web server first: in-browser-hub listen ${name} --host <host name> …`);
	const folder = options.folder ? resolve(options.folder) : existing.folder;
	await mkdir(join(dir, 'sync'), { recursive: true, mode: 0o700 });
	await mkdir(folder, { recursive: true });
	await writeAtomic(configFile, JSON.stringify({ ...existing, folder } satisfies InstanceConfig));
	const now = await updates.ensure();
	const code = await exited(startPeer(join(bundles, now.file), 'setup', join(dir, 'sync'), folder, ['', options.name ?? '', ...excluded], undefined, webEnv(existing.web), webFiles(existing.web)));
	if (code === 0) {
		console.log(`\nSynced folder: ${folder}`);
		console.log(`Run it in the background: in-browser-hub install ${name}`);
	}
	process.exitCode = code;
}

/** Letters and digits of a key: none that look alike (as the keys of Files) */
const KEY_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const newAccessKey = () => [...randomBytes(26)].map((byte) => KEY_ALPHABET[byte & 31]).join('');

/** Friends of an instance: people who may use the hub as their meeting point, each with a key of their own */
async function friend(action: string | undefined, name: string, who: string | undefined, options: Record<string, string>) {
	const { sync, web } = await instance(checkName(name));
	const file = join(sync, 'friends.json');
	const friends = (await readJson<Friend[]>(file)) ?? [];
	const save = () => writeAtomic(file, JSON.stringify(friends));
	if (action === 'list') {
		if (!friends.length) return console.log('No friends yet. Add one: friend add <name> <friend>');
		for (const f of friends) console.log(`${f.name}${f.limit === undefined ? '' : ` – ${f.limit / 1e9} GB a day`}`);
		return;
	}
	if (!who) throw new Error('Usage: friend add|remove <name> <friend> [--limit <GB a day>]');
	const known = friends.findIndex((f) => f.name === who);
	if (action === 'remove') {
		if (known < 0) throw new Error(`No friend "${who}".`);
		friends.splice(known, 1);
		await save();
		return console.log(`"${who}" can't use this hub any more. Devices connected now stay until they connect anew.`);
	}
	if (action !== 'add') throw new Error('Usage: friend add|list|remove <name> [<friend>] [--limit <GB a day>]');
	if (known >= 0) throw new Error(`There is a friend "${who}" already. Remove it first for a new key.`);
	if (!web) throw new Error(`"${name}" has no web server yet: in-browser-hub listen ${name} --host <host name> …`);
	const limit = options.limit === undefined ? undefined : Number(options.limit) * 1e9;
	if (limit !== undefined && !(limit > 0)) throw new Error('--limit: gigabytes a day, e.g. 5');
	const key = newAccessKey();
	friends.push({ name: who, key, ...(limit === undefined ? {} : { limit }) });
	await save();
	console.log(`Give "${who}" both – in Files: "Sync" → "Meeting point" → "Own hub":\n`);
	console.log(`  Address:     ${web.host}`);
	console.log(`  Access key:  ${key}\n`);
	console.log(`Whoever has the key can meet through this hub${limit === undefined ? '' : `, up to ${options.limit} GB a day`}; the hub never sees what they send. Take it back with: friend remove ${name} ${who}`);
}

/** Runs one instance until stopped: restarts the sync process after crashes and swaps it on updates */
async function run(name: string) {
	const { dir, sync, folder, web } = await instance(checkName(name));
	const logFile = join(dir, 'hub.log');
	const say = (text: string) => logTo(logFile)(Buffer.from(`${new Date().toISOString()} ${text}\n`));
	let child: ChildProcess | null = null;
	let running: string | null = null;
	let stopping = false;
	let crashes = 0;
	let lastOutdatedCheck = 0;

	const stopChild = () => child?.connected && child.send({ type: 'stop' } satisfies ToPeer);
	const shutdown = (code = 0) => {
		stopping = true;
		if (!child) process.exit(code);
		stopChild();
		setTimeout(() => child?.kill(), 70_000).unref();
		child.once('exit', () => process.exit(code));
	};
	process.on('SIGTERM', () => shutdown());
	process.on('SIGINT', () => shutdown());
	/** A new starter was installed: systemd restarts the unit after exit code 75, elsewhere it starts itself again */
	const restart = () => {
		if (process.env.INVOCATION_ID) return shutdown(75);
		spawn(process.execPath, [self, 'run', name], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
		shutdown();
	};

	const checkUpdate = async () => {
		if ((await updates.update()) === 'restart') return restart();
		const now = await updates.current();
		if (now && running && now.commit !== running) {
			say(`Switching to version ${now.commit} after the current sync.`);
			stopChild();
		}
	};
	setInterval(() => void checkUpdate(), CHECK_EVERY).unref();
	// Another instance may have taken an update: follow it
	setInterval(async () => {
		const now = await updates.current();
		if (now && running && now.commit !== running) stopChild();
	}, 60_000).unref();

	say(`Starting "${name}" (folder ${folder}).`);
	while (!stopping) {
		const now = await updates.ensure();
		running = now.commit;
		const started = Date.now();
		child = startPeer(join(bundles, now.file), 'run', sync, folder, [], logFile, webEnv(web), webFiles(web));
		child.on('message', (message: FromPeer) => {
			if (message.type === 'outdated' && Date.now() - lastOutdatedCheck > OUTDATED_CHECK_GAP) {
				lastOutdatedCheck = Date.now();
				say(`A device runs protocol version ${message.version}: looking for an update.`);
				void checkUpdate();
			}
		});
		const code = await exited(child);
		child = null;
		if (stopping) break;
		if (code === EXIT_REMOVED) {
			say('Stopped: this device is not (or no longer) paired.');
			process.exit(0);
		}
		if (code === 0) {
			crashes = 0;
			continue;
		}
		crashes = Date.now() - started < 60_000 ? crashes + 1 : 1;
		say(`The sync process ended with code ${code}.`);
		if (crashes >= 3 && (await updates.rollback(now.commit))) crashes = 0;
		await new Promise((r) => setTimeout(r, Math.min(60_000, 5000 * 2 ** Math.max(0, crashes - 1))));
	}
}

async function status(name?: string) {
	const names = name ? [checkName(name)] : await readdir(join(home, 'instances')).catch(() => [] as string[]);
	if (!names.length) return console.log('No instances yet. Pair one: pair <name>');
	const now = await updates.current();
	console.log(`Version: ${now?.commit ?? '–'} · data: ${home}\n`);
	for (const n of names) {
		const { sync, folder } = await instance(n);
		console.log(`[${n}]`);
		if (now) await exited(startPeer(join(bundles, now.file), 'status', sync, folder, []));
		console.log();
	}
}

async function ask(question: string): Promise<boolean> {
	const input = createInterface({ input: process.stdin, output: process.stdout });
	const answer = (await input.question(question)).trim().toLowerCase();
	input.close();
	return answer === 'y' || answer === 'yes';
}

/** Bytes in a folder (links not followed, unreadable parts left out) */
async function folderSize(dir: string): Promise<number> {
	let total = 0;
	for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) total += await folderSize(path);
		else if (entry.isFile()) total += (await lstat(path).catch(() => null))?.size ?? 0;
	}
	return total;
}

const sizeText = (bytes: number) =>
	bytes < 1e6 ? `${Math.ceil(bytes / 1e3)} KB` : bytes < 1e9 ? `${(bytes / 1e6).toFixed(1)} MB` : `${(bytes / 1e9).toFixed(1)} GB`;

/** The link (or older script) the installer put into the PATH, if it is ours */
async function commandLink(): Promise<string | null> {
	const bin = (await readJson<{ bin?: string }>(join(home, 'config.json')))?.bin;
	if (!bin) return null;
	const path = join(bin, 'in-browser-hub');
	const info = await lstat(path).catch(() => null);
	if (!info) return null;
	if (info.isSymbolicLink()) return resolve(bin, await readlink(path)).startsWith(resolve(home)) ? path : null;
	return (await readFile(path, 'utf8').catch(() => '')).includes(resolve(home)) ? path : null;
}

/** Takes the hub off this computer: services, command, firewall rule, data folder; synced folders only when confirmed */
async function removeAll(confirmed: boolean) {
	const interactive = Boolean(process.stdin.isTTY);
	const names = await readdir(join(home, 'instances')).catch(() => [] as string[]);
	const link = await commandLink();
	console.log('This removes the hub from this computer:');
	console.log(`  the background services and the firewall rule${names.length ? ` of ${names.join(', ')}` : ''}`);
	if (link) console.log(`  the command ${link}`);
	console.log(`  ${home} – the starter, the versions and each instance's key and state`);
	if (!confirmed) {
		if (!interactive) throw new Error('Confirm with: remove --yes');
		if (!(await ask('Remove it? [y/N] '))) return console.log('Nothing removed.');
	}
	const keep: string[] = [];
	const drop: string[] = [];
	for (const name of names) {
		const folder = (await readJson<InstanceConfig>(join(instanceDir(name), 'config.json')))?.folder;
		if (!folder || !existsSync(folder)) continue;
		const question = `Delete the synced folder of "${name}", ${folder} (${sizeText(await folderSize(folder))}), too? Your other devices keep their copy. [y/N] `;
		(interactive && (await ask(question)) ? drop : keep).push(resolve(folder));
	}
	await removeServices(names);
	if (link) await rm(link, { force: true });
	if (process.platform === 'win32') {
		const script = `$p = [Environment]::GetEnvironmentVariable('Path', 'User'); [Environment]::SetEnvironmentVariable('Path', ((($p -split ';') | Where-Object { $_ -and $_ -ne '${home.replace(/'/g, "''")}' }) -join ';'), 'User')`;
		spawnSync('powershell.exe', ['-NoProfile', '-Command', script], { stdio: 'ignore', windowsHide: true });
	}
	for (const folder of drop) await rm(folder, { recursive: true, force: true });
	await removeExcept(resolve(home), keep);
	console.log('\nThe hub is removed.');
	for (const folder of keep) console.log(`Kept: ${folder}`);
	console.log('Remove this computer in Files under "Your devices" too, so your devices stop waiting for it. Node.js stays installed.');
}

const HELP = `in-browser hub: keeps your files syncing with your devices while no browser is open.

  pair <name> [--folder <dir>] [--name <device name>] [--exclude <folder>]…
                        add this computer as a device; asks for the link "Add device" shows in
                        Files (it may also follow the name, but then stays in the shell's history);
                        --exclude leaves a folder of My files out (repeat it for more)
  listen <name> --host <host name[:port]> [--port <port>] (--cert <file> --key <file> | --behind-proxy)
                        make the instance where your devices meet, in place of the site: a web server under
                        the host name your devices reach it by – with its own certificate, or behind a web
                        server that has one; --off takes it away again
  setup <name> [--folder <dir>] [--name <device name>] [--exclude <folder>]…
                        add this computer without the site: shows the address and a setup key to enter in
                        Files under "Sync" → "Meeting point" (after listen)
  friend add <name> <friend> [--limit <GB a day>]
  friend list <name>
  friend remove <name> <friend>
                        let somebody else's devices meet through this hub, with an access key of their own
  run <name>            run an instance in the foreground
  install <name>        run it in the background (systemd user service / Windows task)
  uninstall <name>      stop running it in the background (keeps its data)
  remove [--yes]        take the hub off this computer: all services, the command and the data;
                        asks for each synced folder whether it goes too (without an answer it stays)
  status [<name>]       devices and folder of one or all instances
  update                look for a new version now

Several instances (e.g. one per person) each sync their own folder as their own device.`;

async function main() {
	const [command, ...rest] = process.argv.slice(2);
	const positional = rest.filter((arg, i) => !arg.startsWith('--') && !rest[i - 1]?.startsWith('--'));
	const options: Record<string, string> = {};
	rest.forEach((arg, i) => arg.startsWith('--') && (options[arg.slice(2)] = rest[i + 1] ?? ''));
	const excluded = rest.filter((arg, i) => rest[i - 1] === '--exclude');
	if (Number(process.versions.node.split('.')[0]) < NODE_MIN) throw new Error(`Needs Node ${NODE_MIN} or newer (this is ${process.versions.node}).`);
	// The command follows the installed starter (and knows this Node as the way out); not written by `remove`
	const installed = self === join(home, 'starter.js') && command !== 'remove';
	const launcher = installed ? await writeLauncher(home, self, process.execPath, NODE_MIN) : launcherFiles(home, self, process.execPath, NODE_MIN);
	switch (command) {
		case 'pair':
			if (!positional[0]) throw new Error('Usage: pair <name>');
			return pair(positional[0], positional[1], options, excluded);
		case 'listen':
			if (!positional[0]) throw new Error('Usage: listen <name> --host <host name[:port]> …');
			return listen(positional[0], options);
		case 'setup':
			if (!positional[0]) throw new Error('Usage: setup <name>');
			return setup(positional[0], options, excluded);
		case 'friend':
			if (!positional[1]) throw new Error('Usage: friend add|list|remove <name> [<friend>]');
			return friend(positional[0], positional[1], positional[2], options);
		case 'run':
			return run(positional[0]);
		case 'install':
			await instance(checkName(positional[0]));
			return install(positional[0], launcher.service);
		case 'uninstall':
			return uninstall(checkName(positional[0]));
		case 'remove':
			return removeAll('yes' in options);
		case 'status':
			return status(positional[0]);
		case 'update': {
			const result = await updates.update();
			if (result === 'updated' && (await updates.current())?.previous) console.log('Running instances switch to the new version within a minute.');
			else if (result === 'current') console.log(`Up to date (${(await updates.current())?.commit}).`);
			else if (result === 'restart') console.log('The starter was updated; restart running instances to use it.');
			return;
		}
		default:
			console.log(HELP);
	}
}

main().catch((e: unknown) => {
	console.error(e instanceof Error ? e.message : e);
	process.exit(1);
});
