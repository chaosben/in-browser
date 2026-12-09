import { spawnSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { posixLauncher } from './launcher.js';

// The command must keep working when Node versions come and go: it takes the newest one at every start. Fake Node
// programs answer the version question and otherwise print who ran. Versions far above any real Node on the test
// machine (its /usr/bin/node is a candidate too).
describe.skipIf(process.platform === 'win32')('launcher', () => {
	let dir = '';
	afterEach(() => rm(dir, { recursive: true, force: true }));

	async function fakeNode(path: string, version: string) {
		await mkdir(join(path, '..'), { recursive: true });
		await writeFile(path, `#!/bin/sh\nif [ "$1" = -p ]; then echo ${version}; else echo "ran $0 $*"; fi\n`);
		await chmod(path, 0o755);
	}

	async function launch(min: number) {
		const script = join(dir, 'in-browser-hub');
		await writeFile(script, posixLauncher(join(dir, 'data'), join(dir, "it's", 'starter.js'), join(dir, 'gone', 'node'), min));
		return spawnSync('sh', [script, 'run', 'home'], { encoding: 'utf8', env: { HOME: dir, PATH: `${join(dir, 'bin')}:/usr/bin:/bin` } });
	}

	it('runs the starter with the newest Node of the PATH and the version managers', async () => {
		dir = await mkdtemp(join(tmpdir(), 'hub-launcher-'));
		await fakeNode(join(dir, 'bin', 'node'), '200.1.0');
		await fakeNode(join(dir, '.nvm', 'versions', 'node', 'v200.10.2', 'bin', 'node'), '200.10.2');
		await fakeNode(join(dir, '.nvm', 'versions', 'node', 'v200.9.9', 'bin', 'node'), '200.9.9');
		const result = await launch(200);
		expect(result.status).toBe(0);
		expect(result.stdout.trim()).toBe(`ran ${join(dir, '.nvm', 'versions', 'node', 'v200.10.2', 'bin', 'node')} ${join(dir, "it's", 'starter.js')} run home`);
	});

	it('says what is missing when no Node is new enough', async () => {
		dir = await mkdtemp(join(tmpdir(), 'hub-launcher-'));
		const result = await launch(900);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain('needs Node.js 900 or newer');
	});
});
