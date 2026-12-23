// A small, forgiving reader for news feeds (RSS 2.0, Atom, RSS 1.0) – only what a feed needs, the same in the browser
// and in the hub (no library in the process that holds the device key). Foreign content leaves it as plain text
// only: markup removed, links only http(s), everything cut to size. Hard limits on input and entries.

import { shortHash } from '../job.js';

export interface FeedEntry {
	/** Stable from the feed (guid, Atom id, else the link), hashed */
	id: string;
	title: string;
	link: string | null;
	/** ms, `null` when the feed gives none it can read */
	date: number | null;
	summary: string;
	/** A picture for the entry (https only), when the feed names one */
	image?: string;
}

export interface Feed {
	title: string;
	/** The site the feed belongs to */
	link: string | null;
	entries: FeedEntry[];
}

/** Larger input is refused before reading */
export const MAX_FEED_BYTES = 2 * 1024 * 1024;
export const MAX_ENTRIES = 100;
const MAX_TITLE = 200;
const MAX_SUMMARY = 240;
const MAX_ELEMENTS = 50_000;
const MAX_DEPTH = 64;

/** Not a feed it can read */
export class NotAFeed extends Error {
	constructor(reason: string) {
		super(reason);
	}
}

// --- Bytes to text ---

/** The feed's text: the charset of the answer's type, else of a byte order mark or the XML declaration, else UTF-8 */
export function decodeFeed(bytes: Uint8Array, contentType = ''): string {
	if (bytes.length > MAX_FEED_BYTES) throw new NotAFeed('too large');
	let label = /charset=["']?([\w.:-]+)/i.exec(contentType)?.[1];
	if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) label = 'utf-8';
	else if (bytes[0] === 0xff && bytes[1] === 0xfe) label = 'utf-16le';
	else if (bytes[0] === 0xfe && bytes[1] === 0xff) label = 'utf-16be';
	if (!label) {
		const head = String.fromCharCode(...bytes.subarray(0, 200));
		label = /<\?xml[^>]*encoding=["']([\w.:-]+)["']/i.exec(head)?.[1];
	}
	try {
		return new TextDecoder(label ?? 'utf-8').decode(bytes);
	} catch {
		return new TextDecoder('utf-8').decode(bytes);
	}
}

// --- XML, forgiving ---

interface El {
	/** Lower case, with its prefix (`content:encoded`) */
	name: string;
	attrs: Record<string, string>;
	children: (El | string)[];
}

const ENTITIES: Record<string, string> = {
	lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘',
	rdquo: '”', ldquo: '“', bdquo: '„', sbquo: '‚', laquo: '«', raquo: '»', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä',
	Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', euro: '€', copy: '©', reg: '®', trade: '™', eacute: 'é', egrave: 'è', agrave: 'à',
	aacute: 'á', ccedil: 'ç', middot: '·', bull: '•', deg: '°', times: '×', shy: ''
};

/** Character references and the named entities feeds use (an unknown one stays as written) */
export function decodeEntities(text: string): string {
	return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (whole, ref: string) => {
		if (ref[0] === '#') {
			const code = ref[1] === 'x' || ref[1] === 'X' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
			return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '';
		}
		return ENTITIES[ref] ?? whole;
	});
}

