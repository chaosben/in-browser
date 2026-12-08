<script lang="ts">
	// A note: plain text in the widget's file – shown at once, written a moment after typing stops (and when the
	// field is left)
	import { untrack } from 'svelte';
	import { board } from '#lib/model/board.svelte.js';
	import { m } from '#lib/i18n/index.js';
	import type { WidgetProps } from './index.js';

	let { id, widget }: WidgetProps = $props();

	const stored = $derived(typeof widget.config.text === 'string' ? widget.config.text : '');
	let text = $state(untrack(() => stored));
	let editing = false;
	let timer: ReturnType<typeof setTimeout> | undefined;

	// A change from another device shows while this field isn't being typed in
	$effect(() => {
		const next = stored;
		if (!editing) text = next;
	});

	function save() {
		clearTimeout(timer);
		timer = undefined;
		void board.flush(id).catch((e: unknown) => console.error('[start] note', e));
	}

	$effect(() => () => {
		if (timer) save();
	});
</script>

<textarea
	class="textarea min-h-24 w-full flex-1 resize-none"
	bind:value={text}
	placeholder={m.note.placeholder}
	aria-label={widget.title || m.types.note}
	onfocus={() => (editing = true)}
	oninput={(e) => {
		// From the field: `bind:value` may update `text` only after this handler
		board.draft(id, { config: { text: e.currentTarget.value } });
		clearTimeout(timer);
		timer = setTimeout(save, 800);
	}}
	onblur={() => {
		editing = false;
		save();
	}}
></textarea>
