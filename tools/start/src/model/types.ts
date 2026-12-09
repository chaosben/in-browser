import { FormatError, migrateFormat, type RawDocument } from '@in-browser/files/formats.js';

// What the start page keeps, in the hidden, synced folder `/.apps/start/`: one file per widget (two devices changing
// two widgets never lose a change – a conflict there keeps the newer version), the layout (its pages, each a grid of
// the widgets with their width and height, healing itself – size and place stay out of the widget files, so content
// and arrangement changed on two devices don't collide), and per reader the feed entries opened. Formats only grow;
// unknown things stay.

export const START_ROOT = '/.apps/start';
export const WIDGETS = `${START_ROOT}/widgets`;
export const LAYOUT = `${START_ROOT}/layout.json`;
export const READ = `${START_ROOT}/read`;

export const WIDGET_FORMAT = 'start-widget';
export const WIDGET_VERSION = 1;
export const LAYOUT_FORMAT = 'start-layout';
/** 2: a grid of 12 units and a density per page (1: 1–6 columns per page, the density per widget) */
export const LAYOUT_VERSION = 2;
export const READ_FORMAT = 'start-read';
export const READ_VERSION = 1;

/** Each format change adds a step (n → n + 1) and a test */
const WIDGET_MIGRATIONS: Record<number, (p: RawDocument) => RawDocument> = {};

export const WIDGET_ID = /^[a-z0-9]{1,32}$/;
export const widgetPath = (id: string) => `${WIDGETS}/${id}.json`;

export interface Widget extends RawDocument {
	format: typeof WIDGET_FORMAT;
	type: string;
	title: string;
	config: Record<string, unknown>;
}

/** A widget file this version can't show (written by a newer one, or broken): kept as it is, never written */
export type WidgetFile = { widget: Widget } | { problem: 'newer' | 'unknown' };

export function parseWidget(text: string): WidgetFile {
	try {
		const raw = migrateFormat(JSON.parse(text), WIDGET_FORMAT, WIDGET_VERSION, WIDGET_MIGRATIONS);
		if (typeof raw.type !== 'string') return { problem: 'unknown' };
		const config = raw.config && typeof raw.config === 'object' && !Array.isArray(raw.config) ? (raw.config as Record<string, unknown>) : {};
		return { widget: { ...raw, format: WIDGET_FORMAT, type: raw.type, title: typeof raw.title === 'string' ? raw.title : '', config } };
	} catch (e) {
		return { problem: e instanceof FormatError && e.reason === 'newer' ? 'newer' : 'unknown' };
	}
}

export const newWidget = (type: string, title: string, config: Record<string, unknown>): Widget => ({ format: WIDGET_FORMAT, version: WIDGET_VERSION, type, title, config });

// --- Layout ---

/** Every page is a grid of 12 units across (decided by the user: a page's own count of columns was a leftover of
 *  the flowing grid); a widget is at least 2 wide, a new one a third */
export const GRID = 12;
export const MIN_W = 2;
export const DEFAULT_W = 4;
/** The widths the menu offers, in units */
export const WIDTH_STEPS = { quarter: 3, third: 4, half: 6, twoThirds: 8, threeQuarters: 9, full: 12 } as const;
export const PAGE_NAME_MAX = 60;

/** How dense a page shows its widgets: the cards' padding and heads, the rows inside, details (dates, folders) */
export type Density = 'compact' | 'normal' | 'roomy';
export const DENSITIES: readonly Density[] = ['compact', 'normal', 'roomy'];
export const DEFAULT_DENSITY: Density = 'normal';
const isDensity = (v: unknown): v is Density => DENSITIES.includes(v as Density);

/** Heights in rows of the grid (a row is 8 px, the gap below a widget included): the bounds, and the steps the menu
 *  offers */
export const MIN_ROWS = 14;
export const MAX_ROWS = 168;
export const DEFAULT_ROWS = 42;
export const HEIGHT_STEPS = { s: 28, m: 42, l: 63, xl: 84 } as const;

