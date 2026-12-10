import type { Page } from '@playwright/test';
import { expect, test, watchProblems } from './fixtures.js';
import { fakeRelay } from './relay.js';
import { shot } from './pdf.js';

// The Media Player: a folder plays in name order, “Save as playlist …” keeps it as a playlist, which opens and is
// changed in the panel “Playlist” (saved by itself). Then a paired phone steers it as a remote control and shows the
// current picture from its own copy. What the player decides (remote leads, falls silent) is in `player.spec.ts`,
// playlist files in `playlist.spec.ts`.

/** A folder of My files with two pictures and a second of silence */
async function holiday(page: Page) {
	await page.evaluate(async () => {
		const root = await (await navigator.storage.getDirectory()).getDirectoryHandle('files', { create: true });
		const folder = await root.getDirectoryHandle('Holiday', { create: true });
		const put = async (name: string, blob: Blob) => {
			const writable = await (await folder.getFileHandle(name, { create: true })).createWritable();
			await writable.write(blob);
			await writable.close();
		};
		for (const [name, color] of [
			['1 beach.png', '#f59e0b'],
			['2 hills.png', '#16a34a']
		]) {
			const canvas = new OffscreenCanvas(320, 180);
			const g = canvas.getContext('2d')!;
			g.fillStyle = color;
			g.fillRect(0, 0, 320, 180);
			await put(name, await canvas.convertToBlob({ type: 'image/png' }));
		}
		// WAV, 8 kHz, 8 bit, mono, 1 s of silence
		const n = 8000;
		const wav = new DataView(new ArrayBuffer(44 + n));
		const text = (at: number, s: string) => [...s].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));
		text(0, 'RIFF');
		wav.setUint32(4, 36 + n, true);
		text(8, 'WAVEfmt ');
		wav.setUint32(16, 16, true);
		wav.setUint16(20, 1, true);
		wav.setUint16(22, 1, true);
		wav.setUint32(24, 8000, true);
		wav.setUint32(28, 8000, true);
		wav.setUint16(32, 1, true);
		wav.setUint16(34, 8, true);
		text(36, 'data');
		wav.setUint32(40, n, true);
		for (let i = 0; i < n; i++) wav.setUint8(44 + i, 128);
		await put('3 waves.wav', new Blob([wav.buffer], { type: 'audio/wav' }));
	});
}

async function readText(page: Page, path: string[]): Promise<string> {
	return page.evaluate(async (parts) => {
		let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('files');
		for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part);
		return (await (await dir.getFileHandle(parts.at(-1)!)).getFile()).text();
	}, path);
}

test('plays a folder, keeps it as a playlist and changes the playlist', async ({ page }) => {
	test.setTimeout(60_000);
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/media-player');
	await holiday(page);
	await page.goto('/media-player/player?path=%2FHoliday');

	const stage = page.locator('[data-player-screen]');
	await expect(stage.getByRole('img', { name: '1 beach.png' })).toBeVisible();
	await expect(page.getByRole('contentinfo').getByText('1 / 3')).toBeVisible();
	const queue = page.getByRole('listbox', { name: 'Playlist' });
	await expect(queue.getByRole('option')).toHaveCount(3);
	await shot(page, 'media-player');

	// → goes on; a click in the panel plays a piece
	await page.keyboard.press('ArrowRight');
	await expect(stage.getByRole('img', { name: '2 hills.png' })).toBeVisible();
	await queue.getByRole('option', { name: '3 waves.wav' }).dblclick();
	await expect(page.getByRole('contentinfo').getByText('3 / 3')).toBeVisible();
	// A folder's list is changed for this playing: moved up, the file stays where it is
	await page.keyboard.press('Alt+ArrowUp');
	await expect(queue.getByRole('option').nth(1)).toHaveText('3 waves.wav');

	// “Save as playlist …”: places relative to the playlist, opened from the toast
	await page.getByRole('tab', { name: 'File' }).click();
	await page.locator('[data-command="saveAs"]:visible').click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect.poll(() => readText(page, ['Holiday', 'Holiday.m3u8']).catch(() => '')).toBe('#EXTM3U\n1 beach.png\n3 waves.wav\n2 hills.png\n');
	await page.getByRole('button', { name: 'Open', exact: true }).click();
	await page.waitForURL(/Holiday.m3u8/);
	await expect(queue.getByRole('option')).toHaveCount(3);

	// Moving and removing are saved by themselves
	await queue.getByRole('option', { name: '2 hills.png' }).click();
	await page.keyboard.press('Alt+ArrowUp');
	await expect.poll(() => readText(page, ['Holiday', 'Holiday.m3u8']), { timeout: 10_000 }).toBe('#EXTM3U\n1 beach.png\n2 hills.png\n3 waves.wav\n');
	await page.keyboard.press('Delete');
	await expect(page.getByText('Removed from the playlist.', { exact: true })).toBeVisible();
	await expect(queue.getByRole('option')).toHaveCount(2);
	await expect.poll(() => readText(page, ['Holiday', 'Holiday.m3u8']), { timeout: 10_000 }).toBe('#EXTM3U\n1 beach.png\n3 waves.wav\n');
	await shot(page, 'media-player-playlist');
});

