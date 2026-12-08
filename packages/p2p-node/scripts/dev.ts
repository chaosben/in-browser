import { spawn } from 'node:child_process';
import { mkdir, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { PAIR_LINK } from '../src/ipc.ts';
import { sandboxArgs } from '../src/sandbox.ts';

// A p2p-node for development (`npm run p2p-node:dev [-- <name>]`): builds the sync process, pairs it with the
// browser on localhost the first time (asks for the link of "Add device" in Files) and runs it in its sandbox, with
// its state and folder in `.p2p-dev/<name>/`. Random WebRTC ports (no clash with an installed node, no UPnP) and the
// debug log; environment variables already set win (`IN_BROWSER_JOBS_LOCAL=on`, `IN_BROWSER_RELAYS`).

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const name = process.argv[2] || 'dev';
if (!/^[\w-]+$/.test(name)) {
	console.error('Usage: npm run p2p-node:dev [-- <name>] (letters, digits, - and _)');
	process.exit(2);
}
const sync = join(root, '.p2p-dev', name, 'sync');
const folder = join(root, '.p2p-dev', name, 'files');
const env = { IN_BROWSER_ICE_PORTS: 'off', IN_BROWSER_DEBUG: '1', ...process.env };

/** Runs a command to its end; resolves to its exit code and output (`capture`), or passes the output through */
function exec(args: string[], options: { capture?: boolean; env?: NodeJS.ProcessEnv } = {}) {
	const child = spawn(process.execPath, args, { cwd: root, env: options.env ?? env, stdio: options.capture ? 'pipe' : 'inherit' });
	let output = '';
	child.stdout?.on('data', (chunk) => (output += chunk));
	child.stderr?.on('data', (chunk) => (output += chunk));
	// Ctrl+C reaches the child too (same process group); wait for it to stop on its own
	const ignore = () => {};
	process.on('SIGINT', ignore);
	return new Promise<{ code: number; output: string }>((done) =>
		child.on('exit', (code, signal) => {
			process.off('SIGINT', ignore);
			done({ code: code ?? (signal ? 1 : 0), output });
		})
	);
}

if ((await exec([join(root, 'packages', 'p2p-node', 'scripts', 'build.ts')])).code !== 0) process.exit(1);
const bundleDir = join(root, 'build', 'p2p-node');
const bundle = join(bundleDir, (await readdir(bundleDir)).find((file) => /^peer-.*\.js$/.test(file))!);
await mkdir(sync, { recursive: true, mode: 0o700 });
await mkdir(folder, { recursive: true });
const peer = (command: string, ...rest: string[]) => [...sandboxArgs(bundle, sync, folder), bundle, command, sync, folder, ...rest];

const status = await exec(peer('status'), { capture: true });
if (status.code !== 0) {
	process.stderr.write(status.output);
	process.exit(status.code);
}
if (/Removed from its devices/.test(status.output)) {
	console.error(`Removed from its devices – delete ${join(root, '.p2p-dev', name)} or use another name.`);
	process.exit(1);
}
if (/Not paired yet/.test(status.output)) {
	// The link is a key: in the environment, not in the list of processes
	const input = createInterface({ input: process.stdin, output: process.stdout });
	const link = (await input.question('Link from "Add device" in Files (on localhost): ')).trim();
	input.close();
	const paired = await exec(peer('pair', '', `${name} (dev)`), { env: { ...env, [PAIR_LINK]: link } });
	if (paired.code !== 0) process.exit(paired.code);
}
console.log(`Synced folder: ${folder}`);
process.exit((await exec(peer('run'))).code);
