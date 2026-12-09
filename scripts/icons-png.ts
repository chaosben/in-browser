// Part of `npm run icons`, after the SVGs are written: renders the PNG copies (`PNG_ICONS` in
// packages/brand/src/tool-icons.ts) of every `static/**/favicon.svg` and `icon-maskable.svg` with Playwright's
// Chromium – browsers that show no SVG icons (Chrome on Android) and the home screen of iOS take these.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { PNG_ICONS } from '../packages/brand/src/tool-icons.ts';

const STATIC = 'static';

const dirs = [STATIC, ...readdirSync(STATIC).map((name) => join(STATIC, name))].filter(
	(dir) => statSync(dir).isDirectory() && readdirSync(dir).includes('favicon.svg')
);

const browser = await chromium.launch();
const page = await browser.newPage();
for (const dir of dirs)
	for (const { name, size, from } of PNG_ICONS) {
		const svg = readFileSync(join(dir, from)).toString('base64');
		await page.setViewportSize({ width: size, height: size });
		await page.setContent(
			`<body style="margin:0"><img src="data:image/svg+xml;base64,${svg}" width="${size}" height="${size}" style="display:block"></body>`
		);
		await page.locator('img').evaluate((img: HTMLImageElement) => img.decode());
		await page.screenshot({ path: join(dir, name), omitBackground: true });
		console.log(join(dir, name));
	}
await browser.close();