test('a paired phone steers the player and shows the current picture from its own copy', async ({ browser }) => {
	test.setTimeout(150_000);
	const relay = fakeRelay();
	const laptopContext = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 800 } });
	const phoneContext = await browser.newContext({ locale: 'en-US', viewport: { width: 390, height: 844 }, hasTouch: true });
	await relay.attach(laptopContext);
	await relay.attach(phoneContext);
	const laptop = await laptopContext.newPage();
	const phone = await phoneContext.newPage();
	const problems = [laptop, phone].map(watchProblems);

	// The laptop has the folder and pairs with the phone, which syncs everything
	await laptop.goto('/files');
	await holiday(laptop);
	await laptop.locator('[data-tab="sync"]').click();
	await laptop.locator('[data-command="syncSettings"]:visible').click();
	await laptop.getByRole('button', { name: 'Connect devices' }).click();
	await laptop.getByRole('button', { name: 'Next' }).click();
	await laptop.getByLabel('Name of this device').fill('Laptop');
	await laptop.getByRole('button', { name: 'Next' }).click();
	const key = (await laptop.getByRole('dialog').locator('code').textContent())!.trim();
	await phone.goto(`/files#pair=${key.replace(/-/g, '')}`);
	await phone.getByLabel('Name of this device').fill('Phone');
	await phone.getByRole('button', { name: 'Connect', exact: true }).click();
	const choose = phone.getByRole('dialog', { name: 'Choose what this device syncs' });
	await expect(choose).toBeVisible({ timeout: 30_000 });
	await choose.getByRole('button', { name: 'Start syncing' }).click();
	await expect.poll(() => readText(phone, ['Holiday', '2 hills.png']).then((t) => t.length, () => 0), { timeout: 30_000 }).toBeGreaterThan(0);

	// The laptop plays the folder; long pictures, so nothing moves on by itself
	await laptop.goto('/media-player/player?path=%2FHoliday');
	await laptop.evaluate(() => localStorage.setItem('media-player:seconds', '600'));
	await laptop.reload();
	const stage = laptop.locator('[data-player-screen]');
	await expect(stage.getByRole('img', { name: '1 beach.png' })).toBeVisible();

	// The phone is offered the remote control and shows the picture from its own copy
	await phone.getByRole('button', { name: 'Remote control' }).click({ timeout: 45_000 });
	await phone.waitForURL(/\/media-player\/remote/);
	await expect(phone.locator('[data-remote-current]').getByRole('img', { name: '1 beach.png' })).toBeVisible({ timeout: 30_000 });
	await expect(phone.locator('[data-remote-next]').getByRole('img', { name: '2 hills.png' })).toBeVisible();
	await shot(phone, 'media-player-remote');

	// It steers: next on the phone, the laptop follows; the laptop's own keys wait meanwhile
	await phone.getByRole('button', { name: 'Next', exact: true }).click();
	await expect(stage.getByRole('img', { name: '2 hills.png' })).toBeVisible({ timeout: 10_000 });
	await expect(phone.locator('[data-remote-current]').getByRole('img', { name: '2 hills.png' })).toBeVisible();
	await expect(laptop.getByText('Steered by a remote control')).toBeVisible();
	await laptop.keyboard.press('ArrowLeft');
	await expect(stage.getByRole('img', { name: '2 hills.png' })).toBeVisible();

	// Leaving: the laptop takes its keys again
	await phone.getByRole('button', { name: 'End remote control' }).click();
	await expect(laptop.getByText('Steered by a remote control')).toHaveCount(0, { timeout: 10_000 });
	await laptop.keyboard.press('ArrowLeft');
	await expect(stage.getByRole('img', { name: '1 beach.png' })).toBeVisible();

	await phoneContext.close();
	await laptopContext.close();
	expect(problems.flat(), 'console errors, exceptions or CSP violations').toEqual([]);
});
