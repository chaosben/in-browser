<script lang="ts">
	// A picture as the remote control shows it: from this device's own copy below the session's folder, only when it is
	// the same file the player shows (its size as the player told it – dates differ per device: each sets its own when
	// it writes) – otherwise “Not on this device yet”, and
	// after 15 s what helps. The picture before stays until the next one is loaded. Never anything over the connection.
	import { stat } from '@in-browser/files/fs.js';
	import { mediaUrl, type MediaUrl } from '@in-browser/files/media-url.js';
	import { join } from '@in-browser/files/path.js';
	import type { RemoteItem } from '@in-browser/media/protocol.js';
	import { m } from '#lib/i18n/index.js';

	interface Props {
		/** The session's folder on this device */
		folder: string;
		item: RemoteItem;
		/** Grows with every change of files below the folder (a copy may have come) */
		version: number;
		/** Small (the next piece): no hint, smaller text */
		small?: boolean;
	}

	let { folder, item, version, small = false }: Props = $props();

	let shown = $state<{ url: string; key: string } | null>(null);
	let missing = $state(false);
	let slow = $state(false);
	const key = $derived(`${item.path}\x1f${item.size}`);

	$effect(() => {
		void version;
		const want = key;
		const path = item.path;
		let gone = false;
		let url: MediaUrl | null = null;
		missing = false;
		if (!path) return;
		(async () => {
			const at = join(folder, path);
			const entry = await stat(at).catch(() => null);
			if (gone) return;
			if (!entry || entry.kind !== 'file' || (item.size !== null && entry.size !== item.size)) {
				missing = true;
				return;
			}
			url = await mediaUrl(at).catch(() => null);
			if (gone) return url?.release();
			if (!url) missing = true;
			else if (shown?.key !== want || shown.url !== url.url) shown = { url: url.url, key: want };
		})();
		return () => {
			gone = true;
			const old = url;
			// The picture stays until the next one is there
			if (old) setTimeout(() => old.release(), 2000);
		};
	});

	// The hint comes after a while of missing
	$effect(() => {
		slow = false;
		if (!missing || small) return;
		const timer = setTimeout(() => (slow = true), 15_000);
		return () => clearTimeout(timer);
	});
</script>

<div class="relative flex h-full w-full items-center justify-center overflow-hidden rounded bg-black text-white">
	{#if !item.path}
		<p class={['p-3 text-center opacity-80', small ? 'text-xs' : 'text-sm']}>{item.name}{#if !small}<br /><span class="opacity-70">{m.remote.onlyThere}</span>{/if}</p>
	{:else if missing || !shown || shown.key !== key}
		{#if shown && !missing}
			<img src={shown.url} alt="" class="absolute inset-0 h-full w-full object-contain opacity-60" draggable="false" />
		{/if}
		{#if missing}
			<div class={['flex max-w-sm flex-col items-center gap-1 p-3 text-center', small ? 'text-xs' : 'text-sm']}>
				<span class="font-medium break-all">{item.name}</span>
				<span class="opacity-80">{m.remote.notHere}</span>
				{#if slow}<span class="opacity-70">{m.remote.notHereHint}</span>{/if}
			</div>
		{/if}
	{:else}
		<img src={shown.url} alt={item.name} class="absolute inset-0 h-full w-full object-contain" draggable="false" />
	{/if}
</div>
