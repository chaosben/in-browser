<script lang="ts">
	// Naming a hub as where the devices meet: its address, checked first – one of the devices already, a new hub
	// that shows a setup key (it joins and becomes the meeting point), or somebody else's with an access key
	import Modal from '@in-browser/brand/Modal.svelte';
	import { toast } from '@in-browser/brand/ui/toast.svelte.js';
	import { parseInviteCode } from '@in-browser/files/p2p/auth.js';
	import { adoptHub, p2pStatus, setMeetingPlace } from '@in-browser/files/p2p/p2p.svelte.js';
	import { ACCESS_KEY_LENGTH, askHub, parseHost } from '@in-browser/files/p2p/place.js';
	import { m } from '#lib/i18n/index.js';

	let { onclose }: { onclose: () => void } = $props();

	type Found =
		| { kind: 'own'; name: string }
		| { kind: 'setup'; code: string }
		| { kind: 'friend'; key: string }
		| { kind: 'none' | 'taken' | 'needKey' | 'wrongKey' };

	let address = $state(p2pStatus.view.place?.host ?? '');
	let key = $state('');
	let phase = $state<'form' | 'checking' | 'moving'>('form');
	let found = $state<Found | null>(null);
	let error = $state<string | null>(null);

	const host = $derived(parseHost(address));
	const plainKey = $derived(key.replace(/[\s-]/g, '').toUpperCase());
	const usable = $derived(found?.kind === 'own' || found?.kind === 'setup' || found?.kind === 'friend');
	const busy = $derived(phase !== 'form');

	const message = $derived.by(() => {
		if (!found) return '';
		if (found.kind === 'own') return m.place.own(found.name);
		return m.place[found.kind];
	});

	async function check() {
		if (!host) return;
		phase = 'checking';
		found = null;
		error = null;
		try {
			const access = plainKey.length === ACCESS_KEY_LENGTH ? plainKey : undefined;
			const info = await askHub(host, access);
			const mine = info?.device ? p2pStatus.view.devices.find((d) => d.id === info.device && !d.self) : undefined;
			const setupKey = plainKey.length === 20 ? parseInviteCode(plainKey) : null;
			if (!info) found = { kind: 'none' };
			else if (mine) found = { kind: 'own', name: mine.name };
			else if (access) found = info.friend ? { kind: 'friend', key: access } : { kind: 'wrongKey' };
			else if (setupKey) found = info.device ? { kind: 'taken' } : { kind: 'setup', code: setupKey };
			else found = { kind: plainKey ? 'wrongKey' : 'needKey' };
		} finally {
			phase = 'form';
		}
	}

	async function use() {
		if (!host || !found || !usable) return;
		phase = 'moving';
		error = null;
		try {
			if (found.kind === 'setup') await adoptHub(host, found.code);
			else await setMeetingPlace(host, found.kind === 'friend' ? found.key : undefined);
			toast(m.place.moved(host), 'success', 6000);
			onclose();
		} catch (e) {
			const text = e instanceof Error ? e.message : String(e);
			error = text === 'timeout' ? m.place.timeout : m.devices.failed(text);
			phase = 'form';
		}
	}
</script>

<Modal {onclose} {busy}>
	<form
		class="modal-box flex max-w-md flex-col gap-3"
		onsubmit={(e) => {
			e.preventDefault();
			void (usable ? use() : check());
		}}
	>
		<h3 class="text-lg font-bold">{m.place.dialogTitle}</h3>
		<p class="text-sm">{m.place.dialogIntro}</p>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">{m.place.address}</span>
			<input
				class={['input w-full font-mono', address && !host && 'input-error']}
				bind:value={address}
				oninput={() => (found = null)}
				placeholder={m.place.addressPlaceholder}
				autocomplete="off"
				autocapitalize="none"
				spellcheck="false"
				disabled={busy}
			/>
			{#if address && !host}<span class="text-error text-xs">{m.place.invalidAddress}</span>{/if}
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">{m.place.key}</span>
			<input class="input w-full font-mono tracking-wider" bind:value={key} oninput={() => (found = null)} autocomplete="off" autocapitalize="characters" spellcheck="false" disabled={busy} />
			<span class="text-xs opacity-70">{m.place.keyHint}</span>
		</label>
		<p class={['min-h-10 text-sm', error && 'text-error']} role={error || (found && !usable) ? 'alert' : 'status'} data-testid="place-result">
			{#if phase === 'checking'}<span class="loading loading-spinner loading-xs mr-1"></span>{m.place.checking}
			{:else if phase === 'moving'}<span class="loading loading-spinner loading-xs mr-1"></span>{m.place.using}
			{:else if error}{error}
			{:else}{message}{/if}
		</p>
		<div class="modal-action mt-0 flex-wrap">
			<button type="button" class="btn" onclick={onclose} disabled={busy}>{m.place.cancel}</button>
			<button type="button" class="btn" onclick={check} disabled={!host || busy}>{m.place.check}</button>
			<button type="button" class="btn btn-primary" onclick={use} disabled={!usable || busy}>{m.place.use}</button>
		</div>
	</form>
</Modal>
