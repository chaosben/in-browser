import { jobs } from '@in-browser/jobs/client.svelte.js';
import { keyOf } from '@in-browser/jobs/frame.js';
import { weatherKind, type WeatherRequest } from '@in-browser/jobs/kinds/weather.js';
import { feedKey, feedUrls } from './feeds.js';
import type { Widget } from './types.js';

// Weather widgets: a place (its name and where it is) whose forecast is a job (`@in-browser/jobs`, kind `weather`),
// shared by every widget showing a place within about 1 km. Places are found by Open-Meteo's search, from the
// browser, only while the user searches in the settings.

export interface Place {
	name: string;
	/** Region and country, to tell places of one name apart */
	detail: string;
	lat: number;
	lon: number;
}

export const WEATHER_EVERY_CHOICES = [30, 60, 180, 360] as const;
export const DEFAULT_WEATHER_EVERY = 60;

export function placeOf(widget: Widget | null): Place | null {
	const p = widget?.type === 'weather' ? (widget.config.place as Partial<Place> | undefined) : undefined;
	if (!p || typeof p.name !== 'string' || typeof p.lat !== 'number' || typeof p.lon !== 'number') return null;
	return { name: p.name, detail: typeof p.detail === 'string' ? p.detail : '', lat: p.lat, lon: p.lon };
}

export const weatherRequest = (place: Place): WeatherRequest | null => weatherKind.normalize({ lat: place.lat, lon: place.lon });

export const weatherEveryOf = (widget: Widget): number =>
	WEATHER_EVERY_CHOICES.find((n) => n === widget.config.every) ?? DEFAULT_WEATHER_EVERY;

/**
 * Minutes between fetches of a place's forecast: of every widget showing it (one job for all of them), the shortest
 * time counts – the same on every device, so none writes another interval into the job
 */
export function weatherEveryFor(request: WeatherRequest, widgets: readonly (Widget | null)[]): number {
	const key = keyOf(request);
	const times = widgets.flatMap((w) => {
		const place = placeOf(w);
		const asked = place && weatherRequest(place);
		return w && asked && keyOf(asked) === key ? [weatherEveryOf(w)] : [];
	});
	return times.length ? Math.min(...times) : DEFAULT_WEATHER_EVERY;
}

/** Places named like `query`, in the browser's language */
export async function findPlaces(query: string, lang: string): Promise<Place[]> {
	const params = new URLSearchParams({ name: query.trim(), count: '8', language: lang, format: 'json' });
	const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15_000) });
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	const answer = (await response.json()) as { results?: { name?: unknown; latitude?: unknown; longitude?: unknown; admin1?: unknown; country?: unknown }[] };
	return (answer.results ?? []).flatMap((r): Place[] =>
		typeof r.name === 'string' && typeof r.latitude === 'number' && typeof r.longitude === 'number'
			? [{ name: r.name, detail: [r.admin1, r.country].filter((v): v is string => typeof v === 'string' && v !== r.name).join(', '), lat: r.latitude, lon: r.longitude }]
			: []
	);
}

/** The jobs a widget keeps: its kind, request and the key of the request */
function jobsOf(widget: Widget | null): { kind: string; request: unknown; key: string }[] {
	const feeds = feedUrls(widget).flatMap((url) => {
		const key = feedKey(url);
		return key ? [{ kind: 'feed', request: { url }, key }] : [];
	});
	const place = placeOf(widget);
	const request = place && weatherRequest(place);
	return request ? [...feeds, { kind: 'weather', request, key: keyOf(request) }] : feeds;
}

/** Jobs of the widgets `gone` (removed, or as they were before a change) that no widget keeps any more: they go */
export async function dropUnused(gone: readonly (Widget | null)[], widgets: readonly (Widget | null)[]) {
	const used = new Set(widgets.flatMap(jobsOf).map((j) => `${j.kind}/${j.key}`));
	const unused = new Map(gone.flatMap(jobsOf).filter((j) => !used.has(`${j.kind}/${j.key}`)).map((j) => [`${j.kind}/${j.key}`, j]));
	await Promise.all([...unused.values()].map((j) => jobs.drop(j.kind, j.request).catch((e: unknown) => console.warn('[start] drop', e))));
}

/** The weather of all widgets, fetched now (directly, else asked of a hub) */
export async function refreshWeather(widgets: readonly (Widget | null)[]) {
	const requests = new Map(widgets.flatMap((w) => jobsOf(w).filter((j) => j.kind === 'weather')).map((j) => [j.key, j.request]));
	await Promise.all([...requests.values()].map((request) => jobs.ask('weather', request)));
}
