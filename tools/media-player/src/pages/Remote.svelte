<script lang="ts">
	// The remote control (`/media-player/remote?end=…&path=…`, opened from “… plays …” in any tool): steers a player on
	// another device – one of the user's or a guest's of a share. What it shows comes from this device's own copy below
	// `path` (the session's folder here); only where to go travels (`@in-browser/media/remote-link.js`). One column on
	// a phone held upright; from 48 rem (tablet, landscape, desktop) the pictures left and the list right. This page
	// leads the browser's connections, so a phone keeps them while other tabs sleep.
	import { untrack } from 'svelte';
	import { page as route } from '$app/state';
	import { resolve } from '$app/paths';
	import { navigate } from '@in-browser/brand/navigate.js';
	import { watch } from '@in-browser/files/fs.js';
	import type { LiveEnd } from '@in-browser/files/p2p/live-ends.js';
	import { basename, isInside, normalize } from '@in-browser/files/path.js';
	import { MediaControl } from '@in-browser/media/control.svelte.js';
	import { clock, mediaMessages } from '@in-browser/media/i18n/index.svelte.js';
	import { REPEATS, type MediaKind } from '@in-browser/media/protocol.js';
	import { controlEndLink } from '@in-browser/media/remote-link.js';
	import { m } from '#lib/i18n/index.js';
	import RemotePicture from '#lib/remote/RemotePicture.svelte';

	const t = $derived(mediaMessages());
	let control = $state<MediaControl | null>(null);
	let folder = $state('');
	let error = $state<string | null>(null);
	/** Grows with every change below the folder: a picture may have come */
	let version = $state(0);
	/** No answer for a while: say why and what helps */
	let slow = $state(false);
	let listOpen = $state(false);
	let now = $state(performance.now());

	$effect(() => {
		const timer = setTimeout(() => (slow = true), 20_000);
		return () => clearTimeout(timer);
	});

	$effect(() => {
		const params = route.url.searchParams;
		const param = params.get('path');
		const endId = params.get('end');
		if (!param || !endId) return;
		const path = normalize(param);
		let disposed = false;
		let made: MediaControl | null = null;
		let link: ReturnType<typeof controlEndLink> | null = null;
		let stopLooking: (() => void) | null = null;
		let stopWatch: (() => void) | null = null;

		untrack(() => {
			folder = path;
			stopWatch = watch((paths) => {
				if (paths.some((p) => p === path || isInside(p, path))) version++;
			});
		});

		(async () => {
			try {
				const p2p = await import('@in-browser/files/p2p/p2p.svelte.js');
				await p2p.takeLead();
				// The end of the connection the player is on (it may still be coming)
				const end = await new Promise<LiveEnd>((found) => {
					const look = () => p2p.liveEnds().find((e) => e.peer.id === endId);
					const there = look();
					if (there) return found(there);
					const off = p2p.onLiveEnd((e) => {
						if (e.peer.id !== endId) return;
						off();
						found(e);
					});
					stopLooking = off;
				});
				if (disposed) return;
				link = controlEndLink(end);
				made = new MediaControl(link);
				control = made;
			} catch (e) {
				console.error('[media-player] remote', e);
				error = m.remote.failed;
			}
		})();

		return () => {
			disposed = true;
			stopWatch?.();
			stopLooking?.();
			// Gone from this page: the player takes its own keys again at once
			made?.leave();
			made?.destroy();
			link?.close();
			control = null;
		};
	});

	// The time runs on between the player's answers
	$effect(() => {
		if (!control?.player?.playing) return;
		const timer = setInterval(() => (now = performance.now()), 250);
		return () => clearInterval(timer);
	});

	// The screen stays on while the remote control is open
	$effect(() => {
		if (!('wakeLock' in navigator)) return;
		let lock: WakeLockSentinel | null = null;
		let gone = false;
		const take = () => {
			if (document.visibilityState !== 'visible') return;
			navigator.wakeLock.request('screen').then(
				(l) => (gone ? void l.release() : (lock = l)),
				() => {}
			);
		};
		take();
		document.addEventListener('visibilitychange', take);
		return () => {
			gone = true;
			document.removeEventListener('visibilitychange', take);
			void lock?.release().catch(() => {});
		};
	});

	const playerState = $derived(control?.player ?? null);
	const items = $derived(control?.items ?? []);
	const index = $derived(control?.index ?? 0);
	const current = $derived(items[index] ?? null);
	const upNext = $derived(playerState && playerState.next !== null && control?.pending === null ? (items[playerState.next] ?? null) : null);
	const time = $derived(control ? control.timeAt(now) : 0);

	const ICONS: Record<MediaKind, string> = {
		image: 'icon-[material-symbols-light--image-outline]',
		video: 'icon-[material-symbols-light--movie-outline]',
		audio: 'icon-[material-symbols-light--music-note]'
	};

	/** Leaves – the player plays on with its own keys – and goes to the overview */
	function leave() {
		control?.leave();
		// A moment for the message to go out (the player takes its keys back after a few seconds anyway)
		setTimeout(() => void navigate(resolve('/media-player')), 150);
	}

	function nextRepeat() {
		if (!control || !playerState) return;
		control.repeat(REPEATS[(REPEATS.indexOf(playerState.repeat) + 1) % REPEATS.length]);
	}

	const btn = 'btn btn-ghost btn-square btn-lg';
