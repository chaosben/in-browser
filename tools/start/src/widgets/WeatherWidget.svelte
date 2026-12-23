<script lang="ts">
	// The weather of one place: now and today (compact), or with the next hours and days (detailed). The
	// forecast is a job (`@in-browser/jobs`, kind `weather`): fetched by this browser or the user's hub, from
	// Open-Meteo, whose data needs its name beside it.
	import { untrack } from 'svelte';
	import { jobs } from '@in-browser/jobs/client.svelte.js';
	import type { Weather } from '@in-browser/jobs/kinds/weather.js';
	import { board } from '#lib/model/board.svelte.js';
	import { compassPoint, completeWeather, hiddenParts, placeOf, temperatureScale, weatherEveryFor, weatherRequest, windForce, type WeatherPart } from '#lib/model/weather.js';
	import { intlLocale, m } from '#lib/i18n/index.js';
	import WeatherIcon, { type Sky } from './WeatherIcon.svelte';
	import { viewOf, type WidgetProps } from './index.js';

	let { widget, density }: WidgetProps = $props();

	const place = $derived(placeOf(widget));
	const request = $derived(place ? weatherRequest(place) : null);
	/** The parts shown: none in the compact view, else those not left out in the settings */
	const hidden = $derived(viewOf(widget) === 'compact' ? null : hiddenParts(widget));
	const shows = (part: WeatherPart) => !!hidden && !hidden.includes(part);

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

	$effect(() => {
		const [asked, shown] = [request, weather];
		if (asked && shown) untrack(() => void completeWeather(asked, shown).catch((e: unknown) => console.warn('[start] weather', e)));
	});

	/** The wind for showing: its force, where it comes from (not when calm or unknown) and all of it in words */
	function windOf(kmh: number, degrees: number | undefined) {
		const force = windForce(kmh);
		const from = force > 0 && degrees !== undefined ? degrees : null;
		const point = from === null ? null : compassPoint(from);
		return { force, from, point, text: m.weather.wind(force, String(Math.round(kmh)), point) };
	}

	/** Kind of weather by its WMO code: its picture and its words */
	function look(code: number): { sky: Sky; text: string } {
		const sky = skyOf(code);
		return { sky, text: sky === 'cloud' ? '' : m.weather.codes[sky] };
	}
	function skyOf(code: number): Sky {
		if (code === 0) return 'clear';
		if (code <= 2) return 'partly';
		if (code === 3) return 'overcast';
		if (code === 45 || code === 48) return 'fog';
		if (code === 56 || code === 57 || code === 66 || code === 67) return 'freezing';
		if (code >= 51 && code <= 55) return 'drizzle';
		if (code === 65) return 'heavyRain';
		if (code >= 61 && code <= 63) return 'rain';
		if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
		if (code >= 80 && code <= 82) return 'showers';
		if (code === 96 || code === 99) return 'hail';
		if (code === 95) return 'thunder';
		return 'cloud';
	}

	/** Width of the content; hours and days always fit into it, without a scroll bar */
	let width = $state(0);
	/** How many columns of `min` px have room, with the gap of 4 px */
	const columns = (min: number) => Math.max(1, Math.floor((width + 4) / (min + 4)));
	/** The scale of the day's temperatures beside the picture: as many numbers as have room (widths by the count of
	 *  characters); `small`: only with the one now set smaller */
	function temperatures(low: number, now: number, high: number) {
		const picture = { compact: 36, normal: 48, roomy: 64 }[density] + 12;
		const size = { compact: 24, normal: 30, roomy: 36 }[density];
		const cell = Math.max(`${low}`.length, `${high}`.length) * 7.7 + 6;
		const room = (px: number) => 1 + Math.floor((width - picture - degrees(now).length * px * 0.7) / cell);
		const small = room(size) < new Set([low, now, high]).size;
		return { small, scale: temperatureScale(low, now, high, room(small ? 18 : size)) };
	}
	/** The next 24 hours, evenly apart */
	const step = $derived([1, 2, 3, 4, 6, 8].find((hours) => 24 / hours <= columns(42)) ?? 12);

	const degrees = (n: number) => `${Math.round(n)}°`;
	/** Lowest to highest temperature of a day */
	const span = (day: Weather['days'][number]) => `${degrees(day.min)} / ${degrees(day.max)}`;
	/** Times of the place, on its clock */
	const at = (time: number, offset: number, options: Intl.DateTimeFormatOptions) =>
		new Date((time + offset) * 1000).toLocaleString(intlLocale, { ...options, timeZone: 'UTC' });
	const nowSize = $derived({ compact: 'size-9', normal: 'size-12', roomy: 'size-16' }[density]);
	const tempSize = $derived({ compact: 'text-2xl', normal: 'text-3xl', roomy: 'text-4xl' }[density]);
</script>

