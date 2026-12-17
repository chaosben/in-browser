import { expect, test } from '@playwright/test';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:https';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sandboxArgs } from '../packages/hub/src/sandbox.js';
import { watchProblems } from './fixtures.js';

// The hub (the built sync process, run in its sandbox like the starter does) keeps the files while the
// browsers are closed: the laptop adds a folder and goes offline, the phone gets it later from the hub – together
// with a file written into the hub's folder by hand. It also fetches a feed the browser may not read (jobs): through
// the job file, and at once when asked on the live channel. All of them meet at the meeting point of the site's
// Worker (`wrangler dev`).

const bundleDir = join(import.meta.dirname, '..', 'build', 'hub');

test('a hub passes changes on while the other devices are offline', async ({ browser, baseURL }) => {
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

	const children: ChildProcess[] = [];
	const output: string[] = [];
	const hub = (...args: string[]) => {
		const child = spawn(process.execPath, [...sandboxArgs(bundle, sync, folder), bundle, args[0], sync, folder, ...args.slice(1)], {
			env: { ...process.env, IN_BROWSER_ORIGIN: baseURL, IN_BROWSER_JOBS_LOCAL: 'on', NODE_TLS_REJECT_UNAUTHORIZED: '0' }
		});
		child.stdout.on('data', (chunk) => output.push(String(chunk)));
		child.stderr.on('data', (chunk) => output.push(String(chunk)));
		children.push(child);
		return new Promise<number>((resolve) => child.on('exit', (code) => resolve(code ?? 1)));
	};

	const contextA = await browser.newContext({ locale: 'en-US' });
	const contextB = await browser.newContext({ locale: 'en-US' });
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

		// The phone gets both from the hub
		b = await contextB.newPage();
		problems.push(watchProblems(b));
		await b.goto('/files');
		await expect(b.getByRole('main').getByText('Projects', { exact: true })).toBeVisible({ timeout: 60_000 });
		await b.getByRole('main').getByText('Projects', { exact: true }).dblclick();
		await expect(b.getByRole('main').getByText('Notes.txt', { exact: true })).toBeVisible({ timeout: 60_000 });

		// The laptop comes back too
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
		feedServer.close();
		await contextA.close();
		await contextB.close();
		await rm(dir, { recursive: true, force: true });
	}
});

/** A port nothing listens on right now */
const freePort = () =>
	new Promise<number>((resolve) => {
		const server = createNetServer();
		server.listen(0, '127.0.0.1', () => {
			const { port } = server.address() as { port: number };
			server.close(() => resolve(port));
		});
	});

