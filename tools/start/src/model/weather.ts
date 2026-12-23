import { jobs } from '@in-browser/jobs/client.svelte.js';
import { keyOf } from '@in-browser/jobs/frame.js';
import { weatherKind, type Weather, type WeatherRequest } from '@in-browser/jobs/kinds/weather.js';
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

/** What the detailed view shows beside the weather now, each to be left out in the settings (`config.hide`; what a
 *  newer version adds shows until it is hidden) */
export const WEATHER_PARTS = ['hours', 'days', 'wind', 'rain'] as const;
export type WeatherPart = (typeof WEATHER_PARTS)[number];

/** The parts left out, those of a newer version too */
export const hiddenParts = (widget: Widget | null): string[] =>
	Array.isArray(widget?.config.hide) ? widget.config.hide.filter((p): p is string => typeof p === 'string') : [];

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

/**
 * The degrees from `low` to `high` as a scale of at most `room` numbers: all of them, else evenly left out – never
 * the lowest, `now` and the highest
 */
export function temperatureScale(low: number, now: number, high: number, room: number): number[] {
	const all = Array.from({ length: high - low + 1 }, (_, i) => low + i);
	for (let step = 1; step <= all.length; step++) {
		const near = (n: number, to: number, by: number) => Math.abs(n - to) < by;
		const scale = all.filter((n) => n === low || n === now || n === high || ((n - low) % step === 0 && !near(n, high, step) && !near(n, now, step / 2)));
		if (scale.length <= room) return scale;
	}
	return [...new Set([low, now, high])];
}

/** Upper bounds of the wind forces 0–11 in km/h; from the last one on it is 12 */
const BEAUFORT = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
export const windForce = (kmh: number): number => BEAUFORT.filter((limit) => kmh >= limit).length;

/** The eighth of the compass (0 north, 2 east …) of a direction in degrees */
export const compassPoint = (degrees: number): number => ((Math.round(degrees / 45) % 8) + 8) % 8;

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

/** When this page last completed a forecast (key of the request → time) */
const completed = new Map<string, number>();

/**
 * A forecast without the wind of its days was fetched before it was asked for, or by a hub not updated yet: this
 * browser fetches it anew – at most every 30 min, whatever comes back
 */
export async function completeWeather(request: WeatherRequest, weather: Weather) {
	const key = keyOf(request);
	if (weather.days.some((d) => d.wind !== undefined) || Date.now() - (completed.get(key) ?? 0) < 30 * 60_000) return;
	completed.set(key, Date.now());
	await jobs.ask('weather', request);
}

/** The weather of all widgets, fetched now (directly, else asked of a hub) */
export async function refreshWeather(widgets: readonly (Widget | null)[]) {
	const requests = new Map(widgets.flatMap((w) => jobsOf(w).filter((j) => j.kind === 'weather')).map((j) => [j.key, j.request]));
	await Promise.all([...requests.values()].map((request) => jobs.ask('weather', request)));
}