<!-- Points where the wind blows to -->
{#snippet arrow(from: number | null)}
	{#if from !== null}
		<span class="icon-[material-symbols-light--arrow-upward] size-4 shrink-0 align-text-bottom" style:rotate="{from + 180}deg" aria-hidden="true"></span>
	{/if}
{/snippet}

{#snippet blowing(wind: ReturnType<typeof windOf>)}
	<span class="flex items-center opacity-70" title={wind.text} role="img" aria-label={wind.text}>{@render arrow(wind.from)}{wind.force}</span>
{/snippet}

{#if !place}
	<p class="text-sm opacity-70">{m.weather.empty}</p>
{:else if !weather}
	<p class="text-sm opacity-70">{view?.error ? m.weather.failed : m.weather.waiting}</p>
{:else}
	{@const now = look(weather.now.code)}
	<!-- The day and hour it is now, also in a forecast some hours old -->
	{@const today = weather.days.findLast((d) => d.time * 1000 <= jobs.now) ?? weather.days[0]}
	{@const hour = weather.hours.findLast((h) => h.time * 1000 <= jobs.now) ?? weather.hours[0]}
	{@const wind = windOf(weather.now.wind, weather.now.from)}
	{@const temp = Math.round(weather.now.temp)}
	{@const low = today ? Math.min(Math.round(today.min), temp) : null}
	{@const high = today ? Math.max(Math.round(today.max), temp) : null}
	{@const temps = m.weather.temps(degrees(temp), low === null ? null : degrees(low), high === null ? null : degrees(high))}
	{@const row = temperatures(low ?? temp, temp, high ?? temp)}
	<div class="flex min-w-0 flex-col gap-3" bind:clientWidth={width}>
		<div class="flex items-center gap-3">
			<WeatherIcon sky={now.sky} day={weather.now.day} label={now.text} class={[nowSize, 'shrink-0']} />
			<div class="min-w-0 flex-1">
				<!-- The degrees of the day as a scale, the one it is now set off -->
				<p class="flex w-fit items-baseline gap-1.5 whitespace-nowrap" title={temps} role="img" aria-label={temps}>
					{#each row.scale as n (n)}
						{#if n === temp}<span class={[row.small ? 'text-lg' : tempSize, 'font-medium']}>{degrees(n)}</span>{:else}<span class="text-xs tabular-nums opacity-60">{n}</span>{/if}
					{/each}
				</p>
				<p class="truncate text-sm">{now.text} · {place.name}</p>
				{#if shows('wind') || (shows('rain') && hour)}
					<p class="text-xs opacity-70">
						{#if shows('wind')}
							{@render arrow(wind.from)}
							{wind.text}
						{/if}
						{#if shows('rain') && hour}{shows('wind') ? '· ' : ''}{m.weather.rain(hour.rain)}{/if}
					</p>
				{/if}
			</div>
		</div>
		{#if shows('hours')}
			{@const hours = weather.hours.filter((_, i) => i % step === 0)}
			{@const rainy = shows('rain') && hours.some((h) => h.rain >= 20)}
			<ul class="flex gap-1" aria-label={m.weather.parts.hours}>
				{#each hours as hour (hour.time)}
					{@const kind = look(hour.code)}
					<li class="flex min-w-0 flex-1 flex-col items-center gap-0.5 text-xs whitespace-nowrap">
						<span class="opacity-70">{at(hour.time, weather.offset, { hour: 'numeric' })}</span>
						<WeatherIcon sky={kind.sky} day={hour.day !== false} label={kind.text} class="-my-0.5 size-7" />
						<!-- The chance of rain belongs to the picture; its line stays free where another hour has one, so the rest lines up -->
						{#if rainy}<span class="h-4 text-[0.65rem] leading-4 opacity-70">{hour.rain >= 20 ? `${hour.rain} %` : ''}</span>{/if}
						<span>{degrees(hour.temp)}</span>
						{#if shows('wind') && hour.wind !== undefined}{@render blowing(windOf(hour.wind, hour.from))}{/if}
					</li>
				{/each}
			</ul>
		{/if}
		{#if shows('days')}
			<!-- Today is above and in the hours -->
			{@const coming = weather.days.filter((d) => d.time * 1000 > jobs.now)}
			<!-- As wide as the longest temperatures (about 6 px a character) -->
			{@const days = coming.slice(0, columns(Math.max(42, ...coming.map((d) => span(d).length * 6))))}
			{@const rainy = shows('rain') && days.some((d) => d.rain >= 20)}
			<ul class={['flex gap-1', shows('hours') && 'border-base-content/10 border-t pt-3']} aria-label={m.weather.parts.days}>
				{#each days as day (day.time)}
					{@const kind = look(day.code)}
					<li class="flex min-w-0 flex-1 flex-col items-center gap-0.5 text-xs whitespace-nowrap">
						<span class="opacity-70">{at(day.time, weather.offset, { weekday: 'short' })}</span>
						<WeatherIcon sky={kind.sky} label={kind.text} class="-my-0.5 size-7" />
						{#if rainy}<span class="h-4 text-[0.65rem] leading-4 opacity-70">{day.rain >= 20 ? `${day.rain} %` : ''}</span>{/if}
						<span>{span(day)}</span>
						{#if shows('wind') && day.wind !== undefined}{@render blowing(windOf(day.wind, day.from))}{/if}
					</li>
				{/each}
			</ul>
		{/if}
		<a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" class="link link-hover text-xs opacity-70">{m.weather.source}</a>
	</div>
{/if}
