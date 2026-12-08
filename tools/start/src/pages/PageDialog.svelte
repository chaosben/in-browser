<script lang="ts">
	// The name of a page: Enter or “Done” keeps it, Esc and “Cancel” keep the old one
	import Modal from '@in-browser/brand/Modal.svelte';
	import { PAGE_NAME_MAX } from '#lib/model/types.js';
	import { m } from '#lib/i18n/index.js';
	import { untrack } from 'svelte';

	let { name: initial, onkeep, onclose }: { name: string; onkeep: (name: string) => void; onclose: () => void } = $props();

	let name = $state(untrack(() => initial));
	const focus = (input: HTMLInputElement) => {
		input.focus();
		input.select();
	};
</script>

<Modal {onclose} labelledby="start-page-dialog">
	<form
		class="modal-box flex max-w-sm flex-col gap-4"
		onsubmit={(e) => {
			e.preventDefault();
			onkeep(name.trim());
			onclose();
		}}
	>
		<h2 id="start-page-dialog" class="text-lg font-semibold">{m.pages.rename}</h2>
		<label class="flex flex-col gap-1 text-sm">
			{m.pages.name}
			<input class="input w-full" maxlength={PAGE_NAME_MAX} bind:value={name} {@attach focus} />
		</label>
		<div class="modal-action mt-0">
			<button type="button" class="btn" onclick={onclose}>{m.common.cancel}</button>
			<button type="submit" class="btn btn-primary">{m.common.done}</button>
		</div>
	</form>
</Modal>