/** A widget's place in the grid: its first unit and row (from 0), its width in units and height in rows */
export interface Item {
	id: string;
	x: number;
	y: number;
	w: number;
	h: number;
}

/**
 * A page of the start page: its own widgets in the grid of `GRID` units, and its density. Every widget has its
 * cells; nothing overlaps and everything has moved up as far as it can (`settle`). One column (phones): in reading
 * order.
 */
export interface Page {
	id: string;
	/** Empty: the page is named by its number */
	name: string;
	density: Density;
	items: Item[];
}

export interface Layout {
	pages: Page[];
}

/** A layout as read: a page of version 1 has no density yet (healing takes the one most of its widgets had) */
export interface StoredLayout {
	pages: (Omit<Page, 'density'> & { density: Density | null })[];
}

/** A layout written by a newer version: shown as healed, never written over */
export const NEWER = 'newer';

export const FIRST_PAGE = 'main';
const emptyPage = (id = FIRST_PAGE): Page => ({ id, name: '', density: DEFAULT_DENSITY, items: [] });

/** Heights of the first form, in rows */
const OLD_HEIGHTS: Record<string, number> = { auto: DEFAULT_ROWS, s: 28, m: 42, l: 63 };

/** A place left open (`NaN`) is given by healing; `scale`: units per column of version 1 */
function parseItem(raw: unknown, scale: number): Item | null {
	if (typeof raw === 'string') return { id: raw, x: NaN, y: NaN, w: DEFAULT_W, h: DEFAULT_ROWS };
	if (!raw || typeof raw !== 'object') return null;
	const { id, x, y, w, h } = raw as { id?: unknown; x?: unknown; y?: unknown; w?: unknown; h?: unknown };
	if (typeof id !== 'string') return null;
	const num = (v: unknown, or: number) => (typeof v === 'number' ? v : or);
	return { id, x: Math.round(num(x, NaN) * scale), y: num(y, NaN), w: Math.round(num(w, DEFAULT_W / scale) * scale), h: typeof h === 'string' ? (OLD_HEIGHTS[h] ?? DEFAULT_ROWS) : num(h, DEFAULT_ROWS) };
}

/** Units per column of a page of version 1 (1 to 6 columns, 3 when unknown) */
const scaleOf = (columns: unknown) => GRID / (typeof columns === 'number' ? Math.min(6, Math.max(1, Math.round(columns))) : 3);

/** The stored layout: anything unreadable counts as none, a newer version as `NEWER`; version 1 (columns per page)
 *  is read in units */
export function parseLayout(text: string | null): StoredLayout | typeof NEWER | null {
	if (text === null) return null;
	try {
		const raw = JSON.parse(text) as { format?: unknown; version?: unknown; pages?: unknown; columns?: unknown; order?: unknown };
		if (raw?.format !== LAYOUT_FORMAT || typeof raw.version !== 'number') return null;
		if (raw.version > LAYOUT_VERSION) return NEWER;
		const v1 = raw.version < 2;
		if (Array.isArray(raw.pages)) {
			const pages = raw.pages.flatMap((p): StoredLayout['pages'] => {
				if (!p || typeof p !== 'object' || typeof (p as Page).id !== 'string') return [];
				const page = p as { id: string; name?: unknown; columns?: unknown; density?: unknown; items?: unknown };
				const scale = v1 ? scaleOf(page.columns) : 1;
				const items = Array.isArray(page.items) ? page.items.map((i) => parseItem(i, scale)).filter((i): i is Item => !!i) : [];
				const density = v1 ? null : isDensity(page.density) ? page.density : DEFAULT_DENSITY;
				return [{ id: page.id, name: typeof page.name === 'string' ? page.name : '', density, items }];
			});
			return { pages };
		}
		// The first form (never released, but in browsers that tried it): ids per column
		if (Array.isArray(raw.order)) {
			const scale = scaleOf(raw.columns);
			const columns = raw.order.map((c) => (Array.isArray(c) ? c.filter((id): id is string => typeof id === 'string') : []));
			const items = columns.flatMap((ids, x) => ids.map((id, n): Item => ({ id, x: x * scale, y: n * DEFAULT_ROWS, w: scale, h: DEFAULT_ROWS })));
			return { pages: [{ ...emptyPage(), density: null, items }] };
		}
		return null;
	} catch {
		return null;
	}
}

