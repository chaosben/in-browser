<script lang="ts">
	// The start page: its pages, each a grid of widgets in fixed cells (one column on phones), kept in `/.apps/start/`
	// and the same on every device. A widget's head picks it (contextual tab “Widget”) and moves it with a mouse, its
	// corner sizes it – the others make room while the pointer moves; touch does both with menu commands. The page
	// shown is in the address (`?page=`).
	import { page } from '$app/state';
	import { setBrandBar } from '@in-browser/brand/brand-bar.svelte.js';
	import { setBrandFooter, type SaveState } from '@in-browser/brand/brand-footer.svelte.js';
	import { installCommandKeys, shortcutLabel, type Command } from '@in-browser/brand/commands.js';
	import { brandMessages } from '@in-browser/brand/i18n/index.svelte.js';
	import { navigate } from '@in-browser/brand/navigate.js';
	import Ribbon from '@in-browser/brand/Ribbon.svelte';
	import type { RibbonTab } from '@in-browser/brand/ribbon.js';
	import { contextMenu, openMenuAbove, type MenuEntry } from '@in-browser/brand/ui/context-menu.svelte.js';
	import { coarsePointer } from '@in-browser/brand/ui/pointer.svelte.js';
	import { toast } from '@in-browser/brand/ui/toast.svelte.js';
	import { jobs } from '@in-browser/jobs/client.svelte.js';
	import type { Feed } from '@in-browser/jobs/feed/parse.js';
	import { board, LayoutLocked } from '#lib/model/board.svelte.js';
	import { newNoteFile } from '#lib/model/notes.js';
	import { formatsOf, filesUrl, openUrl } from '@in-browser/files/formats.js';
	import { basename } from '@in-browser/files/path.js';
	import { toolName } from '@in-browser/brand/i18n/index.svelte.js';
	import { feedKey, feedUrls, refreshFeeds } from '#lib/model/feeds.js';
	import { dropUnused, placeOf, refreshWeather } from '#lib/model/weather.js';
	import { readState } from '#lib/model/read.svelte.js';
	import { DENSITIES, GRID, HEIGHT_STEPS, MAX_ROWS, MIN_ROWS, WIDTH_STEPS, type Page } from '#lib/model/types.js';
	import { CARD, GAP_PX, ROW_PX, viewOf, WIDGET_KINDS, widgetKind, wrapOf } from '#lib/widgets/index.js';
	import WidgetCard from '#lib/widgets/WidgetCard.svelte';
	import WidgetDialog from '#lib/widgets/WidgetDialog.svelte';
	import PageDialog from './PageDialog.svelte';
	import { m } from '#lib/i18n/index.js';
	import type { Snippet } from 'svelte';

	$effect(() => {
		const stops = [board.open(), readState.open(), jobs.watch()];
		return () => stops.forEach((stop) => stop());
	});

	let editing = $state<string | null>(null);
	/** The page whose name is being changed */
	let naming = $state<string | null>(null);
	let refreshing = $state(false);
	/** A widget being moved or sized with a mouse, and its page as it would be – shown until the pointer is let go */
	let gesture = $state<{ id: string; page: Page } | null>(null);
	let grid = $state<HTMLElement | null>(null);
	let main = $state<HTMLElement | null>(null);

	// --- The page shown ---
	/** The page chosen as this device's default (per device, also when the browser profile is shared with others);
	 *  `home` is always one page: the chosen one, else (none chosen yet, or it went) the first */
	const OPEN_PAGE = 'start:open-page';
	let openPage = $state(localStorage.getItem(OPEN_PAGE));
	const home = $derived(board.layout.pages.find((p) => p.id === openPage)?.id ?? board.layout.pages[0]?.id);
	const current = $derived(board.page(page.url.searchParams.get('page') ?? home));
	const pageIndex = $derived(board.layout.pages.findIndex((p) => p.id === current.id));
	/** The widgets with their places – while a gesture runs those it would give, in the order shown before (moving
	 * the elements would end the pointer's capture) */
	const shown = $derived.by(() => {
		const preview = gesture?.page.id === current.id ? gesture.page : null;
		return preview ? current.items.map((i) => preview.items.find((p) => p.id === i.id) ?? i) : current.items;
	});
	const nameOf = (p: Page) => p.name || m.pages.untitled(board.layout.pages.indexOf(p) + 1);

	/** The page shown becomes this device's default (there is no unsetting it: always one page is the default) */
	function makeDefault() {
		const id = current.id;
		openPage = id;
		localStorage.setItem(OPEN_PAGE, id);
		showPage(id);
	}

	function showPage(id: string) {
		board.selected = null;
		const url = new URL(page.url.href);
		if (id === home) url.searchParams.delete('page');
		else url.searchParams.set('page', id);
		navigate(url.pathname + url.search, { replace: true });
	}

	$effect(() => {
		if (board.layout.pages.length < 2) return;
		return setBrandBar({ crumbs: [{ label: nameOf(current) }] });
	});

	const allWidgets = () => [...board.files.keys()].map((id) => board.widget(id));
	const selectedWidget = $derived(board.selected ? board.widget(board.selected) : null);
	const selectedItem = $derived(board.selected ? board.item(board.selected) : null);
	const titleOf = (id: string) => {
		const w = board.widget(id);
		return w?.title || (w ? (m.types[w.type] ?? w.type) : '');
	};

	/** Changes of the arrangement fail with a note while a newer version's layout is stored */
	function fail(e: unknown) {
		if (e instanceof LayoutLocked) toast(m.pages.locked, 'warning', 8000);
		else toast(m.home.saveFailed(e instanceof Error ? e.message : String(e)), 'error', 8000);
	}
	const run = (step: () => Promise<unknown>) => () => void step().catch(fail);

	async function add(type: string) {
		const kind = widgetKind(type);
		if (!kind) return;
		try {
			// A note's file is there before its widget: no device ever sees the widget without one
			const config = type === 'note' ? { path: await newNoteFile() } : kind.defaults();
			const id = await board.add(type, '', config, current.id, kind.rows);
			board.selected = id;
			if (kind.setUp) editing = id;
		} catch (e) {
			fail(e);
		}
	}

	async function remove(id: string) {
		const title = titleOf(id);
		const gone = board.widget(id);
		try {
			const undo = await board.remove(id);
			await dropUnused([gone], allWidgets());
			toast(m.home.removed(title), 'info', 8000, { label: m.common.undo, run: () => void undo().catch(fail) });
		} catch (e) {
			fail(e);
		}
	}

	async function newPage() {
		try {
			const id = await board.addPage('');
			showPage(id);
			naming = id;
		} catch (e) {
			fail(e);
		}
	}

	async function removePage(p: Page) {
		const name = nameOf(p);
		const widgets = p.items.length;
		const gone = p.items.map((i) => board.widget(i.id));
		try {
			const undo = await board.removePage(p.id);
			await dropUnused(gone, allWidgets());
			showPage(board.layout.pages[Math.max(0, pageIndex - 1)]?.id ?? '');
			toast(m.pages.removed(name, widgets), 'info', 8000, { label: m.common.undo, run: () => void undo().catch(fail) });
		} catch (e) {
			fail(e);
		}
	}

	async function refresh() {
		refreshing = true;
		try {
			await Promise.all([refreshFeeds(allWidgets()), refreshWeather(allWidgets())]);
		} finally {
			refreshing = false;
		}
	}

	/** Every entry the feeds of a widget show now becomes read (one step back: “Undo”) */
	function markAllRead(id: string) {
		const before: [string, string[]][] = [];
		let count = 0;
		for (const url of feedUrls(board.widget(id))) {
			const key = feedKey(url);
			const feed = jobs.view('feed', { url }).job?.result as Feed | undefined;
			if (!key || !Array.isArray(feed?.entries)) continue;
			before.push([key, readState.own(key)]);
			const ids = feed.entries.map((e) => e.id).filter((e) => !readState.isRead(key, e));
			count += ids.length;
			readState.markRead(key, ids);
		}
		toast(m.feed.markedRead(count), 'info', 8000, { label: m.common.undo, run: () => before.forEach(([key, ids]) => readState.setOwn(key, ids)) });
	}

	// A narrow window shows one column: widths don't apply there
	let stacked = $state(false);
	$effect(() => {
		const wide = matchMedia('(min-width: 48rem)');
		const update = () => (stacked = !wide.matches);
		update();
		wide.addEventListener('change', update);
		return () => wide.removeEventListener('change', update);
	});

	// --- Menus of the commands ---
	const viewMenu = (): MenuEntry[] => {
		const w = selectedWidget;
		const id = board.selected;
		if (!w || !id) return [];
		const kind = widgetKind(w.type);
		const views = kind?.views ?? [];
		const wrap = wrapOf(w);
		const labels = (m.views[w.type] ?? {}) as Record<string, string>;
		return [
			{ heading: m.views.label },
			...views.map((v) => ({ label: labels[v] ?? v, checked: viewOf(w) === v, run: run(() => board.update(id, { config: { view: v } })) })),
			...(kind?.wraps === undefined
				? []
				: [
						{ separator: true } as const,
						// Media names its file in the compact view only
						{ label: m.views.wrap, checked: wrap, disabled: w.type === 'media' && viewOf(w) !== 'compact', run: run(() => board.update(id, { config: { wrap: !wrap } })) }
					])
		];
	};
	const widthMenu = (): MenuEntry[] => {
		const id = board.selected;
		return Object.entries(WIDTH_STEPS).map(([key, w]) => ({ label: m.commands.widths[key as keyof typeof WIDTH_STEPS], checked: selectedItem?.w === w, run: run(() => board.resize(id!, { w })) }));
	};
	const heightMenu = (): MenuEntry[] => {
		const id = board.selected;
		return [
			{ label: m.commands.fit, icon: 'icon-[material-symbols-light--fit-page-height-outline]', run: () => id && fit(id) },
			{ separator: true },
			...Object.entries(HEIGHT_STEPS).map(([key, h]) => ({ label: m.commands.heights[key as keyof typeof HEIGHT_STEPS], checked: selectedItem?.h === h, run: run(() => board.resize(id!, { h })) }))
		];
	};
	const toPageMenu = (): MenuEntry[] => {
		const id = board.selected;
		return board.layout.pages.filter((p) => p.id !== current.id).map((p) => ({ label: nameOf(p), run: run(() => board.moveToPage(id!, p.id)) }));
	};

	const commands = {
		add: {
			id: 'add',
			label: m.commands.add,
			tip: m.commands.addTip,
			icon: 'icon-[material-symbols-light--add]',
			enabled: () => !board.locked,
			menu: () => WIDGET_KINDS.map((k) => ({ label: m.types[k.type], icon: k.icon, run: () => void add(k.type) }))
		},
		pages: {
			id: 'pages',
			label: m.commands.pages,
			icon: 'icon-[material-symbols-light--tab-group-outline]',
			menu: () => pagesMenu()
		},
		newPage: { id: 'newPage', label: m.commands.newPage, icon: 'icon-[material-symbols-light--add-box-outline]', enabled: () => !board.locked, run: () => void newPage() },
		renamePage: { id: 'renamePage', label: m.commands.renamePage, icon: 'icon-[material-symbols-light--edit-outline]', enabled: () => !board.locked, run: () => (naming = current.id) },
		removePage: {
			id: 'removePage',
			label: m.commands.removePage,
			icon: 'icon-[material-symbols-light--tab-close-outline]',
			enabled: () => !board.locked && board.layout.pages.length > 1,
			run: () => void removePage(current)
		},
		previousPage: {
			id: 'previousPage',
			label: m.commands.previousPage,
			icon: 'icon-[material-symbols-light--chevron-left]',
			shortcut: { key: 'PageUp', ctrl: true },
			enabled: () => pageIndex > 0,
			run: () => showPage(board.layout.pages[pageIndex - 1].id)
		},
		nextPage: {
			id: 'nextPage',
			label: m.commands.nextPage,
			icon: 'icon-[material-symbols-light--chevron-right]',
			shortcut: { key: 'PageDown', ctrl: true },
			enabled: () => pageIndex < board.layout.pages.length - 1,
			run: () => showPage(board.layout.pages[pageIndex + 1].id)
		},
		density: {
			id: 'density',
			label: m.commands.density,
			tip: m.commands.densityTip,
			icon: 'icon-[material-symbols-light--density-medium]',
			enabled: () => !board.locked,
			menu: () => DENSITIES.map((d) => ({ label: m.density[d], checked: current.density === d, run: run(() => board.setDensity(current.id, d)) }))
		},
		refresh: {
			id: 'refresh',
			label: m.commands.refresh,
			tip: m.commands.refreshTip,
			icon: 'icon-[material-symbols-light--refresh]',
			enabled: () => !refreshing && allWidgets().some((w) => feedUrls(w).length > 0 || !!placeOf(w)),
			run: () => void refresh()
		},
		settings: {
			id: 'settings',
			label: m.commands.settings,
			icon: 'icon-[material-symbols-light--settings-outline]',
			enabled: () => !!selectedWidget && !!widgetKind(selectedWidget.type),
			run: () => (editing = board.selected)
		},
		view: {
			id: 'view',
			label: m.commands.view,
			icon: 'icon-[material-symbols-light--view-agenda-outline]',
			enabled: () => !!selectedWidget && !!widgetKind(selectedWidget.type)?.views.length,
			menu: viewMenu
		},
		markRead: {
			id: 'markRead',
			label: m.commands.markRead,
			icon: 'icon-[material-symbols-light--done-all]',
			enabled: () => feedUrls(selectedWidget).length > 0,
			run: () => board.selected && markAllRead(board.selected)
		},
		remove: {
			id: 'remove',
			label: m.commands.remove,
			icon: 'icon-[material-symbols-light--delete-outline]',
			shortcut: { key: 'Delete' },
			enabled: () => !!board.selected && !board.locked,
			run: () => board.selected && void remove(board.selected)
		},
		width: { id: 'width', label: m.commands.width, icon: 'icon-[material-symbols-light--width]', enabled: () => !!selectedItem && !board.locked && !stacked, menu: widthMenu },
		height: { id: 'height', label: m.commands.height, icon: 'icon-[material-symbols-light--height]', enabled: () => !!selectedItem && !board.locked, menu: heightMenu },
		up: {
			id: 'up',
			label: m.commands.up,
			icon: 'icon-[material-symbols-light--arrow-upward]',
			shortcut: { key: 'ArrowUp', alt: true },
			enabled: () => !board.locked && board.canStep(board.selected, 'up', stacked),
			run: () => board.selected && run(() => board.step(board.selected!, 'up', stacked))()
		},
		down: {
			id: 'down',
			label: m.commands.down,
			icon: 'icon-[material-symbols-light--arrow-downward]',
			shortcut: { key: 'ArrowDown', alt: true },
			enabled: () => !board.locked && board.canStep(board.selected, 'down', stacked),
			run: () => board.selected && run(() => board.step(board.selected!, 'down', stacked))()
		},
		left: {
			id: 'left',
			label: m.commands.left,
			icon: 'icon-[material-symbols-light--arrow-back]',
			shortcut: { key: 'ArrowLeft', alt: true },
			enabled: () => !board.locked && board.canStep(board.selected, 'left', stacked),
			run: () => board.selected && run(() => board.step(board.selected!, 'left', stacked))()
		},
		right: {
			id: 'right',
			label: m.commands.right,
			icon: 'icon-[material-symbols-light--arrow-forward]',
			shortcut: { key: 'ArrowRight', alt: true },
			enabled: () => !board.locked && board.canStep(board.selected, 'right', stacked),
			run: () => board.selected && run(() => board.step(board.selected!, 'right', stacked))()
		},
		toPage: {
			id: 'toPage',
			label: m.commands.toPage,
			icon: 'icon-[material-symbols-light--move-item-outline]',
			enabled: () => !!board.selected && !board.locked && board.layout.pages.length > 1,
			menu: toPageMenu
		},
		deselect: { id: 'deselect', label: m.commands.deselect, icon: 'icon-[material-symbols-light--deselect]', shortcut: { key: 'Escape' }, enabled: () => !!board.selected, run: () => (board.selected = null) }
	} satisfies Record<string, Command>;

	$effect(() => installCommandKeys(() => Object.values(commands)));

	const keys = $derived(brandMessages().keys);
	const keysOf = (cmd: Command) => (cmd.shortcut ? shortcutLabel(cmd.shortcut, keys) : undefined);
	const entry = (cmd: Command): MenuEntry => ({ label: cmd.label, icon: cmd.icon, keys: keysOf(cmd), disabled: cmd.enabled ? !cmd.enabled() : false, run: () => cmd.run?.() });

	function pagesMenu(): MenuEntry[] {
		const c = commands;
		return [
			...board.layout.pages.map((p) => ({
				label: nameOf(p),
				icon: p.id === home ? 'icon-[material-symbols-light--home-outline]' : undefined,
				checked: p.id === current.id,
				run: () => showPage(p.id)
			})),
			{ separator: true },
			{ label: m.commands.makeDefault, icon: 'icon-[material-symbols-light--home-outline]', checked: home === current.id, disabled: home === current.id, run: makeDefault },
			{ separator: true },
			entry(c.newPage),
			entry(c.renamePage),
			entry(c.removePage),
			{ separator: true },
			entry(c.previousPage),
			entry(c.nextPage)
		];
	}

	const tabs: RibbonTab[] = [
		{
			id: 'start',
			label: m.ribbon.tabs.start,
			groups: [
				{ id: 'widgets', label: m.ribbon.groups.widgets, items: [commands.add] },
				{ id: 'page', label: m.ribbon.groups.page, items: [commands.pages, commands.newPage] },
				{ id: 'layout', label: m.ribbon.groups.layout, items: [commands.density] },
				{ id: 'feeds', label: m.ribbon.groups.feeds, items: [commands.refresh] }
			]
		},
		{
			id: 'widget',
			label: m.ribbon.tabs.widget,
			contextual: true,
			visible: () => !!board.selected,
			groups: [
				{ id: 'widget', label: m.ribbon.groups.widget, items: [commands.settings, commands.view, commands.markRead, commands.remove] },
				{ id: 'size', label: m.ribbon.groups.size, items: [commands.width, commands.height] },
				{ id: 'order', label: m.ribbon.groups.order, items: [commands.up, commands.down, commands.left, commands.right, commands.toPage] }
			]
		}
	];

	/** A menu entry that opens a second menu at the same place (menus have no submenus) */
	function follow(cmd: Command, entries: () => MenuEntry[]): MenuEntry {
		return {
			label: cmd.label + ' …',
			icon: cmd.icon,
			disabled: cmd.enabled ? !cmd.enabled() : false,
			run: () => {
				const { x, y, above } = contextMenu;
				setTimeout(() => {
					contextMenu.x = x;
					contextMenu.y = y;
					contextMenu.above = above;
					contextMenu.entries = entries();
				});
			}
		};
	}

	/** A note's file: open it in its tool, show it in Files (links, so a middle click opens a new tab) */
	function noteEntries(id: string): MenuEntry[] {
		const w = board.widget(id);
		const path = w?.type === 'note' && typeof w.config.path === 'string' ? w.config.path : null;
		if (!path) return [];
		const format = formatsOf(basename(path), 'file', { fallback: true })[0];
		return [
			{ separator: true },
			...(format ? [{ label: m.note.openIn(toolName(format.tool)), icon: 'icon-[material-symbols-light--edit-note]', href: openUrl(format, path), run: () => navigate(openUrl(format, path)) }] : []),
			{ label: m.note.showInFiles, icon: 'icon-[material-symbols-light--open-in-new]', href: filesUrl(path), run: () => navigate(filesUrl(path)) }
		];
	}

	/** A media widget's source: play it in the Media Player, show it in Files */
	function mediaEntries(id: string): MenuEntry[] {
		const w = board.widget(id);
		const path = w?.type === 'media' && typeof w.config.path === 'string' ? w.config.path : null;
		if (!path) return [];
		const player = `/media-player/player?path=${encodeURIComponent(path)}`;
		return [
			{ separator: true },
			{ label: m.media.openIn(toolName('media-player')), icon: 'icon-[material-symbols-light--play-circle-outline]', href: player, run: () => navigate(player) },
			{ label: m.media.showInFiles, icon: 'icon-[material-symbols-light--open-in-new]', href: filesUrl(path), run: () => navigate(filesUrl(path)) }
		];
	}

	/** The complete menu of a widget */
	function menu(id: string): MenuEntry[] {
		board.selected = id;
		const c = commands;
		const isFeed = feedUrls(board.widget(id)).length > 0;
		return [
			entry(c.settings),
			follow(c.view, viewMenu),
			...(isFeed ? [entry(c.markRead)] : []),
			...noteEntries(id),
			...mediaEntries(id),
			{ separator: true },
			...(stacked ? [] : [follow(c.width, widthMenu)]),
			follow(c.height, heightMenu),
			{ separator: true },
			entry(c.up),
			entry(c.down),
			entry(c.left),
			entry(c.right),
			...(board.layout.pages.length > 1 ? [follow(c.toPage, toPageMenu)] : []),
			{ separator: true },
			entry(c.remove)
		];
	}

	// --- Moving and sizing with a mouse ---
	/**
	 * Follows the pointer from `e`: `next` gives the page for the cells moved across and down (counted from where it
	 * started, scrolling included); letting go keeps the last one. A press that doesn't move stays a click.
	 */
	function track(e: PointerEvent, id: string, next: (columns: number, rows: number) => Page | null) {
		if (!grid || !main || board.locked) return;
		e.preventDefault();
		const scroller = main;
		const start = { x: e.clientX, y: e.clientY, scroll: scroller.scrollTop };
		const pitchX = (grid.clientWidth - GAP_PX * (GRID - 1)) / GRID + GAP_PX;
		const pitchY = ROW_PX;
		let moved = false;
		let last = { columns: 0, rows: 0 };
		const move = (ev: PointerEvent) => {
			// Near the top or bottom edge the page scrolls along
			const box = scroller.getBoundingClientRect();
			if (ev.clientY > box.bottom - 48) scroller.scrollTop += 16;
			else if (ev.clientY < box.top + 48) scroller.scrollTop -= 16;
			const dx = ev.clientX - start.x;
			const dy = ev.clientY - start.y + scroller.scrollTop - start.scroll;
			if (!moved && Math.hypot(dx, dy) < 5) return;
			moved = true;
			const cells = { columns: Math.round(dx / pitchX), rows: Math.round(dy / pitchY) };
			if (gesture && cells.columns === last.columns && cells.rows === last.rows) return;
			last = cells;
			const page = next(cells.columns, cells.rows);
			if (page) gesture = { id, page };
		};
		const up = () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
			window.removeEventListener('pointercancel', up);
			const page = gesture?.page;
			gesture = null;
			if (!moved) return;
			// The click that ends a move doesn't pick the widget
			const swallow = (c: MouseEvent) => c.stopPropagation();
			window.addEventListener('click', swallow, { capture: true, once: true });
			setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
			if (page && JSON.stringify(page.items) !== JSON.stringify(current.items)) run(() => board.keepPage(page))();
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
		window.addEventListener('pointercancel', up);
	}

	function startMove(e: PointerEvent, id: string) {
		const item = board.item(id);
		if (item) track(e, id, (dx, dy) => board.placed(id, item.x + dx, item.y + dy));
	}

	function startSize(e: PointerEvent, id: string) {
		const item = board.item(id);
		if (item) track(e, id, (dx, dy) => board.sized(id, { w: item.w + dx, h: item.h + dy }));
	}

	/** The widget gets the height in rows its content needs */
	function fit(id: string) {
		const card = grid?.querySelector<HTMLElement>(`[data-widget="${id}"] > section`);
		const head = card?.querySelector<HTMLElement>('header');
		const content = card?.querySelector<HTMLElement>('[data-content]');
		if (!card || !head || !content) return;
		const file = board.files.get(id);
		const flush = !!file && 'widget' in file && widgetKind(file.widget.type)?.flush;
		// Head, content (as high as it needs: without filling the body), the body's padding below (a `flush` kind's is
		// part of its content) and the border
		content.style.minHeight = '0';
		const px = head.offsetHeight + content.offsetHeight + (flush ? 0 : CARD[current.density].bodyPad) + 2;
		content.style.minHeight = '';
		const h = Math.min(MAX_ROWS, Math.max(MIN_ROWS, Math.ceil((px + GAP_PX) / ROW_PX)));
		run(() => board.resize(id, { h }))();
	}

	const waiting = $derived(
		[...new Set(allWidgets().flatMap(feedUrls))].filter((url) => {
			const view = jobs.view('feed', { url });
			return !view.job?.result;
		}).length
	);
	const saveState = $derived<SaveState | null>(
		board.saveError
			? { state: 'error', text: m.home.saveFailed(board.saveError) }
			: board.saving
				? { state: 'saving', text: brandMessages().save.saving }
				: board.files.size
					? { state: 'saved', text: brandMessages().save.saved }
					: null
	);
	$effect(() => setBrandFooter({ status: footer as Snippet, save: saveState }));
