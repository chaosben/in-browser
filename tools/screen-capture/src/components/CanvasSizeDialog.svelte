<script lang="ts">
	// “Canvas size …”: one list of every way to size the canvas – from the clips (all 1:1, the largest clip, a clip's
	// original size) or a size (presets, custom) – and “Apply”. One undo step.
	import Modal from '@in-browser/brand/Modal.svelte';
	import { m } from '#lib/i18n/index.js';
	import { CANVAS_PRESETS, clampCanvasSize, MAX_CANVAS, MIN_CANVAS, type Size } from '#lib/project/canvas.js';
	import type { Editor } from '#lib/project/editor.svelte.js';

	interface Props {
		editor: Editor;
		onclose: () => void;
	}

	let { editor, onclose }: Props = $props();

	type Choice =
		| { id: string; kind: 'grow'; size: Size }
		| { id: string; kind: 'largest'; size: Size }
		| { id: string; kind: 'clip'; size: Size; clipId: string; name: string }
		| { id: string; kind: 'preset'; size: Size; name: (typeof CANVAS_PRESETS)[number]['name'] };

	// The dialog is modal: the project doesn't change while it is open
	// svelte-ignore state_referenced_locally
	const current: Size = { width: editor.project.width, height: editor.project.height };
	// svelte-ignore state_referenced_locally
	const grow = editor.largerCanvas();
	// svelte-ignore state_referenced_locally
	const largest = editor.clipCanvas();

	/** Clips with a picture whose original size would change the canvas – the selected one first, one per source and size */
	function clipChoices(): Choice[] {
		const selected = editor.selectedClip?.id;
		const clips = editor.project.timeline.items.filter((i) => i.type !== 'annotation');
		clips.sort((a, b) => Number(b.id === selected) - Number(a.id === selected) || a.start - b.start);
		const seen = new Set<string>();
		const out: Choice[] = [];
		for (const clip of clips) {
			const area = editor.clipCanvasOf(clip.id);
			const source = editor.source(clip.sourceId);
			if (!area || !source) continue;
			const key = `${source.id}:${area.size.width}x${area.size.height}`;
			if (seen.has(key)) continue;
			seen.add(key);
			out.push({ id: `clip:${clip.id}`, kind: 'clip', size: area.size, clipId: clip.id, name: source.name });
		}
		return out;
	}

	const clips = clipChoices();
	const presets: Choice[] = CANVAS_PRESETS.map((p) => ({ id: p.name, kind: 'preset', name: p.name, size: { width: p.width, height: p.height } }));
	const growChoice: Choice | null = grow && { id: 'grow', kind: 'grow', size: grow };
	const largestChoice: Choice | null = largest && { id: 'largest', kind: 'largest', size: largest.size };
	const choices = [growChoice, largestChoice, ...clips, ...presets].filter((c) => !!c);

	const same = (a: Size, b: Size) => a.width === b.width && a.height === b.height;
	const format = (s: Size) => `${s.width} × ${s.height}`;

	/** Chosen first: the selected clip (when its size differs), else the preset of the current size, else custom */
	const selectedClip = clips.find((c) => c.kind === 'clip' && c.clipId === editor.selectedClip?.id);
	let chosen = $state<string>(selectedClip?.id ?? presets.find((p) => same(p.size, current))?.id ?? 'custom');
	let custom = $state<Size>({ ...current });

	const choice = $derived(choices.find((c) => c.id === chosen));
	const target = $derived(choice ? choice.size : custom);
	/** Content moves (largest clip, a clip's size) or the size changes */
	const changes = $derived(choice?.kind === 'largest' || choice?.kind === 'clip' || !same(target, current));
	const hint = $derived(
		choice?.kind === 'grow'
			? m.canvasSizeDialog.growHint
			: choice?.kind === 'largest'
				? m.canvasSizeDialog.largestHint
				: choice?.kind === 'clip'
					? m.canvasSizeDialog.clipHint
					: m.canvasSizeDialog.sizeHint
	);

	function setDimension(key: keyof Size, input: HTMLInputElement) {
		custom = clampCanvasSize({ ...custom, [key]: Number(input.value) });
		// Shows the clamped value even if the size didn't change
		input.value = String(custom[key]);
	}

	function apply() {
		if (!changes) return;
		const c = choice;
		if (c?.kind === 'largest' && largest) editor.resizeCanvas(largest.size, largest.offset);
		else if (c?.kind === 'clip') editor.fitCanvasToClip(c.clipId);
		else editor.resizeCanvas(target);
		onclose();
	}
