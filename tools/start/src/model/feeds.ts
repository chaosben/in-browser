import { keyOf } from '@in-browser/jobs/frame.js';
import { feedKind } from '@in-browser/jobs/kinds/feed.js';
import { jobs } from '@in-browser/jobs/client.svelte.js';
import type { Widget } from './types.js';

// Feed widgets and their jobs: each feed address is one job (`@in-browser/jobs`), shared by every widget showing it.

export const EVERY_CHOICES = [15, 30, 60, 180, 720, 1440] as const;
export const COUNT_CHOICES = [5, 8, 10, 15, 20, 30, 50, 100] as const;
export const DEFAULT_EVERY = 30;
export const DEFAULT_COUNT = 8;

export const feedUrls = (widget: Widget | null): string[] =>
	widget?.type === 'feed' && Array.isArray(widget.config.feeds) ? widget.config.feeds.filter((u): u is string => typeof u === 'string') : [];

/** Minutes between two fetches (the user's choice) */
export const everyOf = (widget: Widget): number => (typeof widget.config.every === 'number' && widget.config.every > 0 ? widget.config.every : DEFAULT_EVERY);
export const countOf = (widget: Widget): number => (typeof widget.config.count === 'number' && widget.config.count > 0 ? Math.min(100, widget.config.count) : DEFAULT_COUNT);

/** Minutes between fetches of `url`: of every widget showing it, the shortest time counts */
export function everyFor(url: string, widgets: readonly (Widget | null)[]): number {
	const times = widgets.filter((w): w is Widget => !!w && feedUrls(w).includes(url)).map(everyOf);
	return times.length ? Math.min(...times) : DEFAULT_EVERY;
}

/** The key of a feed's job (also the feed's name in the read entries) */
export function feedKey(url: string): string | null {
	const request = feedKind.normalize({ url });
	return request ? keyOf(request) : null;
}

/** The feeds of all widgets, fetched now (directly, else asked of a hub) */
export async function refreshFeeds(widgets: readonly (Widget | null)[]) {
	const urls = [...new Set(widgets.flatMap(feedUrls))];
	await Promise.all(urls.map((url) => jobs.ask('feed', { url })));
}