export const layoutText = (layout: Layout) => JSON.stringify({ format: LAYOUT_FORMAT, version: LAYOUT_VERSION, pages: layout.pages });

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, Math.round(n)));
const overlaps = (a: Item, b: Item) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const sharesColumns = (a: Item, b: Item) => a.x < b.x + b.w && b.x < a.x + a.w;
const middle = (i: Item) => i.y + i.h / 2;

/**
 * The widgets without overlaps, each moved up as far as it can. They are laid down by their middles from the top;
 * each one goes below what lies in its way and then up to what is above it. `changed` is the widget just moved or
 * sized: it starts at its own place and is laid down at `key` (where its middle counts – a dragged widget passes
 * another one when its middle passes the other's), before others with the same key.
 */
export function settle(items: readonly Item[], changed?: { id: string; key: number }): Item[] {
	const keyOf = (i: Item) => (i.id === changed?.id ? changed.key : middle(i));
	const order = [...items].sort((a, b) => keyOf(a) - keyOf(b) || Number(b.id === changed?.id) - Number(a.id === changed?.id) || a.x - b.x || a.y - b.y);
	const placed: Item[] = [];
	for (const item of order) {
		const next = { ...item, y: Math.max(0, Math.round(item.y)) };
		while (placed.some((p) => overlaps(p, next))) next.y++;
		while (next.y > 0 && !placed.some((p) => overlaps(p, { ...next, y: next.y - 1 }))) next.y--;
		placed.push(next);
	}
	// In the order of the stored list: reading order, so one column shows it as it is
	return placed.sort((a, b) => a.y - b.y || a.x - b.x);
}

/** The density most of `values` name (a page of version 1 takes it from its widgets); a tie goes to the default */
function mostOf(values: readonly unknown[]): Density {
	const count = (d: Density) => values.filter((v) => v === d).length;
	return [DEFAULT_DENSITY, ...DENSITIES].reduce((best, d) => (count(d) > count(best) ? d : best), DEFAULT_DENSITY);
}

/**
 * The layout for the widgets there are: at least one page, places and sizes held in bounds and settled, ids without
 * a file and second places of an id left out, widgets missing in it added below the others of the first page (in id
 * order, so every device shows the same). A widget without a place goes below, a third of the width each in turn. A
 * page without a density (version 1) takes the one most of its widgets had (`densityOf`, their former setting).
 */
export function healLayout(layout: StoredLayout | null, ids: readonly string[], densityOf: (id: string) => unknown = () => undefined): Layout {
	const known = new Set(ids);
	const seen = new Set<string>();
	const pageIds = new Set<string>();
	const pages = (layout?.pages ?? [])
		.filter((p) => !pageIds.has(p.id) && (pageIds.add(p.id), true))
		.map((p): Page => {
			const items = p.items
				.filter((i) => known.has(i.id) && !seen.has(i.id) && (seen.add(i.id), true))
				.map((i, n) => {
					const w = clamp(Number.isFinite(i.w) ? i.w : DEFAULT_W, MIN_W, GRID);
					const x = clamp(Number.isFinite(i.x) ? i.x : (n % 3) * DEFAULT_W, 0, GRID - w);
					return { id: i.id, x, y: Number.isFinite(i.y) ? Math.max(0, Math.round(i.y)) : 10_000 + n, w, h: clamp(i.h, MIN_ROWS, MAX_ROWS) };
				});
			const density = p.density ?? mostOf(items.map((i) => densityOf(i.id)));
			return { id: p.id, name: p.name.slice(0, PAGE_NAME_MAX), density, items };
		});
	if (!pages.length) pages.push(emptyPage());
	const first = pages[0];
	for (const id of [...ids].sort()) if (!seen.has(id)) first.items.push({ id, x: (first.items.length % 3) * DEFAULT_W, y: 10_000 + first.items.length, w: DEFAULT_W, h: DEFAULT_ROWS });
	return { pages: pages.map((p) => ({ ...p, items: settle(p.items) })) };
}