</script>

{#snippet footer()}
	{#if board.layout.pages.length > 1}
		<button class="btn btn-ghost btn-xs" onclick={(e) => openMenuAbove(e, pagesMenu())}>{m.pages.current(nameOf(current))}</button>
		<span>·</span>
	{/if}
	<span>{m.home.count(board.files.size)}</span>
	{#if waiting}<span>· {m.home.waiting(waiting)}</span>{/if}
{/snippet}

<div class="flex h-full min-h-0 flex-col">
	<Ribbon {tabs} storage="start" initial="start" collapsedByDefault />
	<!-- A click on the free area ends the selection -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<main
		class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4"
		bind:this={main}
		onclick={(e) => {
			if (!(e.target as HTMLElement).closest('[data-widget]')) board.selected = null;
		}}
	>
		{#if board.locked}
			<div role="alert" class="alert alert-warning">{m.pages.locked}</div>
		{/if}
		{#if !board.loaded}
			<span class="loading loading-spinner m-6"></span>
		{:else if board.error}
			<div role="alert" class="alert alert-error">{m.home.loadFailed(board.error)}</div>
		{:else if !board.files.size}
			<div class="flex max-w-prose flex-col gap-3">
				<p class="opacity-80">{m.home.empty}</p>
				<div class="flex flex-wrap gap-2">
					{#each WIDGET_KINDS as kind (kind.type)}
						<button class="btn btn-sm" onclick={() => void add(kind.type)}>
							<span class={[kind.icon, 'size-5']} aria-hidden="true"></span>{m.types[kind.type]}
						</button>
					{/each}
				</div>
				<p class="text-sm opacity-70">{m.home.homeHint}</p>
			</div>
		{:else if !current.items.length}
			<p class="opacity-80">{m.pages.empty}</p>
		{:else}
			<div
				class="grid gap-x-4"
				style:grid-template-columns={stacked ? '1fr' : `repeat(${GRID}, minmax(0, 1fr))`}
				style:grid-auto-rows="{ROW_PX}px"
				role="list"
				bind:this={grid}
			>
				{#each shown as item (item.id)}
					<WidgetCard
						id={item.id}
						x={stacked ? null : item.x}
						y={stacked ? null : item.y}
						w={item.w}
						h={item.h}
						density={current.density}
						active={gesture?.id === item.id}
						menu={() => menu(item.id)}
						onmovestart={(e) => startMove(e, item.id)}
						onsizestart={(e) => startSize(e, item.id)}
						touch={coarsePointer.current || stacked}
					/>
				{/each}
			</div>
		{/if}
	</main>
</div>

{#if editing}
	{#key editing}
		<WidgetDialog id={editing} onclose={() => (editing = null)} />
	{/key}
{/if}

{#if naming}
	{@const p = board.page(naming)}
	{#key naming}
		<PageDialog name={p.name} onkeep={(name) => run(() => board.renamePage(p.id, name))()} onclose={() => (naming = null)} />
	{/key}
{/if}
