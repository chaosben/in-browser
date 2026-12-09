<script lang="ts">
	// A color in a form or dialog: a small button with its swatch (and its value with `showValue`) that opens the
	// suite's `ColorField` in a popover below it, inside the window. In the ribbon the same field sits in a
	// `RibbonPopover`.
	import ColorField from './ColorField.svelte';
	import { parseColor } from './color.js';
	import { graphicsMessages } from './i18n/index.svelte.js';

	interface Props {
		/** CSS color (`#rrggbb[aa]`) or `null` for "None" */
		value: string | null;
		/** Accessible name and tooltip */
		label: string;
		allowNone?: boolean;
		opaque?: boolean;
		projectColors?: string[];
		/** The value next to the swatch (a wide button); without it a square button */
		showValue?: boolean;
		onchange: (value: string | null, final: boolean) => void;
	}

	let { value, label, allowNone = false, opaque = false, projectColors = [], showValue = false, onchange }: Props = $props();

	const id = $props.id();
	let button = $state<HTMLButtonElement>();

	function place(e: ToggleEvent) {
		const popover = e.currentTarget as HTMLElement;
		if (e.newState !== 'open' || !button) return;
		const rect = button.getBoundingClientRect();
		popover.style.top = `${Math.max(4, Math.min(rect.bottom + 4, innerHeight - popover.offsetHeight - 4))}px`;
		popover.style.left = `${Math.max(4, Math.min(rect.left, innerWidth - popover.offsetWidth - 4))}px`;
	}
</script>

<button
	bind:this={button}
	type="button"
	class={showValue ? 'btn btn-sm justify-start font-normal' : 'btn btn-ghost btn-sm btn-square'}
	popovertarget={id}
	title={showValue ? undefined : label}
	aria-label={label}
>
	<!-- "None" as an empty, struck-through swatch -->
	<span
		class={[
			'border-base-content/30 rounded-sm border',
			showValue ? 'size-4' : 'size-5',
			value === null && 'bg-[linear-gradient(to_top_right,transparent_45%,currentColor_45%,currentColor_55%,transparent_55%)]'
		]}
		style:background-color={value}
		aria-hidden="true"
	></span>
	{#if showValue}{value === null ? graphicsMessages().color.none : parseColor(value).hex}{/if}
</button>
<div {id} popover class="bg-base-100 text-base-content border-base-300 rounded-box m-0 w-72 border p-3 shadow" ontoggle={place}>
	<ColorField {value} {allowNone} {opaque} {projectColors} {onchange} />
</div>