/** Where `id` is: its page and index, `null` when it isn't there */
export function placeOf(layout: Layout, id: string): { page: string; index: number; item: Item } | null {
	for (const page of layout.pages) {
		const index = page.items.findIndex((i) => i.id === id);
		if (index >= 0) return { page: page.id, index, item: page.items[index] };
	}
	return null;
}

const withPage = (layout: Layout, pageId: string, change: (page: Page) => Page): Layout => ({ pages: layout.pages.map((p) => (p.id === pageId ? change(p) : p)) });

/** The first unit where a widget `w` wide ends highest (a new widget goes there): at the left edge, the edges of the
 *  others or a multiple of its width, so it lines up */
export function freeColumn(page: Pick<Page, 'items'>, w: number): number {
	const starts = new Set([0, ...page.items.flatMap((i) => [i.x, i.x + i.w]), ...Array.from({ length: GRID }, (_, n) => n * w)]);
	let best = 0;
	let bestEnd = Infinity;
	for (const x of [...starts].filter((x) => x + w <= GRID).sort((a, b) => a - b)) {
		const end = Math.max(0, ...page.items.filter((i) => i.x < x + w && x < i.x + i.w).map((i) => i.y + i.h));
		if (end < bestEnd) [best, bestEnd] = [x, end];
	}
	return best;
}

/** `id` (or a new widget of `size`) below the others of `page`: where there is most room, or in its own units */
export function addToLayout(layout: Layout, id: string, pageId: string, size?: { w?: number; h?: number }): Layout {
	const old = placeOf(layout, id)?.item;
	const pages = layout.pages.map((p) => ({ ...p, items: p.items.filter((i) => i.id !== id) }));
	const target = pages.find((p) => p.id === pageId) ?? pages[0];
	const w = clamp(size?.w ?? old?.w ?? DEFAULT_W, MIN_W, GRID);
	const x = old && pageId !== placeOf(layout, id)?.page ? freeColumn(target, w) : clamp(old?.x ?? freeColumn(target, w), 0, GRID - w);
	target.items = settle([...target.items, { id, x, y: 100_000, w, h: clamp(size?.h ?? old?.h ?? DEFAULT_ROWS, MIN_ROWS, MAX_ROWS) }]);
	return { pages };
}

/**
 * The page of `id` with it put at unit `x`, row `y` (by its top left cell), and the rest making room. Moved up, it
 * passes a widget once its top passes the other's middle; moved down, once its bottom does – so a tall widget gets
 * above a small one at the top too.
 */
export function placeInPage(page: Page, id: string, x: number, y: number): Page {
	const item = page.items.find((i) => i.id === id);
	if (!item) return page;
	const moved = { ...item, x: clamp(x, 0, GRID - item.w), y: Math.max(0, Math.round(y)) };
	const key = moved.y < item.y ? moved.y : moved.y > item.y ? moved.y + moved.h : middle(moved);
	return { ...page, items: settle([...page.items.filter((i) => i.id !== id), moved], { id, key }) };
}

/** The page of `id` with its new size (one that grows past the right edge moves left); what is in the way goes below */
export function resizeInPage(page: Page, id: string, size: { w?: number; h?: number }): Page {
	const item = page.items.find((i) => i.id === id);
	if (!item) return page;
	const w = clamp(size.w ?? item.w, MIN_W, GRID);
	const sized = { ...item, x: Math.min(item.x, GRID - w), w, h: clamp(size.h ?? item.h, MIN_ROWS, MAX_ROWS) };
	// Laid down where it was: it keeps its place, others give way
	return { ...page, items: settle([...page.items.filter((i) => i.id !== id), sized], { id, key: middle(item) }) };
}