function parseAttrs(text: string): Record<string, string> {
	const attrs: Record<string, string> = {};
	for (const m of text.matchAll(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) attrs[m[1].toLowerCase()] = decodeEntities(m[3] ?? m[4] ?? '');
	return attrs;
}

/** The document's root element; tags left open are closed at the end, stray closing tags ignored */
function parseXml(text: string): El | null {
	const top: El = { name: '', attrs: {}, children: [] };
	const stack: El[] = [top];
	let i = 0;
	let count = 0;
	const add = (s: string) => s && stack[stack.length - 1].children.push(s);
	while (i < text.length && count < MAX_ELEMENTS) {
		const lt = text.indexOf('<', i);
		if (lt < 0) {
			add(decodeEntities(text.slice(i)));
			break;
		}
		if (lt > i) add(decodeEntities(text.slice(i, lt)));
		if (text.startsWith('<!--', lt)) {
			const end = text.indexOf('-->', lt + 4);
			i = end < 0 ? text.length : end + 3;
		} else if (text.startsWith('<![CDATA[', lt)) {
			const end = text.indexOf(']]>', lt + 9);
			add(text.slice(lt + 9, end < 0 ? text.length : end));
			i = end < 0 ? text.length : end + 3;
		} else if (text.startsWith('<!', lt)) {
			// A document type: its internal part (entities) is skipped, never expanded
			const bracket = text.indexOf('[', lt);
			const close = text.indexOf('>', lt);
			const end = bracket >= 0 && bracket < close ? text.indexOf(']>', bracket) : close;
			i = end < 0 ? text.length : end + (bracket >= 0 && bracket < close ? 2 : 1);
		} else if (text.startsWith('<?', lt)) {
			const end = text.indexOf('?>', lt + 2);
			i = end < 0 ? text.length : end + 2;
		} else if (text[lt + 1] === '/') {
			const end = text.indexOf('>', lt);
			const name = text.slice(lt + 2, end < 0 ? text.length : end).trim().toLowerCase();
			const at = stack.findLastIndex((el) => el.name === name);
			if (at > 0) stack.length = at;
			i = end < 0 ? text.length : end + 1;
		} else {
			const end = text.indexOf('>', lt);
			if (end < 0) break;
			const inner = text.slice(lt + 1, end);
			const selfClosing = inner.endsWith('/');
			const m = /^([\w:.-]+)\s*([\s\S]*?)\/?$/.exec(inner);
			i = end + 1;
			if (!m) {
				add(decodeEntities(text.slice(lt, end + 1)));
				continue;
			}
			count++;
			const el: El = { name: m[1].toLowerCase(), attrs: parseAttrs(m[2]), children: [] };
			stack[stack.length - 1].children.push(el);
			if (!selfClosing && stack.length < MAX_DEPTH) stack.push(el);
		}
	}
	return top.children.find((c): c is El => typeof c !== 'string') ?? null;
}

const local = (name: string) => name.slice(name.indexOf(':') + 1);
const elements = (el: El) => el.children.filter((c): c is El => typeof c !== 'string');
const child = (el: El | undefined, name: string) => (el ? elements(el).find((c) => c.name === name) : undefined);
const childLocal = (el: El | undefined, name: string) => (el ? elements(el).find((c) => local(c.name) === name) : undefined);
const textOf = (el: El | undefined): string => (el ? el.children.map((c) => (typeof c === 'string' ? c : textOf(c))).join('') : '');

// --- Plain text ---

/** Markup out, entities decoded, white space collapsed: what is left is text */
export function plainText(html: string): string {
	return decodeEntities(
		html
			.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ')
			.replace(/<[^>]*>/g, ' ')
			.replace(/<[^>]*$/, ' ')
	)
		.replace(/[\u0000-\u001f\u007f\s]+/g, ' ')
		.trim();
}

function cut(text: string, max: number): string {
	if (text.length <= max) return text;
	const part = text.slice(0, max - 1);
	const space = part.lastIndexOf(' ');
	return (space > max * 0.6 ? part.slice(0, space) : part).trimEnd() + '…';
}

/** An http(s) address (relative ones against `base`), else `null` */
export function webLink(value: string | undefined, base?: string): string | null {
	if (!value) return null;
	try {
		const url = new URL(value.trim(), base);
		return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
	} catch {
		return null;
	}
}

function dateOf(...values: (string | undefined)[]): number | null {
	for (const v of values) {
		const t = v ? Date.parse(v.trim()) : NaN;
		if (Number.isFinite(t)) return t;
	}
	return null;
}

// --- Feeds ---

const MAX_IMAGE_URL = 500;

/** An https address of a picture (relative ones against `base`), else `null` – shown by the browser as an `<img>` */
function imageLink(value: string | undefined, base: string): string | null {
	const link = webLink(value, base);
	return link?.startsWith('https:') && link.length <= MAX_IMAGE_URL ? link : null;
}

/** All elements below `el`, depth first (media pictures may sit in a `media:group`) */
function* below(el: El, depth = 0): Generator<El> {
	if (depth > 3) return;
	for (const c of elements(el)) {
		yield c;
		yield* below(c, depth + 1);
	}
}

/**
 * The entry's picture: a media thumbnail or picture, an enclosed picture, an iTunes image – else the first `<img>` of
 * its text (`html`)
 */
function imageOf(el: El, html: string, base: string): string | null {
	for (const c of below(el)) {
		const type = c.attrs.type ?? '';
		const found =
			c.name === 'media:thumbnail'
				? c.attrs.url
				: c.name === 'media:content' && (c.attrs.medium === 'image' || type.startsWith('image/'))
					? c.attrs.url
					: c.name === 'enclosure' && type.startsWith('image/')
						? c.attrs.url
						: c.name === 'itunes:image'
							? c.attrs.href
							: undefined;
		const link = imageLink(found, base);
		if (link) return link;
	}
	const src = /<img\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/i.exec(html)?.[1];
	return imageLink(src ? decodeEntities(src) : undefined, base);
}

function entry(raw: { id?: string; title?: string; link: string | null; date: number | null; summary?: string; image?: string | null }): FeedEntry {
	const title = cut(plainText(raw.title ?? ''), MAX_TITLE);
	const summary = cut(plainText(raw.summary ?? ''), MAX_SUMMARY);
	const id = (raw.id ?? '').trim() || raw.link || title + summary;
	return { id: shortHash(id).slice(0, 12), title, link: raw.link, date: raw.date, summary, ...(raw.image ? { image: raw.image } : {}) };
}

function atomLink(el: El, base: string): string | null {
	const links = elements(el).filter((c) => local(c.name) === 'link');
	const alternate = links.find((l) => !l.attrs.rel || l.attrs.rel === 'alternate') ?? links[0];
	return webLink(alternate?.attrs.href, base);
}

/** The feed with as many of its entries, from the first, as fit into `max` characters of JSON */
export function fitFeed(feed: Feed, max: number): Feed {
	let size = JSON.stringify({ ...feed, entries: [] }).length;
	const over = feed.entries.findIndex((e) => (size += JSON.stringify(e).length + 1) > max);
	return over < 0 ? feed : { ...feed, entries: feed.entries.slice(0, over) };
}

/** Reads a feed; `url` is where it came from (relative links); throws `NotAFeed` */
export function parseFeed(text: string, url: string): Feed {
	const root = parseXml(text);
	if (!root) throw new NotAFeed('no document');
	const kind = local(root.name);
	let title = '';
	let link: string | null = null;
	let entries: FeedEntry[];
	if (kind === 'rss' || kind === 'rdf') {
		const channel = childLocal(root, 'channel');
		if (!channel) throw new NotAFeed('no channel');
		title = textOf(child(channel, 'title'));
		link = webLink(textOf(child(channel, 'link')), url);
		const items = elements(kind === 'rss' ? channel : root).filter((c) => local(c.name) === 'item');
		entries = items.slice(0, MAX_ENTRIES).map((item) => {
			const guid = child(item, 'guid');
			const itemLink = webLink(textOf(child(item, 'link')), url) ?? (guid?.attrs.ispermalink !== 'false' ? webLink(textOf(guid), url) : null);
			return entry({
				id: textOf(guid) || item.attrs['rdf:about'],
				title: textOf(child(item, 'title')),
				link: itemLink,
				date: dateOf(textOf(child(item, 'pubdate')), textOf(child(item, 'dc:date'))),
				summary: textOf(child(item, 'description')) || textOf(child(item, 'content:encoded')),
				image: imageOf(item, textOf(child(item, 'description')) + textOf(child(item, 'content:encoded')), url)
			});
		});
	} else if (kind === 'feed') {
		title = textOf(childLocal(root, 'title'));
		link = atomLink(root, url);
		entries = elements(root)
			.filter((c) => local(c.name) === 'entry')
			.slice(0, MAX_ENTRIES)
			.map((e) => {
				const html = textOf(childLocal(e, 'summary')) + textOf(childLocal(e, 'content'));
				return entry({
					id: textOf(childLocal(e, 'id')),
					title: textOf(childLocal(e, 'title')),
					link: atomLink(e, url),
					date: dateOf(textOf(childLocal(e, 'updated')), textOf(childLocal(e, 'published'))),
					summary: textOf(childLocal(e, 'summary')) || textOf(childLocal(e, 'content')) || textOf([...below(e)].find((c) => c.name === 'media:description')),
					image: imageOf(e, html, url)
				});
			});
	} else throw new NotAFeed(`not a feed: ${kind}`);
	// Feeds repeat a guid now and then: the first one stays
	const seen = new Set<string>();
	entries = entries.filter((e) => !seen.has(e.id) && !!seen.add(e.id));
	return { title: cut(plainText(title), MAX_TITLE), link, entries };
}
