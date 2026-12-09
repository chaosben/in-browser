import { SvelteMap } from 'svelte/reactivity';
import { FilesError, list, readText as readFile, remove, watch, write } from '@in-browser/files/fs.js';
import {
	addPageToLayout,
	addToLayout,
	densityInLayout,
	healLayout,
	LAYOUT,
	layoutText,
	NEWER,
	newWidget,
	pageOf,
	parseLayout,
	parseWidget,
	placeInPage,
	placeOf,
	removePageFromLayout,
	renamePageInLayout,
	replacePage,
	resizeInPage,
	stepInPage,
	START_ROOT,
	WIDGET_ID,
	widgetPath,
	WIDGETS,
	type Density,
	type Item,
	type Layout,
	type Page,
	type StoredLayout,
	type Widget,
	type WidgetFile
} from './types.js';

// The widgets of the start page and their layout, loaded from `/.apps/start/` and loaded again when another tab or
// device changes them. Every change is written at once (a note's text a moment later, `draft`/`flush`).

async function readOrNull(path: string): Promise<string | null> {
	try {
		return await readFile(path);
	} catch (e) {
		if (e instanceof FilesError && e.code === 'notFound') return null;
		throw e;
	}
}

type Step = 'up' | 'down' | 'left' | 'right';

const newId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 12);

/** A layout of a newer version is shown but never written over */
export class LayoutLocked extends Error {}

class Board {
	readonly files = new SvelteMap<string, WidgetFile>();
	private stored = $state.raw<StoredLayout | null>(null);
	/** The stored layout comes from a newer version: changes of the arrangement are refused */
	locked = $state(false);
	loaded = $state(false);
	error = $state<string | null>(null);
	/** The widget picked (its contextual tab) */
	selected = $state<string | null>(null);
	/** Writes running or waiting (the save state in the footer) */
	saving = $state(0);
	saveError = $state<string | null>(null);

	// A page of version 1 takes the density most of its widgets had (their former setting)
	readonly layout = $derived(healLayout(this.stored, [...this.files.keys()], (id) => this.widget(id)?.config.density));
	/**
	 * Changes made here, per widget and for the layout, counted when they start and when their write ends: a read
	 * that saw the count change overlapped one of them and may hold the file before it – it would undo the change
	 * (the write's own notice reads it again)
	 */
	private local = new Map<string, number>();
	private layoutLocal = 0;
	/** Writes running, per widget (`null`: the layout) */
	private running = new Map<string | null, number>();
	/** Widgets changed in what is shown but not written yet (a note while typing, `draft`) */
	private drafts = new Set<string>();

	/** Whether what was read of `id` may be shown: nothing of it changed or is being written here since `before` */
	private fresh(id: string, before: number | undefined) {
		return this.local.get(id) === before && !this.running.has(id) && !this.drafts.has(id);
	}

	private touch(id: string) {
		this.local.set(id, (this.local.get(id) ?? 0) + 1);
	}

	private async writing(id: string | null, step: () => Promise<void>) {
		this.running.set(id, (this.running.get(id) ?? 0) + 1);
		try {
			await this.saving_(step);
		} finally {
			const left = this.running.get(id)! - 1;
			if (left) this.running.set(id, left);
			else this.running.delete(id);
			if (id === null) this.layoutLocal++;
			else this.touch(id);
		}
	}

	widget(id: string): Widget | null {
		const file = this.files.get(id);
		return file && 'widget' in file ? file.widget : null;
	}

	/** The page `id`, else the first */
	page(id: string | null | undefined): Page {
		return this.layout.pages.find((p) => p.id === id) ?? this.layout.pages[0];
	}

	item(id: string): Item | null {
		return placeOf(this.layout, id)?.item ?? null;
	}

	/** Loads everything; returns how to stop watching for changes */
	open(): () => void {
		void this.loadAll();
		return watch((paths) => {
			for (const p of paths) {
				if (p === LAYOUT) void this.loadLayout();
				else if (p.startsWith(WIDGETS + '/') && p.endsWith('.json')) void this.loadWidget(p.slice(WIDGETS.length + 1, -5));
				else if (p === WIDGETS || p === START_ROOT || p === '/.apps') void this.loadAll();
			}
		});
	}