export const pageOf = (layout: Layout, id: string) => layout.pages.find((p) => p.items.some((i) => i.id === id));
export const replacePage = (layout: Layout, page: Page): Layout => withPage(layout, page.id, () => page);

/**
 * The page with `id` moved past the widget above it in its units (`up`), the one below (`down`), or a unit to the
 * side; in one column (`stacked`) up and down pass the neighbour in reading order. `null`: it can't.
 */
export function stepInPage(page: Page, id: string, direction: 'up' | 'down' | 'left' | 'right', stacked = false): Page | null {
	const index = page.items.findIndex((i) => i.id === id);
	if (index < 0) return null;
	const item = page.items[index];
	const rest = page.items.filter((i) => i.id !== id);
	if (direction === 'left' || direction === 'right') {
		const x = item.x + (direction === 'left' ? -1 : 1);
		if (stacked || x < 0 || x + item.w > GRID) return null;
		return { ...page, items: settle([...rest, { ...item, x }], { id, key: middle(item) }) };
	}
	const up = direction === 'up';
	const near = stacked
		? page.items[index + (up ? -1 : 1)]
		: rest.filter((i) => sharesColumns(i, item) && (up ? middle(i) < middle(item) : middle(i) > middle(item))).sort((a, b) => (up ? middle(b) - middle(a) : middle(a) - middle(b)))[0];
	if (!near) return null;
	const moved = { ...item, x: stacked ? Math.min(near.x, GRID - item.w) : item.x, y: near.y };
	return { ...page, items: settle([...rest, moved], { id, key: middle(near) + (up ? -0.5 : 0.5) }) };
}

export const addPageToLayout = (layout: Layout, id: string, name: string, density: Density = DEFAULT_DENSITY): Layout => ({
	pages: [...layout.pages, { id, name: name.slice(0, PAGE_NAME_MAX), density, items: [] }]
});

export const renamePageInLayout = (layout: Layout, id: string, name: string) => withPage(layout, id, (p) => ({ ...p, name: name.trim().slice(0, PAGE_NAME_MAX) }));

export const densityInLayout = (layout: Layout, id: string, density: Density) => withPage(layout, id, (p) => ({ ...p, density }));

/** Without the page (the last one left stays) */
export const removePageFromLayout = (layout: Layout, id: string): Layout => (layout.pages.length > 1 ? { pages: layout.pages.filter((p) => p.id !== id) } : layout);

// --- Feed entries read ---

/** Entries read, per feed (the key of its job), as one reader – one browser – keeps them */
export type ReadEntries = Record<string, string[]>;

export function parseRead(text: string | null): ReadEntries {
	if (text === null) return {};
	try {
		const raw = JSON.parse(text) as { format?: unknown; version?: unknown; read?: unknown };
		if (raw?.format !== READ_FORMAT || typeof raw.version !== 'number' || raw.version > READ_VERSION || !raw.read || typeof raw.read !== 'object') return {};
		const read: ReadEntries = {};
		for (const [feed, ids] of Object.entries(raw.read as Record<string, unknown>))
			if (Array.isArray(ids)) read[feed] = ids.filter((id): id is string => typeof id === 'string').slice(0, 500);
		return read;
	} catch {
		return {};
	}
}

export const readText = (read: ReadEntries) => JSON.stringify({ format: READ_FORMAT, version: READ_VERSION, read });

/** Read is what any reader read (two devices reading one after the other lose nothing) */
export const isReadBy = (readers: Iterable<ReadEntries>, feed: string, id: string) => [...readers].some((r) => r[feed]?.includes(id));

/** A reader's entries without those no longer in the feed; feeds without any go */
export function pruneRead(read: ReadEntries, feed: string, current: readonly string[]): ReadEntries {
	const kept = (read[feed] ?? []).filter((id) => current.includes(id));
	const next = { ...read };
	if (kept.length) next[feed] = kept;
	else delete next[feed];
	return next;
}
