import type { Component } from 'svelte';
import type { Widget } from '#lib/model/types.js';
import { DEFAULT_COUNT, DEFAULT_EVERY } from '#lib/model/feeds.js';
import { firstTools } from '#lib/model/tools.js';
import FeedWidget from './FeedWidget.svelte';
import FolderWidget from './FolderWidget.svelte';
import LinksWidget from './LinksWidget.svelte';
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
	/** Its height when added, in rows of the grid */
	rows: number;
}

export const WIDGET_KINDS: readonly WidgetKind[] = [
	{ type: 'links', icon: 'icon-[material-symbols-light--link]', defaults: () => ({ links: [] }), component: LinksWidget, setUp: true, views: ['rows', 'columns', 'tiles'], rows: 28 },
	{ type: 'tools', icon: 'icon-[material-symbols-light--apps]', defaults: () => ({ tools: firstTools() }), component: ToolsWidget, setUp: true, views: ['tiles', 'rows'], rows: 21 },
	{ type: 'search', icon: 'icon-[material-symbols-light--travel-explore]', defaults: () => ({ searches: [{ id: 'a', preset: 'duckduckgo' }, { id: 'b', preset: 'wikipedia' }] }), component: SearchWidget, setUp: true, views: ['one', 'each', 'side'], rows: 21 },
	{ type: 'weather', icon: 'icon-[material-symbols-light--partly-cloudy-day]', defaults: () => ({ every: 60 }), component: WeatherWidget, setUp: true, views: ['detailed', 'compact'], rows: 63 },
	{ type: 'feed', icon: 'icon-[material-symbols-light--rss-feed]', defaults: () => ({ feeds: [], count: DEFAULT_COUNT, every: DEFAULT_EVERY }), component: FeedWidget, setUp: true, views: ['text', 'titles', 'images', 'tiles'], rows: 63 },
	{ type: 'recent', icon: 'icon-[material-symbols-light--history]', defaults: () => ({ count: 10 }), component: RecentWidget, setUp: false, views: ['list', 'tiles'], rows: 42 },
	{ type: 'folder', icon: 'icon-[material-symbols-light--folder-outline]', defaults: () => ({ path: '/' }), component: FolderWidget, setUp: true, views: ['list', 'tiles'], rows: 49 },
	{ type: 'note', icon: 'icon-[material-symbols-light--sticky-note-2-outline]', defaults: () => ({ text: '' }), component: NoteWidget, setUp: false, views: [], rows: 28 },
	{ type: 'status', icon: 'icon-[material-symbols-light--monitor-heart-outline]', defaults: () => ({}), component: StatusWidget, setUp: false, views: ['detailed', 'compact'], rows: 35 }
];

export const widgetKind = (type: string) => WIDGET_KINDS.find((k) => k.type === type);

/** How dense every widget shows its rows: spacing, row height and whether details (dates, folders) show */
export type Density = 'compact' | 'normal' | 'roomy';
export const DENSITIES: readonly Density[] = ['compact', 'normal', 'roomy'];

export const densityOf = (widget: Widget): Density => DENSITIES.find((d) => d === widget.config.density) ?? 'normal';

/** The widget's view: the one chosen, if its kind still has it, else the kind's default */
export function viewOf(widget: Widget): string {
	const views = widgetKind(widget.type)?.views ?? [];
	return views.find((v) => v === widget.config.view) ?? views[0] ?? '';
}

/** The grid: height of a row – fine, so a widget fitted to its content leaves little room below it – and the gap
 *  between widgets (px). A widget of `h` rows is `h × ROW_PX − GAP_PX` high: its last 16 px are the gap below it. */
export const ROW_PX = 8;
export const GAP_PX = 16;

/** Row spacing per density (Tailwind classes, written out in full) */
export const ROW_GAP: Record<Density, string> = { compact: 'gap-0', normal: 'gap-1', roomy: 'gap-2' };
export const ROW_PAD: Record<Density, string> = { compact: 'py-0.5', normal: 'py-1', roomy: 'py-2' };
