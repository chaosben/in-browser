import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NOT_CONTACTED, THIRD_PARTIES } from './third-parties';

const root = new URL('../../', import.meta.url);

/** Shipped code of the site and the hub – no specs, no generated types, no texts (they name servers, they don't reach them) */
function sources(): string[] {
	const dirs = ['src', ...['packages', 'tools'].flatMap((top) => readdirSync(new URL(top, root)).map((name) => `${top}/${name}/src`))];
	return dirs.flatMap((dir) =>
		readdirSync(new URL(dir, root), { recursive: true, encoding: 'utf8' })
			.filter((file) => /\.(ts|svelte)$/.test(file) && !/\.(spec|d)\.ts$/.test(file) && !/(^|\/)i18n\//.test(file))
			.map((file) => `${dir}/${file}`)
	);
}

/** Fixed hosts in the code: `https://host`, `wss://host`, `stun:host` */
function hostsInCode(): Map<string, string> {
	const found = new Map<string, string>();
	for (const file of sources()) {
		const text = readFileSync(new URL(file, root), 'utf8');
		for (const match of text.matchAll(/\b(?:https?|wss):\/\/([A-Za-z0-9{}_.-]*[A-Za-z0-9}])|\bstun:([A-Za-z0-9.-]+[A-Za-z0-9])/g)) {
			const host = match[1] ?? match[2];
			if (!/^(localhost|127\.0\.0\.1|\$)/.test(host) && !found.has(host)) found.set(host, file);
		}
	}
	return found;
}

describe('the privacy page', () => {
	// A server reached by the code and missing on `/data-protection` would break the promise of that page
	it('names every server the code reaches', () => {
		const known = new Set([...THIRD_PARTIES.flatMap((party) => party.hosts), ...Object.keys(NOT_CONTACTED)]);
		const unknown = [...hostsInCode()].filter(([host]) => !known.has(host)).map(([host, file]) => `${host} (${file})`);
		expect(unknown, 'add it to THIRD_PARTIES (and its texts) or, if nothing reaches it, to NOT_CONTACTED').toEqual([]);
		const stale = Object.keys(NOT_CONTACTED).filter((host) => !hostsInCode().has(host));
		expect(stale, 'no longer in the code: remove from NOT_CONTACTED').toEqual([]);
	});
});
