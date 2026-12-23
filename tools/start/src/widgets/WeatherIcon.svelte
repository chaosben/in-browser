<script lang="ts" module>
	export type Sky = 'clear' | 'partly' | 'overcast' | 'cloud' | 'fog' | 'drizzle' | 'rain' | 'heavyRain' | 'freezing' | 'snow' | 'showers' | 'thunder' | 'hail';
</script>

<script lang="ts">
	// The weather as a small picture in several colors, our own drawing (decided by the user): filled shapes from a few
	// common parts, large enough to tell apart in 24 px. Its colors are the roles `weather-*`, a tone per theme.
	import type { ClassValue } from 'svelte/elements';

	interface Props {
		sky: Sky;
		/** By night the moon stands where the sun would */
		day?: boolean;
		label: string;
		class?: ClassValue;
	}

	let { sky, day = true, label, class: size }: Props = $props();

	const CLOUD = 'M6.5 18a4.5 4.5 0 0 1-.4-8.98A6 6 0 0 1 17.6 10.1 4 4 0 0 1 18 18Z';
	const DROP = 'M0 0c1.2 1.6 1.7 2.5 1.7 3.4a1.7 1.7 0 0 1-3.4 0C-1.7 2.5-1.2 1.6 0 0Z';
	const dark = $derived(sky === 'heavyRain' || sky === 'thunder' || sky === 'hail');
</script>

{#snippet light(x: number, y: number, scale: number)}
	<g transform="translate({x} {y}) scale({scale})">
		{#if day}
			<circle r="5" class="fill-weather-sun" />
			<path d="M0-8v-2.5M0 8v2.5M-8 0h-2.5M8 0h2.5M-5.7-5.7l-1.7-1.7M5.7 5.7l1.7 1.7M-5.7 5.7l-1.7 1.7M5.7-5.7l1.7-1.7" class="stroke-weather-sun" stroke-width="2" stroke-linecap="round" />
		{:else}
			<path d="M0-9a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z" class="fill-weather-moon" />
		{/if}
	</g>
{/snippet}

{#snippet drop(x: number, y: number, scale = 1)}
	<path d={DROP} transform="translate({x} {y}) scale({scale})" class="fill-weather-rain" />
{/snippet}

{#snippet flake(x: number, y: number)}
	<path d="M0-2.3v4.6M-2-1.15l4 2.3M-2 1.15l4-2.3" transform="translate({x} {y})" class="stroke-weather-snow" stroke-width="1.2" stroke-linecap="round" />
{/snippet}

<svg viewBox="0 0 24 24" fill="none" role="img" aria-label={label} class={size}>
	{#if sky === 'clear'}
		{@render light(12, 12, 1)}
	{:else if sky === 'partly'}
		{@render light(8.5, 8.5, 0.75)}
		<path d={CLOUD} transform="translate(4.6 5.6) scale(0.86)" class="fill-weather-cloud" />
	{:else if sky === 'showers'}
		{@render light(8, 7, 0.62)}
		<path d={CLOUD} transform="translate(4.6 1.4) scale(0.8)" class="fill-weather-cloud" />
		{@render drop(9.5, 17)}
		{@render drop(16.5, 17)}
	{:else if sky === 'overcast'}
		<path d={CLOUD} transform="translate(7 0) scale(0.75)" class="fill-weather-cloud-dark" />
		<path d={CLOUD} transform="translate(-0.8 4) scale(0.92)" class="fill-weather-cloud" />
	{:else if sky === 'cloud'}
		<path d={CLOUD} class="fill-weather-cloud" />
	{:else}
		<path d={CLOUD} transform="translate(0 -3.4)" class={dark ? 'fill-weather-cloud-dark' : 'fill-weather-cloud'} />
		{#if sky === 'fog'}
			<path d="M4 17.5h16M7 21.5h12" class="stroke-weather-cloud-dark" stroke-width="2" stroke-linecap="round" />
		{:else if sky === 'drizzle'}
			{@render drop(8.5, 16.5, 0.8)}
			{@render drop(15.5, 16.5, 0.8)}
		{:else if sky === 'rain'}
			{@render drop(6.5, 16)}
			{@render drop(12, 18)}
			{@render drop(17.5, 16)}
		{:else if sky === 'heavyRain'}
			{@render drop(4.5, 16)}
			{@render drop(9.5, 17.8, 1.15)}
			{@render drop(14.5, 16)}
			{@render drop(19.5, 17.8, 1.15)}
		{:else if sky === 'freezing'}
			{@render drop(7.5, 16.2, 1.1)}
			{@render flake(16, 19.2)}
		{:else if sky === 'snow'}
			{@render flake(6, 18)}
			{@render flake(12, 21)}
			{@render flake(18, 18)}
		{:else}
			<path d="M12.8 10.5 7.8 17.4h3.4L9.9 23.4l6.3-8.1h-3.5l1.9-4.8Z" class="fill-weather-bolt" />
			{#if sky === 'hail'}
				<circle cx="5" cy="18.5" r="1.6" class="fill-weather-snow" />
				<circle cx="18.6" cy="18" r="1.6" class="fill-weather-snow" />
				<circle cx="16" cy="21.8" r="1.6" class="fill-weather-snow" />
			{/if}
		{/if}
	{/if}
</svg>