</script>

<svelte:head><title>{m.remote.leave} · {basename(folder) || '/'}</title></svelte:head>

{#snippet piece(item: (typeof items)[number], small: boolean)}
	{#if item.kind === 'image'}
		<RemotePicture {folder} {item} {version} {small} />
	{:else}
		<div class="flex h-full w-full flex-col items-center justify-center gap-1 rounded bg-black p-3 text-center text-white">
			<span class={[ICONS[item.kind], small ? 'size-8' : 'size-16', 'opacity-70']} aria-hidden="true"></span>
			<span class={['max-w-full truncate', small ? 'text-xs' : 'text-base']}>{item.name}</span>
			{#if !small && playerState}<span class="text-sm tabular-nums opacity-70">{clock(time)} / {clock(playerState.duration)}</span>{/if}
		</div>
	{/if}
{/snippet}

{#snippet list(extra: string)}
	<ul class={['flex flex-col gap-0.5 overflow-y-auto p-1', extra]} aria-label={m.remote.list}>
		{#each items as item, i (i)}
			<li>
				<button
					type="button"
					class={['flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm', i === index ? 'bg-selection/20' : 'hover:bg-base-200']}
					aria-current={i === index ? 'true' : undefined}
					onclick={() => control?.go(i)}
				>
					{#if i === index}
						<span class="icon-[material-symbols-light--play-arrow] text-selection size-5 shrink-0" aria-hidden="true"></span>
					{:else}
						<span class={[ICONS[item.kind], 'size-5 shrink-0 opacity-70']} aria-hidden="true"></span>
					{/if}
					<span class="min-w-0 flex-1 truncate">{item.name}</span>
				</button>
			</li>
		{/each}
	</ul>
{/snippet}

{#if control && playerState && !control.gone}
	<div class="bg-base-100 fixed inset-0 z-[60] flex flex-col" data-remote>
		<header class="border-base-300 flex items-center gap-2 border-b px-3 py-2">
			<span class="icon-[material-symbols-light--settings-remote-outline] size-6 shrink-0" aria-hidden="true"></span>
			<div class="min-w-0 flex-1">
				<p class="truncate font-medium">{current?.name ?? ''}</p>
				<p class="text-xs tabular-nums opacity-70">
					{t.counter(index + 1, items.length)}{#if !control.connected} · {m.remote.connecting}{/if}
				</p>
			</div>
			<button class="btn btn-sm" onclick={leave}>{m.remote.leave}</button>
		</header>

		<div class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 md:grid md:grid-cols-[minmax(0,1fr)_20rem] md:overflow-hidden">
			<div class="flex min-h-0 flex-col gap-3">
				<div class="aspect-video w-full md:aspect-auto md:min-h-0 md:flex-1" data-remote-current>
					{#if current}{@render piece(current, false)}{/if}
				</div>
				<div class="flex items-center gap-3">
					<div class="aspect-video w-28 shrink-0 md:w-40" data-remote-next>
						{#if upNext}{@render piece(upNext, true)}{:else}<div class="bg-base-200 h-full w-full rounded"></div>{/if}
					</div>
					<div class="min-w-0 text-sm">
						<p class="opacity-70">{t.upNext}</p>
						<p class="truncate">{upNext?.name ?? '–'}</p>
					</div>
				</div>
			</div>
			<div class="hidden min-h-0 flex-col md:flex">
				<p class="px-2 pb-1 text-sm font-medium">{m.remote.list}</p>
				{@render list('border-base-300 min-h-0 flex-1 rounded border')}
			</div>
			<div class="md:hidden">
				<button class="btn btn-ghost btn-sm w-full justify-start" aria-expanded={listOpen} onclick={() => (listOpen = !listOpen)}>
					<span class={[listOpen ? 'icon-[material-symbols-light--expand-less]' : 'icon-[material-symbols-light--expand-more]', 'size-5']} aria-hidden="true"></span>
					{listOpen ? m.remote.hideList : m.remote.showList}
				</button>
				{#if listOpen}{@render list('')}{/if}
			</div>
		</div>

		<footer class="border-base-300 flex flex-col gap-1 border-t px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
			<div class="flex items-center gap-2">
				<span class="w-12 shrink-0 text-right text-xs tabular-nums opacity-80">{clock(time)}</span>
				<input
					type="range"
					class="range range-sm text-playhead min-w-0 flex-1"
					min="0"
					max={Math.max(playerState.duration, 0.01)}
					step="0.1"
					value={time}
					disabled={!playerState.duration}
					aria-label={t.position}
					onchange={(e) => control?.seek(Number(e.currentTarget.value))}
				/>
				<span class="w-12 shrink-0 text-xs tabular-nums opacity-80">{clock(playerState.duration)}</span>
			</div>
			<div class="flex items-center justify-between gap-1">
				<div class="flex gap-1">
					<button type="button" class={[btn, playerState.shuffle && 'btn-active']} aria-pressed={playerState.shuffle} title={t.shuffle} aria-label={t.shuffle} onclick={() => control?.shuffle(!playerState.shuffle)}>
						<span class="icon-[material-symbols-light--shuffle] size-6" aria-hidden="true"></span>
					</button>
					<button type="button" class={[btn, playerState.repeat !== 'off' && 'btn-active']} aria-pressed={playerState.repeat !== 'off'} title={t.repeat[playerState.repeat]} aria-label={t.repeat[playerState.repeat]} onclick={nextRepeat}>
						{#if playerState.repeat === 'one'}
							<span class="icon-[material-symbols-light--repeat-one] size-6" aria-hidden="true"></span>
						{:else}
							<span class="icon-[material-symbols-light--repeat] size-6" aria-hidden="true"></span>
						{/if}
					</button>
				</div>
				<div class="flex items-center gap-2">
					<button type="button" class={btn} title={t.previous} aria-label={t.previous} onclick={() => control?.previous()}>
						<span class="icon-[material-symbols-light--skip-previous] size-9" aria-hidden="true"></span>
					</button>
					<button type="button" class="btn btn-primary btn-circle btn-lg" title={playerState.playing ? t.pause : t.play} aria-label={playerState.playing ? t.pause : t.play} onclick={() => control?.play(!playerState.playing)}>
						{#if playerState.playing}
							<span class="icon-[material-symbols-light--pause] size-9" aria-hidden="true"></span>
						{:else}
							<span class="icon-[material-symbols-light--play-arrow] size-9" aria-hidden="true"></span>
						{/if}
					</button>
					<button type="button" class={btn} title={t.next} aria-label={t.next} onclick={() => control?.next()}>
						<span class="icon-[material-symbols-light--skip-next] size-9" aria-hidden="true"></span>
					</button>
				</div>
				<button
					type="button"
					class={[btn, (playerState.fullscreen || playerState.askedFullscreen) && 'btn-active']}
					aria-pressed={playerState.fullscreen}
					title={playerState.fullscreen ? t.exitFullscreen : t.fullscreen}
					aria-label={playerState.fullscreen ? t.exitFullscreen : t.fullscreen}
					onclick={() => control?.fullscreen(!playerState.fullscreen)}
				>
					<span class={[playerState.fullscreen ? 'icon-[material-symbols-light--fullscreen-exit]' : 'icon-[material-symbols-light--fullscreen]', 'size-6']} aria-hidden="true"></span>
				</button>
			</div>
		</footer>
	</div>
{:else}
	<div class="bg-base-200 fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 p-6 text-center">
		{#if error}
			<p role="alert">{error}</p>
		{:else if control?.gone}
			<p>{m.remote.gone}</p>
			<a class="btn btn-sm" href={resolve('/media-player')}>{m.player.back}</a>
		{:else}
			<p class="flex max-w-md items-center gap-2"><span class="loading loading-spinner shrink-0" aria-hidden="true"></span>{slow ? m.remote.unreachable : m.remote.connecting}</p>
		{/if}
	</div>
{/if}
