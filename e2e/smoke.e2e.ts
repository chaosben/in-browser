import { expect, test } from './fixtures.js';
import { formPdf } from './pdf.js';

// Every page loads without errors and shows its header; unknown paths get the 404 page

const TOOLS = [
	{ path: '/files', name: 'Files' },
	{ path: '/text-editor', name: 'Text Editor' },
	{ path: '/screen-capture', name: 'Screen Capture' },
	{ path: '/pdf-editor', name: 'PDF Editor' },
	{ path: '/jwl-files', name: 'JWL Files' },
	{ path: '/start', name: 'Start Page' },
	{ path: '/media-player', name: 'Media Player' }
];

test('overview, every tool and the 404 page load', async ({ page, problems }) => {
	await page.goto('/');
	for (const tool of TOOLS) await expect(page.locator(`a[href="${tool.path}"]`).first()).toBeVisible();
	// The version is shown here (not in the tools)
	await expect(page.getByRole('contentinfo').getByText(/^Version /)).toBeVisible();
	// …and the licenses of the third-party software it ships, as of this build
	await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Licenses' })).toHaveAttribute(
		'href',
		/\/blob\/[0-9a-f]+\/THIRD_PARTY_LICENSES\.md$/
	);

	// The launcher installs as the app of the whole suite
	await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
	// Nothing used yet, so no “Recently used”
	await expect(page.getByRole('heading', { name: 'Recently used' })).toHaveCount(0);

	// The search filters live, also by keywords and German words
	const search = page.getByRole('searchbox', { name: 'Search tools' });
	const tiles = page.locator('main section[aria-labelledby^="category-"] a');
	await search.fill('screen recorder');
	await expect(tiles).toHaveText([/Screen Capture/]);
	await search.fill('notizbuch');
	await expect(tiles).toHaveText([/PDF Editor/]);
	await search.fill('xyz');
	await expect(page.getByRole('status')).toHaveText('No tool matches “xyz”.');
	await search.fill('');
	await expect(page.getByRole('heading', { name: /^Writing/ })).toBeVisible();

	// One tab through every tool and back, never loaded anew: what lives as long as the tab (the syncs and their
	// connections) stays, and the one policy of the site allows what each tool needs – also from the overview
	await page.evaluate(() => ((window as unknown as { sameTab: boolean }).sameTab = true));
	expect(await page.evaluate(() => (document as unknown as { featurePolicy: { allowsFeature(name: string): boolean } }).featurePolicy.allowsFeature('display-capture'))).toBe(true);
	for (const tool of TOOLS) {
		await page.locator(`main section[aria-labelledby^="category-"] a[href="${tool.path}"]`).click();
		await expect(page.getByRole('banner').getByText(tool.name, { exact: true })).toBeVisible();
		await expect(page.getByRole('contentinfo').getByText(/^Version /)).toHaveCount(0);
		// Help window: F1 opens it, the button closes it again
		await page.keyboard.press('F1');
		const help = page.getByRole('dialog', { name: 'Help' });
		await expect(help).toBeVisible();
		await expect(help.getByRole('link', { name: 'Open as page' })).toHaveAttribute('href', `/help${tool.path}`);
		await page.getByRole('banner').getByRole('button', { name: 'Help' }).click();
		await expect(help).toBeHidden();
		await page.getByRole('banner').locator('a[href="/"]').click();
		await expect(search).toBeVisible();
	}
	expect(await page.evaluate(() => (window as unknown as { sameTab?: boolean }).sameTab)).toBe(true);

	// Every tool records itself: the most recent first (five of them)
	const recent = page.getByRole('region', { name: 'Recently used' }).getByRole('link');
	await expect(recent).toHaveText([...TOOLS].reverse().slice(0, 5).map((tool) => new RegExp(tool.name)));

	// Help pages: the first one with its search, a suite page and the help of a tool
	await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
	await expect(page).toHaveURL(/\/help$/);
	await page.getByRole('searchbox', { name: 'Search help' }).fill('forwarding');
	await page.getByRole('link', { name: /Hub.*Network/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hub: an always-on device');
	await expect(page.getByText('curl -fsSL https://in-browser.org/hub/install.sh | sh')).toBeVisible();
	await page.goto('/help/pdf-editor');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('PDF Editor help');
	await expect(page.getByRole('link', { name: 'Open PDF Editor' })).toHaveAttribute('href', '/pdf-editor');

	// The privacy page from the footer, with the meeting point the sync uses
	await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy');
	await expect(page.getByText('The meeting point of your devices, run by', { exact: false })).toBeVisible();

	const response = await page.goto('/does-not-exist');
	expect(response?.status()).toBe(404);
	// The browser logs the intended 404 itself
	problems.splice(0, problems.length, ...problems.filter((p) => !p.includes('status of 404')));
});

// Another app shares with the installed suite (Android): the Service Worker takes the POST, the file opens in its
// tool once the user said where to keep it, shared text becomes a new text
test('files and text shared to the suite arrive in their tool', async ({ page }) => {
	await page.goto('/files');
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
		if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
	});
	const share = async (fill: (form: import('@playwright/test').Locator) => Promise<void>) => {
		await page.evaluate(() => {
			const form = document.createElement('form');
			form.method = 'post';
			form.action = '/files?share-target';
			form.enctype = 'multipart/form-data';
			form.id = 'share';
			for (const [name, type] of [['files', 'file'], ['text', 'text']]) {
				const input = document.createElement('input');
				input.name = name;
				input.type = type;
				form.append(input);
			}
			document.body.append(form);
		});
		await fill(page.locator('#share'));
		await page.locator('#share').evaluate((form: HTMLFormElement) => form.submit());
	};

	const pdf = await formPdf();
	await share((form) => form.locator('input[type=file]').setInputFiles({ name: 'Shared.pdf', mimeType: 'application/pdf', buffer: pdf }));
	await expect(page.getByRole('dialog').getByText('Where should the file be kept?')).toBeVisible();
	await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).toHaveURL(/\/pdf-editor\/editor\?path=%2FShared\.pdf$/);

	await page.goto('/files');
	await share((form) => form.locator('input[name=text]').fill('Shared words'));
	await expect(page).toHaveURL(/\/text-editor\/editor\?draft=/);
	await expect(page.locator('.cm-content')).toHaveText('Shared words');
});
