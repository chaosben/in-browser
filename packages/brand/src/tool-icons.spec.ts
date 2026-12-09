import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { BRAND } from './brand.js';
import en from './i18n/en.js';
import { iconFiles, PNG_ICONS, TOOL_ICONS } from './tool-icons.js';

const require = createRequire(import.meta.url);
const set = (name: string) => JSON.parse(readFileSync(require.resolve(`@iconify-json/${name}/icons.json`), 'utf8'));

describe('tool icons', () => {
	// `npm run icons` (vitest -u) rewrites the files after a change in tool-icons.ts
	it('static favicons and app icons match tool-icons.ts', async () => {
		const files = iconFiles(set('material-symbols'), en.tools, BRAND.suite);
		for (const [path, content] of Object.entries(files)) await expect(content).toMatchFileSnapshot(`../../../static/${path}`);
	});

	// Chrome on Android shows no SVG icon in the tab: without them a tool has none there (rendered by `npm run icons`)
	it('every icon folder has its PNG copies', () => {
		const files = iconFiles(set('material-symbols'), en.tools, BRAND.suite);
		const dirs = Object.keys(files).filter((path) => path.endsWith('favicon.svg')).map((path) => path.slice(0, -'favicon.svg'.length));
		for (const dir of dirs) for (const { name } of PNG_ICONS) expect(existsSync(`static/${dir}${name}`), `${dir}${name}`).toBe(true);
	});

	it('the UI glyph exists in the Light set', () => {
		const light = set('material-symbols-light');
		for (const icon of Object.values(TOOL_ICONS)) {
			expect(light.icons[icon.glyph] ?? light.aliases?.[icon.glyph]).toBeDefined();
			expect(icon.class).toBe(`icon-[material-symbols-light--${icon.glyph}]`);
		}
	});
});
