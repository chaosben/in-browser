import { expect, test } from '@playwright/test';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sandboxArgs } from '../packages/hub/src/sandbox.js';
import { watchProblems } from './fixtures.js';
import { fakeRelay } from './relay.js';

// The hub (the built sync process, run in its sandbox like the starter does) keeps the files while the
// browsers are closed: the laptop adds a folder and goes offline, the phone gets it later from the hub – together
// with a file written into the hub's folder by hand. It also fetches a feed the browser may not read (jobs): through
// the job file, and at once when asked on the live channel. Without relays, the browsers then reach the hub directly
// and find each other through it (meeting point, `meet.ts`).

const bundleDir = join(import.meta.dirname, '..', 'build', 'hub');

test('a hub passes changes on while the other devices are offline', async ({ browser }) => {
	test.setTimeout(150_000);
	const bundle = join(bundleDir, (await readdir(bundleDir)).find((name) => /^peer-.*\.js$/.test(name))!);
	const dir = await mkdtemp(join(tmpdir(), 'hub-e2e-'));
	const sync = join(dir, 'sync');
	const folder = join(dir, 'files');
	await mkdir(sync);
	await mkdir(folder);

	// A feed on this computer whose server keeps web pages out (no CORS header, a certificate only the hub is told to
	// accept): only the hub can fetch it
	execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=localhost', '-days', '1', '-keyout', join(dir, 'key.pem'), '-out', join(dir, 'cert.pem')], { stdio: 'ignore' });
	let feedTitle = 'First news';
	const feedServer = createServer({ key: await readFile(join(dir, 'key.pem')), cert: await readFile(join(dir, 'cert.pem')) }, (_req, res) => {
		res.writeHead(200, { 'content-type': 'application/rss+xml' });
		res.end(`<rss version="2.0"><channel><title>Local news</title><item><title>${feedTitle}</title><link>https://example.org/${encodeURIComponent(feedTitle)}</link></item></channel></rss>`);
	});
	await new Promise<void>((resolve) => feedServer.listen(0, 'localhost', resolve));
	const feedUrl = `https://localhost:${(feedServer.address() as { port: number }).port}/feed.xml`;

	const relay = fakeRelay();
	const relayUrl = await relay.listen();
	const children: ChildProcess[] = [];
	const output: string[] = [];
	const hub = (...args: string[]) => {
		const child = spawn(process.execPath, [...sandboxArgs(bundle, sync, folder), bundle, args[0], sync, folder, ...args.slice(1)], {
			env: { ...process.env, IN_BROWSER_RELAYS: relayUrl, IN_BROWSER_ICE_PORTS: 'off', IN_BROWSER_JOBS_LOCAL: 'on', NODE_TLS_REJECT_UNAUTHORIZED: '0' }
		});
		child.stdout.on('data', (chunk) => output.push(String(chunk)));
		child.stderr.on('data', (chunk) => output.push(String(chunk)));
		children.push(child);
		return new Promise<number>((resolve) => child.on('exit', (code) => resolve(code ?? 1)));
	};

	const contextA = await browser.newContext({ locale: 'en-US' });
	const contextB = await browser.newContext({ locale: 'en-US' });
	await relay.attach(contextA);
	await relay.attach(contextB);
	let a = await contextA.newPage();
	let b = await contextB.newPage();
	const problems = [watchProblems(a), watchProblems(b)];

	try {
		// The laptop sets up the devices and adds the phone
		await a.goto('/files');
		await a.locator('[data-tab="sync"]').click();
		await a.locator('[data-command="syncSettings"]:visible').click();
		await a.getByRole('button', { name: 'Connect devices' }).click();
		await a.getByRole('button', { name: 'Next' }).click();
		await a.getByLabel('Name of this device').fill('Laptop');
		await a.getByRole('button', { name: 'Next' }).click();
		let key = (await a.getByRole('dialog').locator('code').textContent())!.trim();
		await b.goto(`/files#pair=${key.replace(/-/g, '')}`);
		await b.getByLabel('Name of this device').fill('Phone');
		await b.getByRole('button', { name: 'Connect', exact: true }).click();
		// The phone looks first, then syncs everything
		await b.getByRole('dialog', { name: 'Choose what this device syncs' }).getByRole('button', { name: 'Start syncing' }).click();

		// …and the hub, with a new key
		await a.getByRole('button', { name: 'Add another device' }).click();
		await expect(a.getByRole('dialog').locator('code')).not.toHaveText(key);
		key = (await a.getByRole('dialog').locator('code').textContent())!.trim();
		expect(await hub('pair', `http://localhost/files#pair=${key.replace(/-/g, '')}`, 'Server'), output.join('')).toBe(0);
		await expect(a.getByText('Server was added.')).toBeVisible({ timeout: 30_000 });
		await a.getByRole('button', { name: 'Close', exact: true }).click();
		await a.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).last().click();

		void hub('run');
		await expect(a.getByRole('contentinfo').getByRole('button', { name: 'Sync status: 2 of 2 devices connected' })).toBeVisible({ timeout: 60_000 });

		// The phone goes offline; the laptop adds a folder, the hub takes it, then the laptop goes offline too
		await b.close();
		// A feeds widget: the browser can't read the feed, the hub fetches it through the job file
		await a.goto('/start');
		await a.getByRole('button', { name: 'Feeds' }).click();
		await a.getByRole('textbox', { name: 'Address of a feed' }).fill(feedUrl);
		await a.getByRole('button', { name: 'Add', exact: true }).click();
		await expect(a.getByText(/Only a hub can fetch this feed|Your hub fetches it/).first()).toBeVisible({ timeout: 30_000 });
		await a.getByRole('button', { name: 'Done' }).click();
		await expect(a.getByRole('link', { name: /First news/ })).toBeVisible({ timeout: 60_000 });
		// …and at once when asked: “Refresh” asks the hub on the live channel
		feedTitle = 'Second news';
		await a.getByTestId('ribbon').getByRole('tab', { name: 'Start', exact: true }).click();
		await a.locator('[data-command="refresh"]:visible').click();
		await expect(a.getByRole('link', { name: /Second news/ })).toBeVisible({ timeout: 20_000 });
		// The browser's own tries failed, as they should (the server keeps web pages out)
		problems[0].splice(0, problems[0].length, ...problems[0].filter((p) => !p.includes('localhost:') && !p.includes('Failed to load resource')));
		await a.goto('/files');

		await a.locator('[data-tab="home"]').click();
		await a.locator('[data-command="newFolder"]:visible').click();
		const input = a.getByRole('textbox', { name: /name/i });
		await input.fill('Projects');
		await input.press('Enter');
		await expect.poll(() => existsSync(join(folder, 'Projects')), { timeout: 60_000 }).toBe(true);
		await a.close();

		// Edited by hand in the hub's folder while both browsers are closed
		await writeFile(join(folder, 'Projects', 'Notes.txt'), 'from the hub');

		// No relay passes anything on now: the phone reaches the hub with its ticket and gets both from it
		relay.silence();
		b = await contextB.newPage();
		problems.push(watchProblems(b));
		await b.goto('/files');
		await expect(b.getByRole('main').getByText('Projects', { exact: true })).toBeVisible({ timeout: 60_000 });
		await b.getByRole('main').getByText('Projects', { exact: true }).dblclick();
		await expect(b.getByRole('main').getByText('Notes.txt', { exact: true })).toBeVisible({ timeout: 60_000 });

		// The laptop comes back too and finds the phone through the hub
		a = await contextA.newPage();
		problems.push(watchProblems(a));
		await a.goto('/files');
		await expect(a.getByRole('contentinfo').getByRole('button', { name: 'Sync status: 2 of 2 devices connected' })).toBeVisible({ timeout: 30_000 });

		expect(problems.flat()).toEqual([]);
	} catch (e) {
		console.log(output.join(''));
		throw e;
	} finally {
		for (const child of children) child.kill();
		relay.close();
		feedServer.close();
		await contextA.close();
		await contextB.close();
		await rm(dir, { recursive: true, force: true });
	}
});
