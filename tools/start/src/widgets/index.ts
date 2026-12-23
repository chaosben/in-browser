import type { Component } from 'svelte';
import type { Density, Widget } from '#lib/model/types.js';
import { DEFAULT_COUNT, DEFAULT_EVERY } from '#lib/model/feeds.js';
import { firstTools } from '#lib/model/tools.js';
import FeedWidget from './FeedWidget.svelte';
import FolderWidget from './FolderWidget.svelte';
import LinksWidget from './LinksWidget.svelte';
import MediaWidget from './MediaWidget.svelte';
import NoteWidget from './NoteWidget.svelte';
import RecentWidget from './RecentWidget.svelte';
import SearchWidget from './SearchWidget.svelte';
import StatusWidget from './StatusWidget.svelte';
import ToolsWidget from './ToolsWidget.svelte';
import WeatherWidget from './WeatherWidget.svelte';

// The kinds of widgets: each with its icon, its settings when new, its component and whether it has settings (the
// dialog's fields are in `WidgetDialog.svelte`). A new kind is an entry here, its component, its texts and help.

export interface WidgetProps {
	id: string;
	widget: Widget;
	/** Its page's density: spacing, sizes and second lines – never what the view is for */
	density: Density;
}

export interface WidgetKind {
	type: string;
	icon: string;
	defaults: () => Record<string, unknown>;
	component: Component<WidgetProps>;
	/** Its settings dialog opens when it is added (it has nothing to show before) */
	setUp: boolean;
	/** The ways it can be shown (`config.view`), the default first; texts in `m.views[type]` */
	views: readonly string[];
	/** Its titles and names can wrap in full (`config.wrap`): whether they do without a choice; missing: nothing to wrap */
	wraps?: boolean;
	/** Its content reaches the card's edges (a picture); it sets the padding of `CARD` itself where it needs one */
	flush?: boolean;
	/** Its height when added, in rows of the grid */
	rows: number;
}

export const WIDGET_KINDS: readonly WidgetKind[] = [
	{ type: 'links', icon: 'icon-[material-symbols-light--link]', defaults: () => ({ links: [] }), component: LinksWidget, setUp: true, views: ['rows', 'columns', 'tiles'], wraps: false, rows: 28 },
	{ type: 'tools', icon: 'icon-[material-symbols-light--apps]', defaults: () => ({ tools: firstTools() }), component: ToolsWidget, setUp: true, views: ['tiles', 'rows'], wraps: false, rows: 21 },
	{ type: 'search', icon: 'icon-[material-symbols-light--travel-explore]', defaults: () => ({ searches: [{ id: 'a', preset: 'duckduckgo' }, { id: 'b', preset: 'wikipedia' }] }), component: SearchWidget, setUp: true, views: ['one', 'each', 'side'], rows: 21 },
	{ type: 'weather', icon: 'icon-[material-symbols-light--partly-cloudy-day]', defaults: () => ({ every: 60 }), component: WeatherWidget, setUp: true, views: ['detailed', 'compact'], rows: 63 },
	{ type: 'feed', icon: 'icon-[material-symbols-light--rss-feed]', defaults: () => ({ feeds: [], count: DEFAULT_COUNT, every: DEFAULT_EVERY }), component: FeedWidget, setUp: true, views: ['text', 'titles', 'images', 'tiles'], wraps: true, rows: 63 },
	{ type: 'recent', icon: 'icon-[material-symbols-light--history]', defaults: () => ({ count: 10 }), component: RecentWidget, setUp: false, views: ['list', 'tiles'], wraps: false, rows: 42 },
	{ type: 'folder', icon: 'icon-[material-symbols-light--folder-outline]', defaults: () => ({ path: '/' }), component: FolderWidget, setUp: true, views: ['list', 'tiles'], wraps: false, rows: 49 },
	{ type: 'media', icon: 'icon-[material-symbols-light--play-circle-outline]', defaults: () => ({ seconds: 5 }), component: MediaWidget, setUp: true, views: ['picture', 'compact'], wraps: false, flush: true, rows: 42 },
	{ type: 'note', icon: 'icon-[material-symbols-light--sticky-note-2-outline]', defaults: () => ({}), component: NoteWidget, setUp: false, views: [], rows: 28 },
	{ type: 'status', icon: 'icon-[material-symbols-light--monitor-heart-outline]', defaults: () => ({}), component: StatusWidget, setUp: false, views: ['detailed', 'compact'], rows: 35 }
];

export const widgetKind = (type: string) => WIDGET_KINDS.find((k) => k.type === type);

/** The widget's view: the one chosen, if its kind still has it, else the kind's default */
export function viewOf(widget: Widget): string {
	const views = widgetKind(widget.type)?.views ?? [];
	return views.find((v) => v === widget.config.view) ?? views[0] ?? '';
}

/** Titles and names in full, over as many lines as they need (“Wrap text”) */
export const wrapOf = (widget: Widget): boolean =>
	typeof widget.config.wrap === 'boolean' ? widget.config.wrap : (widgetKind(widget.type)?.wraps ?? false);

/** Classes of a title or name: in full when the widget wraps, else cut by `cut` (`truncate`, `line-clamp-2` …) */
export const titleClass = (widget: Widget, cut: string): string => (wrapOf(widget) ? 'block wrap-break-word' : cut);

/** The grid: height of a row – fine, so a widget fitted to its content leaves little room below it – and the gap
 *  between widgets (px). A widget of `h` rows is `h × ROW_PX − GAP_PX` high: its last 16 px are the gap below it. */
export const ROW_PX = 8;
export const GAP_PX = 16;

/** Row spacing per density (Tailwind classes, written out in full) */
export const ROW_GAP: Record<Density, string> = { compact: 'gap-0', normal: 'gap-1', roomy: 'gap-2' };
export const ROW_PAD: Record<Density, string> = { compact: 'py-0.5', normal: 'py-1', roomy: 'py-2' };

/** The card per density: its head (padding, title, symbol) and body (padding; `bodyPad` the padding below in px,
 *  for “Fit to content”) – classes written out in full */
export const CARD: Record<Density, { head: string; title: string; icon: string; body: string; bodyPad: number }> = {
	compact: { head: 'gap-1.5 px-2 py-1', title: 'text-xs', icon: 'size-4', body: 'px-2 pb-2', bodyPad: 8 },
	normal: { head: 'gap-2 px-3 py-1.5', title: 'text-sm', icon: 'size-5', body: 'px-3 pb-3', bodyPad: 12 },
	roomy: { head: 'gap-2.5 px-4 py-2.5', title: 'text-base', icon: 'size-6', body: 'px-4 pb-4', bodyPad: 16 }
};