	private async loadAll() {
		try {
			const marks = new Map(this.local);
			let names: string[] = [];
			try {
				names = (await list(WIDGETS)).map((e) => e.name);
			} catch (e) {
				if (!(e instanceof FilesError && e.code === 'notFound')) throw e;
			}
			const ids = names.filter((n) => n.endsWith('.json') && WIDGET_ID.test(n.slice(0, -5))).map((n) => n.slice(0, -5));
			for (const id of [...this.files.keys()]) if (!ids.includes(id) && this.fresh(id, marks.get(id))) this.files.delete(id);
			await Promise.all([...ids.map((id) => this.loadWidget(id)), this.loadLayout()]);
			this.error = null;
		} catch (e) {
			console.error('[start] load', e);
			this.error = e instanceof Error ? e.message : String(e);
		} finally {
			this.loaded = true;
		}
	}

	private async loadWidget(id: string) {
		if (!WIDGET_ID.test(id)) return;
		const before = this.local.get(id);
		const text = await readOrNull(widgetPath(id)).catch(() => null);
		// Changed here meanwhile, or typed into and not written yet: what was read would undo it
		if (!this.fresh(id, before)) return;
		if (text === null) this.files.delete(id);
		else this.files.set(id, parseWidget(text));
		if (this.selected && !this.files.has(this.selected)) this.selected = null;
	}

	private async loadLayout() {
		const before = this.layoutLocal;
		const text = await readOrNull(LAYOUT).catch(() => null);
		if (this.layoutLocal !== before || this.running.has(null)) return;
		const parsed = parseLayout(text);
		this.locked = parsed === NEWER;
		if (parsed !== NEWER) this.stored = parsed;
	}

	private async saving_<T>(step: () => Promise<T>): Promise<T> {
		this.saving++;
		try {
			const value = await step();
			this.saveError = null;
			return value;
		} catch (e) {
			this.saveError = e instanceof Error ? e.message : String(e);
			throw e;
		} finally {
			this.saving--;
		}
	}

	/** Shows the layout at once (healed elsewhere first, a widget would be built twice and lose the focus) */
	private show(layout: Layout) {
		if (this.locked) throw new LayoutLocked();
		this.layoutLocal++;
		this.stored = layout;
	}

	private async saveLayout(layout: Layout) {
		this.show(layout);
		await this.writing(null, () => write(LAYOUT, layoutText(layout)));
	}

	/** A new widget of `rows` below the others of `page`, where there is most room; returns its id */
	async add(type: string, title: string, config: Record<string, unknown>, page: string, rows: number): Promise<string> {
		const id = newId();
		const widget = newWidget(type, title, config);
		const layout = addToLayout(this.layout, id, page, { h: rows });
		this.touch(id);
		this.show(layout);
		this.files.set(id, { widget });
		await this.writing(id, () => write(widgetPath(id), JSON.stringify(widget)));
		await this.saveLayout(layout);
		return id;
	}

	/** Changes title or settings; fields this version doesn't know stay */
	async update(id: string, change: { title?: string; config?: Record<string, unknown> }) {
		if (!this.draft(id, change)) return;
		await this.flush(id);
	}

	/**
	 * Changes what is shown at once and writes later (`flush`): what is removed or moved meanwhile keeps the change,
	 * also when the field typed into never lost the focus (a tap on a button doesn't take it on every phone)
	 */
	draft(id: string, change: { title?: string; config?: Record<string, unknown> }): boolean {
		const widget = this.widget(id);
		if (!widget) return false;
		const next: Widget = { ...widget, ...(change.title !== undefined && { title: change.title }), ...(change.config && { config: { ...widget.config, ...change.config } }) };
		this.touch(id);
		this.files.set(id, { widget: next });
		this.drafts.add(id);
		return true;
	}

	/** Writes a drafted widget */
	async flush(id: string) {
		const widget = this.widget(id);
		if (!this.drafts.delete(id) || !widget) return;
		this.touch(id);
		await this.writing(id, () => write(widgetPath(id), JSON.stringify(widget)));
	}

