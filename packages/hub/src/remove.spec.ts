import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { removeExcept } from './remove.js';

let dir = '';
afterEach(() => rm(dir, { recursive: true, force: true }));

// `remove` keeps a synced folder that lies inside the data folder, with everything in it
it('removes the data folder but a kept synced folder inside it', async () => {
	dir = await mkdtemp(join(tmpdir(), 'hub-remove-'));
	const home = join(dir, 'in-browser-hub');
	const files = join(home, 'instances', 'home', 'files');
	await mkdir(join(files, 'Projects'), { recursive: true });
	await mkdir(join(home, 'instances', 'home', 'sync'), { recursive: true });
	await mkdir(join(home, 'instances', 'anna', 'files'), { recursive: true });
	await writeFile(join(files, 'Projects', 'Notes.txt'), 'mine');
	await writeFile(join(home, 'instances', 'home', 'sync', 'identity.json'), 'key');
	await writeFile(join(home, 'starter.js'), '');
	await removeExcept(home, [files]);
	expect(await readdir(home)).toEqual(['instances']);
	expect(await readdir(join(home, 'instances'))).toEqual(['home']);
	expect(await readdir(join(home, 'instances', 'home'))).toEqual(['files']);
	expect(existsSync(join(files, 'Projects', 'Notes.txt'))).toBe(true);
	await removeExcept(home, []);
	expect(existsSync(home)).toBe(false);
});
