<script lang="ts">
	// The current piece of a player: a picture (the one before stays until the next is loaded, then they blend into
	// each other – not with reduced motion), a video, or music (its symbol and name). Every piece is read through
	// `mediaUrl` (in pieces, from wherever it lies; released when it goes). It reports time and end to the player and
	// follows its playing, volume and place. A piece this browser can't play says so, and after 3 s the next one comes.
	import { untrack } from 'svelte';
	import { mediaUrl, type MediaUrl } from '@in-browser/files/media-url.js';
	import type { Player } from './player.svelte.js';
	import { mediaMessages } from './i18n/index.svelte.js';

	interface Props {
		player: Player;
		/** Black, edge to edge (full screen, the player's page) instead of the page's colors */
		dark?: boolean;
		/** Without sound (a slideshow starting by itself in a widget) */
		muted?: boolean;
		/** A click on the picture (full screen: show the controls) */
		onclick?: (e: MouseEvent) => void;
		ondblclick?: (e: MouseEvent) => void;
		/** Music without its symbol and name (the page shows them itself) */
		bare?: boolean;
	}

	let { player, dark = false, muted = false, onclick, ondblclick, bare = false }: Props = $props();
	const t = $derived(mediaMessages());

	/** The pictures shown: the one coming (loading, then on top) and the one before it under it */
	let pictures = $state<{ key: number; url: string; name: string; shown: boolean }[]>([]);
	let media = $state<{ url: string; kind: 'video' | 'audio' } | null>(null);
	let element = $state<HTMLMediaElement | null>(null);
	let counter = 0;
	const held: MediaUrl[] = [];
	const fade = typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches;

	// A new piece: its address, the old one released once it isn't shown any more
	$effect(() => {
		const item = player.current;
		if (!item) return;
		let gone = false;
		let url: MediaUrl | null = null;
		(async () => {
			try {
				url = await mediaUrl(item.path);
			} catch (e) {
				console.warn('[media] open', item.path, e);
				if (!gone) untrack(() => player.unplayable());
				return;
			}
			if (gone) return url.release();
			held.push(url);
			untrack(() => {
				if (item.kind === 'image') {
					media = null;
					pictures = [...pictures.slice(-1), { key: ++counter, url: url!.url, name: item.name, shown: false }];
				} else {
					pictures = [];
					media = { url: url!.url, kind: item.kind };
				}
			});
		})();
		return () => {
			gone = true;
			// Released a moment later: the picture before stays visible until the next one is there
			const old = url;
			if (old) setTimeout(() => (old.release(), held.splice(held.indexOf(old), 1)), 2000);
		};
	});

	$effect(() => () => held.splice(0).forEach((u) => u.release()));

	function shownPicture(key: number) {
		pictures = pictures.map((p) => (p.key === key ? { ...p, shown: true } : p));
		setTimeout(() => (pictures = pictures.filter((p) => p.key >= key)), fade ? 600 : 0);
	}

	// The element of a video or music belongs to the player while it is there
	$effect(() => {
		const el = element;
		player.media = el;
		return () => {
			if (player.media === el) player.media = null;
		};
	});

	// Playing, volume and muting follow the player
	$effect(() => {
		const el = element;
		if (!el) return;
		el.volume = player.volume;
		el.muted = muted || player.muted;
	});
	const start = (el: HTMLMediaElement) => void el.play().catch((e: unknown) => (e instanceof DOMException && e.name === 'NotAllowedError' ? player.refused() : undefined));
	$effect(() => {
		const el = element;
		const playing = player.playing;
		if (!el) return;
		if (playing && el.paused) start(el);
		else if (!playing && !el.paused) el.pause();
	});

	/** A new video or music is ready: it starts where the player stands, playing if it plays */
	function ready(el: HTMLMediaElement) {
		player.timed(el.currentTime, el.duration);
		if (player.playing) start(el);
	}

	// Can't be played: the next one comes after a moment
	$effect(() => {
		if (!player.failed) return;
		const timer = setTimeout(() => untrack(() => (player.nextIndex() !== null ? player.next() : player.pause())), 3000);
		return () => clearTimeout(timer);
	});

	const current = $derived(player.current);
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class={['relative flex h-full w-full items-center justify-center overflow-hidden', dark ? 'bg-black text-white' : 'bg-base-200']} {onclick} {ondblclick}>
	{#each pictures as picture (picture.key)}
		<img
			src={picture.url}
			alt={picture.name}
			class={['absolute inset-0 h-full w-full object-contain', fade && 'transition-opacity duration-500', picture.shown ? 'opacity-100' : 'opacity-0']}
			onload={() => shownPicture(picture.key)}
			onerror={() => current?.name === picture.name && player.unplayable()}
			draggable="false"
		/>
	{/each}
	{#if media?.kind === 'video'}
		<!-- svelte-ignore a11y_media_has_caption -->
		<video
			bind:this={element}
			src={media.url}
			class="absolute inset-0 h-full w-full object-contain"
			playsinline
			ontimeupdate={(e) => player.timed(e.currentTarget.currentTime, e.currentTarget.duration)}
			onloadedmetadata={(e) => ready(e.currentTarget)}
			onended={() => player.ended()}
			onerror={() => player.unplayable()}
		></video>
	{:else if media?.kind === 'audio'}
		<audio
			bind:this={element}
			src={media.url}
			ontimeupdate={(e) => player.timed(e.currentTarget.currentTime, e.currentTarget.duration)}
			onloadedmetadata={(e) => ready(e.currentTarget)}
			onended={() => player.ended()}
			onerror={() => player.unplayable()}
		></audio>
		{#if !bare}
			<div class="flex max-w-full flex-col items-center gap-2 p-4 text-center">
				<span class="icon-[material-symbols-light--music-note] size-20 opacity-60" aria-hidden="true"></span>
				<span class="max-w-full truncate text-lg">{current?.name}</span>
			</div>
		{/if}
	{/if}
	{#if player.failed && current}
		<!-- At the top: controls may lie over the lower edge -->
		<div class="absolute inset-x-0 top-4 flex justify-center px-4">
			<p role="status" class="rounded bg-black/70 px-3 py-1 text-sm text-white">{t.cannotPlay(current.name)}</p>
		</div>
	{/if}
</div>
