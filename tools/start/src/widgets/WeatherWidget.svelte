<script lang="ts">
	// The weather of one place: now and today (compact), or with the next hours and seven days (detailed). The
	// forecast is a job (`@in-browser/jobs`, kind `weather`): fetched by this browser or the user's hub, from
	// Open-Meteo, whose data needs its name beside it.
	import { untrack } from 'svelte';
	import { jobs } from '@in-browser/jobs/client.svelte.js';
	import type { Weather } from '@in-browser/jobs/kinds/weather.js';
	import { board } from '#lib/model/board.svelte.js';
	import { placeOf, weatherEveryFor, weatherRequest } from '#lib/model/weather.js';
	import { intlLocale, m } from '#lib/i18n/index.js';
	import { viewOf, type WidgetProps } from './index.js';

	let { widget, density }: WidgetProps = $props();

	const place = $derived(placeOf(widget));
	const request = $derived(place ? weatherRequest(place) : null);
	const compact = $derived(viewOf(widget) === 'compact');

	// The page keeps the job of the place it shows; of all widgets showing the place the shortest interval counts
	const every = $derived(request ? weatherEveryFor(request, [...board.files.keys()].map((id) => board.widget(id))) * 60_000 : 0);
	$effect(() => {
		const asked = request;
		const interval = every;
		if (!asked) return;
		untrack(() => void jobs.want('weather', asked, interval).catch((e: unknown) => console.warn('[start] weather', e)));
		return () => jobs.release('weather', asked);
	});

	const view = $derived(request ? jobs.view('weather', request) : null);
	const weather = $derived.by(() => {
		const result = view?.job?.result as Weather | undefined;
		return result && typeof result === 'object' && result.now && Array.isArray(result.hours) && Array.isArray(result.days) ? result : null;
	});

	/** Kind of weather by its WMO code: its words and its symbol by day and night (classes written out in full) */
	function look(code: number, day = true): { text: string; icon: string } {
		const c = m.weather.codes;
		if (code === 0) return { text: c.clear, icon: day ? 'icon-[material-symbols-light--sunny]' : 'icon-[material-symbols-light--clear-night]' };
		if (code <= 2) return { text: c.partly, icon: day ? 'icon-[material-symbols-light--partly-cloudy-day]' : 'icon-[material-symbols-light--partly-cloudy-night]' };
		if (code === 3) return { text: c.overcast, icon: 'icon-[material-symbols-light--cloud]' };
		if (code === 45 || code === 48) return { text: c.fog, icon: 'icon-[material-symbols-light--foggy]' };
		if (code === 56 || code === 57 || code === 66 || code === 67) return { text: c.freezing, icon: 'icon-[material-symbols-light--rainy-snow]' };
		if (code >= 51 && code <= 55) return { text: c.drizzle, icon: 'icon-[material-symbols-light--rainy-light]' };
		if (code === 65) return { text: c.heavyRain, icon: 'icon-[material-symbols-light--rainy-heavy]' };
		if (code >= 61 && code <= 63) return { text: c.rain, icon: 'icon-[material-symbols-light--rainy]' };
		if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { text: c.snow, icon: 'icon-[material-symbols-light--weather-snowy]' };
		if (code >= 80 && code <= 82) return { text: c.showers, icon: 'icon-[material-symbols-light--rainy]' };
		if (code === 96 || code === 99) return { text: c.hail, icon: 'icon-[material-symbols-light--weather-hail]' };
		if (code === 95) return { text: c.thunder, icon: 'icon-[material-symbols-light--thunderstorm]' };
		return { text: '', icon: 'icon-[material-symbols-light--cloud]' };
	}

	const degrees = (n: number) => `${Math.round(n)}°`;
	/** Times of the place, on its clock */
	const at = (time: number, offset: number, options: Intl.DateTimeFormatOptions) =>
		new Date((time + offset) * 1000).toLocaleString(intlLocale, { ...options, timeZone: 'UTC' });
	const nowSize = $derived({ compact: 'size-9', normal: 'size-12', roomy: 'size-16' }[density]);
	const tempSize = $derived({ compact: 'text-2xl', normal: 'text-3xl', roomy: 'text-4xl' }[density]);
</script>

{#if !place}
	<p class="text-sm opacity-70">{m.weather.empty}</p>
{:else if !weather}
	<p class="text-sm opacity-70">{view?.error ? m.weather.failed : m.weather.waiting}</p>
{:else}
	{@const now = look(weather.now.code, weather.now.day)}
	{@const today = weather.days[0]}
	<div class="flex flex-col gap-3">
		<div class="flex items-center gap-3">
			<span class={[now.icon, nowSize, 'shrink-0']} role="img" aria-label={now.text}></span>
			<div class="min-w-0 flex-1">
				<p class="flex items-baseline gap-2">
					<span class={[tempSize, 'font-light']}>{degrees(weather.now.temp)}</span>
					{#if today}<span class="text-sm opacity-70">{degrees(today.max)} / {degrees(today.min)}</span>{/if}
				</p>
				<p class="truncate text-sm">{now.text} · {place.name}</p>
				{#if !compact && density !== 'compact'}
					<p class="text-xs opacity-70">{m.weather.wind(String(Math.round(weather.now.wind)))}{today ? ` · ${m.weather.rain(today.rain)}` : ''}</p>
				{/if}
			</div>
		</div>
		{#if !compact}
			<ul class="flex gap-1 overflow-x-auto pb-1" aria-label={m.weather.today}>
				{#each weather.hours.filter((_, i) => i % 3 === 0) as hour (hour.time)}
					{@const kind = look(hour.code, hour.day !== false)}
					<li class="flex min-w-10 flex-1 flex-col items-center gap-0.5 text-xs">
						<span class="opacity-70">{at(hour.time, weather.offset, { hour: 'numeric' })}</span>
						<span class={[kind.icon, 'size-6']} role="img" aria-label={kind.text}></span>
						<span>{degrees(hour.temp)}</span>
						{#if hour.rain >= 20}<span class="text-[0.65rem] opacity-70">{hour.rain} %</span>{/if}
					</li>
				{/each}
			</ul>
			<ul class="flex flex-col">
				{#each weather.days as day, i (day.time)}
					{@const kind = look(day.code)}
					<li class={['flex items-center gap-2 text-sm', density === 'compact' ? 'py-0' : density === 'roomy' ? 'py-1.5' : 'py-0.5']}>
						<span class="w-12 shrink-0">{i === 0 ? m.weather.today : at(day.time, weather.offset, { weekday: 'short' })}</span>
						<span class={[kind.icon, 'size-5 shrink-0']} role="img" aria-label={kind.text}></span>
						<span class="w-12 shrink-0 text-xs opacity-70">{day.rain >= 20 ? `${day.rain} %` : ''}</span>
						<span class="flex-1 text-right">{degrees(day.max)} <span class="opacity-60">{degrees(day.min)}</span></span>
					</li>
				{/each}
			</ul>
		{/if}
		<a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" class="link link-hover text-xs opacity-70">{m.weather.source}</a>
	</div>
{/if}