</script>

{#snippet option(id: string, label: string, size: Size | null, note?: string)}
	<label class={['flex items-center gap-3 rounded px-2 py-1.5', size ? 'cursor-pointer hover:bg-base-200' : 'opacity-50']}>
		<input type="radio" class="radio radio-sm" name="canvas-size" value={id} bind:group={chosen} disabled={!size} />
		<span class="min-w-0 flex-1 truncate" title={label}>{label}</span>
		<span class="text-sm tabular-nums opacity-70">{size ? format(size) : note}</span>
	</label>
{/snippet}

<Modal {onclose} labelledby="canvas-size-title">
	<form
		class="modal-box flex max-w-md flex-col gap-3"
		onsubmit={(e) => {
			e.preventDefault();
			apply();
		}}
	>
		<h3 id="canvas-size-title" class="flex items-center gap-2 text-lg font-bold">
			<span class="icon-[material-symbols-light--aspect-ratio-outline] size-6" aria-hidden="true"></span>
			{m.canvasSizeDialog.title}
			<span class="ml-auto text-sm font-normal tabular-nums opacity-70">{m.canvasSizeDialog.current(format(current))}</span>
		</h3>

		<div class="flex max-h-[60vh] flex-col gap-3 overflow-y-auto">
			<fieldset class="flex flex-col">
				<legend class="mb-1 text-sm font-semibold">{m.canvasSizeDialog.fromClips}</legend>
				{@render option('grow', m.canvasSizeDialog.grow, grow, m.canvasSizeDialog.growNone)}
				{@render option('largest', m.canvasSize.largestClip, largest?.size ?? null, m.canvasSizeDialog.largestNone)}
				{#each clips as c (c.id)}
					{#if c.kind === 'clip'}{@render option(c.id, m.canvasSizeDialog.clip(c.name), c.size)}{/if}
				{:else}
					{@render option('clip', m.canvasSizeDialog.clipAny, null, m.canvasSizeDialog.clipNone)}
				{/each}
			</fieldset>

			<fieldset class="flex flex-col">
				<legend class="mb-1 text-sm font-semibold">{m.canvasSizeDialog.sizes}</legend>
				{#each presets as p (p.id)}
					{#if p.kind === 'preset'}{@render option(p.id, m.canvasSize[p.name], p.size)}{/if}
				{/each}
				<label class="flex cursor-pointer items-center gap-3 rounded px-2 py-1.5 hover:bg-base-200">
					<input type="radio" class="radio radio-sm" name="canvas-size" value="custom" bind:group={chosen} />
					<span class="flex-1">{m.canvasSize.custom}</span>
				</label>
				{#if chosen === 'custom'}
					<div class="flex items-center gap-2 pl-9">
						<input
							type="number"
							class="input input-sm w-24"
							min={MIN_CANVAS}
							max={MAX_CANVAS}
							step="2"
							value={custom.width}
							onchange={(e) => setDimension('width', e.currentTarget)}
							aria-label={m.canvasSize.width}
							title={m.canvasSize.width}
						/>
						<span class="opacity-60">×</span>
						<input
							type="number"
							class="input input-sm w-24"
							min={MIN_CANVAS}
							max={MAX_CANVAS}
							step="2"
							value={custom.height}
							onchange={(e) => setDimension('height', e.currentTarget)}
							aria-label={m.canvasSize.height}
							title={m.canvasSize.height}
						/>
					</div>
				{/if}
			</fieldset>
		</div>

		<p class="min-h-10 text-xs opacity-70">{hint}</p>

		<div class="modal-action mt-0">
			<button type="button" class="btn btn-ghost" onclick={onclose}>{m.common.cancel}</button>
			<button type="submit" class="btn btn-primary" disabled={!changes}>{m.canvasSizeDialog.apply}</button>
		</div>
	</form>
</Modal>