	/** Takes widgets out (files and places); returns how to put them back as they were */
	private async take(ids: string[], layout: Layout): Promise<() => Promise<void>> {
		const before = this.layout;
		// What is shown, with the last typing in it (a file this version can't read: as it lies)
		const texts = await Promise.all(ids.map(async (id) => {
			const widget = this.widget(id);
			return [id, widget ? JSON.stringify(widget) : await readOrNull(widgetPath(id))] as const;
		}));
		if (this.selected && ids.includes(this.selected)) this.selected = null;
		for (const id of ids) {
			this.drafts.delete(id);
			this.touch(id);
			this.files.delete(id);
		}
		this.show(layout);
		await Promise.all(ids.map((id) => this.writing(id, () => remove(widgetPath(id)))));
		await this.saveLayout(layout);
		return async () => {
			// Back in their places at once, then written
			const kept = texts.filter(([, text]) => text !== null) as (readonly [string, string])[];
			for (const [id, text] of kept) {
				this.touch(id);
				this.files.set(id, parseWidget(text));
			}
			// The pages as they were, plus those made since; a widget keeps its earlier place
			const now = this.layout;
			const merged = healLayout({ pages: [...before.pages, ...now.pages.filter((p) => !before.pages.some((q) => q.id === p.id))] }, [...this.files.keys()]);
			this.show(merged);
			await Promise.all(kept.map(([id, text]) => this.writing(id, () => write(widgetPath(id), text))));
			await this.saveLayout(merged);
		};
	}

	/** Removes a widget; returns how to put it back where it was (“Undo”) */
	remove(id: string): Promise<() => Promise<void>> {
		return this.take([id], { pages: this.layout.pages.map((p) => ({ ...p, items: p.items.filter((i) => i.id !== id) })) });
	}

	/** Removes a page with its widgets (the last page stays); returns how to put them back */
	removePage(page: string): Promise<() => Promise<void>> {
		const ids = this.page(page).items.map((i) => i.id);
		return this.take(ids, removePageFromLayout(this.layout, page));
	}

	/** To another page, below its widgets */
	async moveToPage(id: string, page: string) {
		await this.saveLayout(addToLayout(this.layout, id, page));
	}

	/** The page of `id` as it would be with `id` at unit `x`, row `y` (shown while dragging) */
	placed(id: string, x: number, y: number): Page | null {
		const page = pageOf(this.layout, id);
		return page ? placeInPage(page, id, x, y) : null;
	}

	/** The page of `id` as it would be with its new size (shown while sizing) */
	sized(id: string, size: { w?: number; h?: number }): Page | null {
		const page = pageOf(this.layout, id);
		return page ? resizeInPage(page, id, size) : null;
	}

	/** Keeps a page as `placed` or `sized` gave it */
	async keepPage(page: Page) {
		await this.saveLayout(replacePage(this.layout, page));
	}

	async resize(id: string, size: { w?: number; h?: number }) {
		const page = this.sized(id, size);
		if (page) await this.keepPage(page);
	}

	/** Up or down in its units, or a unit to the side (`stepInPage`) */
	async step(id: string, direction: Step, stacked: boolean) {
		const page = pageOf(this.layout, id);
		const next = page && stepInPage(page, id, direction, stacked);
		if (next) await this.keepPage(next);
	}

	canStep(id: string | null, direction: Step, stacked: boolean): boolean {
		const page = id ? pageOf(this.layout, id) : undefined;
		return !!page && !!stepInPage(page, id!, direction, stacked);
	}

	/** A new, empty page after the others; returns its id */
	async addPage(name: string): Promise<string> {
		const id = newId();
		await this.saveLayout(addPageToLayout(this.layout, id, name, this.layout.pages.at(-1)?.density));
		return id;
	}

	async renamePage(page: string, name: string) {
		await this.saveLayout(renamePageInLayout(this.layout, page, name));
	}

	async setDensity(page: string, density: Density) {
		await this.saveLayout(densityInLayout(this.layout, page, density));
	}
}

export const board = new Board();
