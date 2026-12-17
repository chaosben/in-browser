<script lang="ts">
	// Where this device's devices meet (panel “Sync”): in-browser's meeting point, or a hub named by its host
	import { resolve } from '$app/paths';
	import { ask } from '@in-browser/brand/ui/confirm.svelte.js';
	import { toast } from '@in-browser/brand/ui/toast.svelte.js';
	import { p2pStatus, setMeetingPlace } from '@in-browser/files/p2p/p2p.svelte.js';
	import { openDevicesDialog } from '#lib/devices.svelte.js';
	import { m } from '#lib/i18n/index.js';

	const place = $derived(p2pStatus.view.place ?? null);

	async function back() {
		if (!(await ask({ title: m.place.backTitle, message: m.place.backMessage, confirm: m.place.back }))) return;
		try {
			await setMeetingPlace(null);
		} catch (e) {
			console.error('[P2P] meeting point', e);
			toast(m.devices.failed(e instanceof Error ? e.message : String(e)), 'error', 8000);
		}
	}
</script>

{#if p2pStatus.view.state === 'online'}
	<section class="flex flex-col gap-2 text-sm">
		<h2 class="flex items-center gap-1.5 font-semibold">
			<span class="icon-[material-symbols-light--hub-outline] size-5" aria-hidden="true"></span>
			{m.place.title}
		</h2>
		<p class="text-xs opacity-70" data-testid="meeting-place">
			{#if !place}{m.place.standard}{:else if place.friend}{m.place.atFriend(place.host)}{:else}{m.place.atHub(place.host)}{/if}
		</p>
		<div class="flex flex-wrap gap-1">
			<button class="btn btn-xs" onclick={() => openDevicesDialog('place')}>
				<span class="icon-[material-symbols-light--dns-outline] size-4" aria-hidden="true"></span>
				{m.place.change}
			</button>
			{#if place}<button class="btn btn-xs" onclick={back}>{m.place.back}</button>{/if}
		</div>
		<a class="link text-xs" href={resolve('/help/hub') + '#meeting'} target="_blank" rel="noopener">{m.place.help}</a>
	</section>
{/if}
