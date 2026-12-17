// Everyone outside the user's devices who sees an IP address of theirs – the one source of the privacy page
// (`/data-protection`, texts in `i18n/*.ts` → `privacy.parties.<id>`). `third-parties.spec.ts` finds every fixed address in
// the code and fails for one that is neither here nor in `NOT_CONTACTED`: a new server can't go unnoticed
// (`project.md`).

import { BRAND } from '@in-browser/brand/brand.js';

export type PartyId = 'hosting' | 'meeting' | 'fonts' | 'weather' | 'yours' | 'devices';

export interface Party {
	id: PartyId;
	/** Host names reached (`{…}` stands for a part the user picks); the page shows them where `show` */
	hosts: readonly string[];
	show: boolean;
}

/** The host of an address: scheme, port and path dropped */
export const hostOf = (url: string) => url.replace(/^[a-z]+:(\/\/)?/, '').replace(/[:/].*$/, '');

/** In the order of the page: what always happens first, then what only a feature does */
export const THIRD_PARTIES: readonly Party[] = [
	{ id: 'hosting', hosts: [hostOf(BRAND.suiteUrl)], show: false },
	// The meeting point of the device sync: the site's own Worker (`src/worker/`), the same host
	{ id: 'meeting', hosts: [hostOf(BRAND.suiteUrl)], show: false },
	{ id: 'fonts', hosts: ['api.fontsource.org', 'cdn.jsdelivr.net'], show: true },
	{ id: 'weather', hosts: ['api.open-meteo.com', 'geocoding-api.open-meteo.com'], show: true },
	// Presets of connected storage: reached only once the user connects such a provider
	{ id: 'yours', hosts: ['s3.{region}.amazonaws.com', 'ACCOUNT_ID.r2.cloudflarestorage.com', 's3.{region}.backblazeb2.com', 's3.{region}.wasabisys.com'], show: false },
	{ id: 'devices', hosts: [], show: false }
];

/** Addresses in the code that nothing reaches by itself, with the reason */
export const NOT_CONTACTED: Readonly<Record<string, string>> = {
	'github.com': 'link to the source code; also a search of the Start Page, opened by a click',
	'open-meteo.com': 'link to the weather source, opened by a click',
	'www.google.com': 'search of the Start Page, opened by a click',
	'duckduckgo.com': 'search of the Start Page, opened by a click',
	'www.bing.com': 'search of the Start Page, opened by a click',
	'www.ecosia.org': 'search of the Start Page, opened by a click',
	'{lang}.wikipedia.org': 'search of the Start Page, opened by a click',
	'www.youtube.com': 'search of the Start Page, opened by a click',
	'www.openstreetmap.org': 'search of the Start Page, opened by a click',
	'nodejs.org': 'named in a message of the hub installer',
	'cloud.example.com': 'example in a field',
	'hub.example.org': 'example of a hub named as the meeting point, in fields, comments and the help',
	hub: 'placeholder base for reading a path, in the hub',
	'example.org': 'example in a field',
	's3.eu-central-1.amazonaws.com': 'example in a comment',
	'docs.cryptomator.org': 'source of a format, in a comment',
	'www.sqlite.org': 'source of a format, in a comment',
	'ns.adobe.com': 'XML namespace written into PDFs',
	'purl.org': 'XML namespace written into PDFs',
	'www.xfa.org': 'XML namespace of PDF forms',
	'www.w3.org': 'XML namespace of SVG',
	x: 'placeholder base for reading a path, in the Service Worker'
};