// The hub as the meeting point: it is taken in with its setup key at its own address, a second device pairs there,
// they sync, and a guest opens a share by its link and by the address with four words – none of it through the
// meeting point of the site.
test('devices meet at a hub in place of the site', async ({ browser, baseURL }) => {
	test.setTimeout(180_000);
	const bundle = join(bundleDir, (await readdir(bundleDir)).find((name) => /^peer-.*\.js$/.test(name))!);
	const dir = await mkdtemp(join(tmpdir(), 'hub-meet-e2e-'));
	const sync = join(dir, 'sync');
	const folder = join(dir, 'files');
	await mkdir(sync);
	await mkdir(folder);
	const port = await freePort();
	const host = `localhost:${port}`;

	const children: ChildProcess[] = [];
	const output: string[] = [];
	const hub = (...args: string[]) => {
		const child = spawn(process.execPath, [...sandboxArgs(bundle, sync, folder), bundle, args[0], sync, folder, ...args.slice(1)], {
			env: { ...process.env, IN_BROWSER_ORIGIN: baseURL, IN_BROWSER_HUB_WEB: JSON.stringify({ host, port }) }
		});
		child.stdout.on('data', (chunk) => output.push(String(chunk)));
		child.stderr.on('data', (chunk) => output.push(String(chunk)));
		children.push(child);
		return new Promise<number>((resolve) => child.on('exit', (code) => resolve(code ?? 1)));
	};

	const contexts = await Promise.all([1, 2, 3].map(() => browser.newContext({ locale: 'en-US' })));
	const [a, b, c] = await Promise.all(contexts.map((context) => context.newPage()));
	const problems = [watchProblems(a), watchProblems(b), watchProblems(c)];
	// Every way into a room of the site's meeting point (the hub's are at its own address)
	const atSite: string[][] = [a, b, c].map((page) => {
		const seen: string[] = [];
		page.on('websocket', (socket) => socket.url().startsWith(baseURL!.replace(/^http/, 'ws')) && seen.push(socket.url()));
		return seen;
	});
	const openPanel = async (page: typeof a, id: string) => {
		const button = page.locator(`[data-panel="${id}"]`);
		if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
		await expect(page.getByTestId('panel')).toBeVisible();
	};

	try {
		// The laptop sets up its devices – alone so far
		await a.goto('/files');
		await a.locator('[data-tab="sync"]').click();
		await a.locator('[data-command="syncSettings"]:visible').click();
		await a.getByRole('button', { name: 'Connect devices' }).click();
		await a.getByRole('button', { name: 'Next' }).click();
		await a.getByLabel('Name of this device').fill('Laptop');
		await a.getByRole('button', { name: 'Next' }).click();
		await a.getByRole('button', { name: 'Close', exact: true }).click();

		// The hub waits at its own address with a setup key
		const setup = hub('setup', '', 'Server');
		await expect.poll(() => /Setup key:\s+([0-9A-Z-]+)/.exec(output.join(''))?.[1] ?? '', { timeout: 30_000 }).not.toBe('');
		const setupKey = /Setup key:\s+([0-9A-Z-]+)/.exec(output.join(''))![1];

		// A closed room lets nobody in
		expect(await a.evaluate((url) => new Promise((resolve) => ((new WebSocket(url).onclose = (event) => resolve(event.code)))), `ws://${host}/meet/${'0'.repeat(64)}?lane=main&token=${'A'.repeat(43)}`)).toBe(1006);
		problems[0].length = 0;

		// The laptop names the hub as its meeting point
		await expect(a.getByTestId('meeting-place')).toContainText('in-browser’s meeting point');
		await a.getByRole('button', { name: 'Own hub …' }).click();
		const place = a.getByRole('dialog').filter({ hasText: 'Meet at a hub' });
		await place.getByLabel('Address of the hub').fill(host);
		await place.getByLabel('Setup key or access key').fill(setupKey);
		await place.getByRole('button', { name: 'Check' }).click();
		await expect(place.getByTestId('place-result')).toContainText('A new hub waits here');
		const before = atSite[0].length;
		await place.getByRole('button', { name: 'Meet here' }).click();
		await expect(a.getByTestId('meeting-place')).toContainText(`your hub ${host}`, { timeout: 30_000 });
		expect(await setup, output.join('')).toBe(0);
		void hub('run');
		await expect(a.getByRole('contentinfo').getByRole('button', { name: 'Sync status: 1 of 1 devices connected' })).toBeVisible({ timeout: 60_000 });
		// Between `setup` and `run` the hub was away: the laptop's tries in that time failed, as they should
		problems[0].length = 0;

		// A folder of the laptop reaches the hub's folder
		await a.evaluate(async () => {
			const root = await (await navigator.storage.getDirectory()).getDirectoryHandle('files', { create: true });
			const trip = await root.getDirectoryHandle('Trip', { create: true });
			const writable = await (await trip.getFileHandle('plan.txt', { create: true })).createWritable();
			await writable.write('day 1: lake');
			await writable.close();
		});
		await a.reload();
		await a.locator('[data-tab="sync"]').click();
		await expect.poll(() => existsSync(join(folder, 'Trip', 'plan.txt')), { timeout: 60_000 }).toBe(true);

		// The phone pairs at the hub: the link names it
		await a.locator('[data-command="addDevice"]:visible').click();
		const key = (await a.getByRole('dialog').locator('code').textContent())!.trim();
		await expect(a.getByRole('dialog')).toContainText(`Your devices meet at ${host}`);
		await b.goto(`/files#pair=${key.replace(/-/g, '')}&at=${encodeURIComponent(host)}`);
		await b.getByLabel('Name of this device').fill('Phone');
		await b.getByRole('button', { name: 'Connect', exact: true }).click();
		await b.getByRole('dialog', { name: 'Choose what this device syncs' }).getByRole('button', { name: 'Start syncing' }).click();
		await expect(a.getByText('Phone was added.')).toBeVisible({ timeout: 30_000 });
		await a.getByRole('button', { name: 'Close', exact: true }).click();
		await expect(b.getByRole('contentinfo').getByRole('button', { name: 'Sync status: 2 of 2 devices connected' })).toBeVisible({ timeout: 60_000 });
		// …and the phone gets the folder
		await expect(b.getByRole('main').getByText('Trip', { exact: true })).toBeVisible({ timeout: 60_000 });

		// A guest opens a share of the laptop by its link: through the hub
		await openPanel(a, 'shares');
		const shares = a.getByTestId('panel').getByRole('region', { name: 'Shares' });
		await shares.getByRole('button', { name: 'Share a folder …' }).click();
		const picker = a.getByRole('dialog').filter({ hasText: 'Choose a folder to share' });
		await picker.getByRole('option', { name: 'Trip' }).dblclick();
		await picker.getByRole('button', { name: 'Share this folder' }).click();
		const dialog = a.getByRole('dialog').filter({ hasText: 'Share “Trip”' });
		await dialog.getByRole('button', { name: 'Share', exact: true }).click();
		const link = await dialog.getByRole('textbox').inputValue();
		expect(link).toContain(`&at=${encodeURIComponent(host)}`);
		await c.goto(link.replace(/^https?:\/\/[^/]+/, ''));
		const question = c.getByRole('dialog').filter({ hasText: 'Open this share?' });
		await expect(question).toContainText(`The connection runs through ${host}.`);
		await question.getByRole('button', { name: 'Open share' }).click();
		await expect(c.getByRole('option', { name: 'plan.txt' })).toBeVisible({ timeout: 30_000 });
		await expect(dialog.getByText('Guest connected.')).toBeVisible({ timeout: 30_000 });

		// …and, in a browser that has none yet, by the address with four words: the hub leads into Files
		await openPanel(c, 'folders');
		await c.getByTestId('panel').getByText('Trip from Laptop', { exact: true }).click({ button: 'right' });
		await c.getByRole('menuitem', { name: 'Disconnect' }).click();
		await dialog.getByRole('button', { name: 'Show four words' }).click();
		const address = (await dialog.getByTestId('share-words-address').textContent())!.trim();
		expect(address).toMatch(new RegExp(`^http://${host}/w/[a-z]+(-[a-z]+){3}$`));
		await c.goto(address);
		const words = c.getByRole('dialog').filter({ hasText: 'Open a share' });
		await expect(words.getByLabel('Hub of whoever shares')).toHaveValue(host);
		await words.getByRole('button', { name: 'Open', exact: true }).click();
		await expect(c.getByRole('option', { name: 'plan.txt' })).toBeVisible({ timeout: 30_000 });

		// Nothing of it went through the site's meeting point: the laptop not since it moved, the others never
		expect(atSite[0].slice(before)).toEqual([]);
		expect(atSite[1]).toEqual([]);
		expect(atSite[2]).toEqual([]);
		expect(problems.flat()).toEqual([]);
	} catch (e) {
		console.log(output.join(''));
		throw e;
	} finally {
		for (const child of children) child.kill();
		for (const context of contexts) await context.close();
		await rm(dir, { recursive: true, force: true });
	}
});
