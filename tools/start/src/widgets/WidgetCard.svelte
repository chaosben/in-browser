<script lang="ts">
	// One widget in the grid, in its cells: its head (symbol, title, ⋯) picks it and – with a mouse – moves it, the
	// corner – with a mouse – sizes it (both followed by the page, `Home.svelte`); the body is the kind's component,
	// scrolling when it doesn't fit, or a line when this version can't show it.
	import MoreButton from '@in-browser/brand/MoreButton.svelte';
	import { openContextMenu, type MenuEntry } from '@in-browser/brand/ui/context-menu.svelte.js';
	import { board } from '#lib/model/board.svelte.js';
	import { m } from '#lib/i18n/index.js';
	import type { Density } from '#lib/model/types.js';
	import { CARD, widgetKind } from './index.js';

	interface Props {
		id: string;
		/** Its first unit and row (from 0; `null`: one column, in reading order), its width and height in cells */
		x: number | null;
		y: number | null;
		w: number;
		h: number;
		/** Its page's density */
		density: Density;
		/** It is being moved or sized */
		active: boolean;
		touch: boolean;
		menu: () => MenuEntry[];
		onmovestart: (e: PointerEvent) => void;
		onsizestart: (e: PointerEvent) => void;
	}

	let { id, x, y, w, h, density, active, touch, menu, onmovestart, onsizestart }: Props = $props();

	const file = $derived(board.files.get(id));
	const widget = $derived(file && 'widget' in file ? file.widget : null);
	const kind = $derived(widget ? widgetKind(widget.type) : undefined);
	const title = $derived(widget?.title || (widget ? (m.types[widget.type] ?? widget.type) : ''));
	const selected = $derived(board.selected === id);
	const card = $derived(CARD[density]);
</script>

<div
	data-widget={id}
	role="listitem"
	class={['relative min-w-0 pb-4', active && 'z-10']}
	style:grid-column={x === null ? null : `${x + 1} / span ${w}`}
	style:grid-row={y === null ? `span ${h}` : `${y + 1} / span ${h}`}
>
	<section
		class={['bg-base-100 rounded-box group relative flex h-full flex-col border', selected ? 'border-selection' : 'border-base-300', active ? 'ring-selection shadow-lg ring-2' : 'shadow-xs']}
		aria-label={title}
		oncontextmenu={(e) => {
			if ((e.target as HTMLElement).closest('a, textarea, input')) return;
			openContextMenu(e, menu());
		}}
	>
		<header
			class={['rounded-t-box flex shrink-0 items-center', card.head, selected ? 'bg-selection/20' : 'hover:bg-base-200', !touch && 'cursor-grab']}
			title={touch ? undefined : m.home.drag}
			onpointerdown={(e) => {
				if (!touch && e.button === 0 && !(e.target as HTMLElement).closest('button')) onmovestart(e);
			}}
			onclick={(e) => {
				if ((e.target as HTMLElement).closest('button')) return;
				board.selected = selected ? null : id;
			}}
			role="presentation"
		>
			<span class={[kind?.icon ?? 'icon-[material-symbols-light--widgets-outline]', card.icon, 'shrink-0 opacity-70']} aria-hidden="true"></span>
			<h2 class={['min-w-0 flex-1 truncate font-medium', card.title]}>{title}</h2>
			<MoreButton name={title} class={touch ? '' : 'opacity-60 hover:opacity-100'} entries={menu} />
		</header>
		<div class={['min-h-0 flex-1 overflow-y-auto', !kind?.flush && card.body]}>
			<!-- At least as high as the body: a note's field fills it -->
			<div data-content class={['flex min-h-full flex-col', !kind?.flush && 'pt-1']}>
				{#if widget && kind}
					<kind.component {id} {widget} {density} />
				{:else}
					<p class="text-sm opacity-70">{file && 'problem' in file && file.problem === 'newer' ? m.home.newer : m.home.unknown}</p>
				{/if}
			</div>
		</div>
		{#if !touch}
			<!-- The corner: width in units, height in fixed steps -->
			<div
				class={['absolute right-0 bottom-0 size-4 cursor-nwse-resize', selected ? 'opacity-70' : 'opacity-0 group-hover:opacity-50']}
				title={m.home.resize}
				role="presentation"
				onpointerdown={(e) => {
					if (e.button !== 0) return;
					e.stopPropagation();
					onsizestart(e);
				}}
			>
				<span class="icon-[material-symbols-light--drag-handle] size-4 -rotate-45" aria-hidden="true"></span>
			</div>
		{/if}
	</section>
</div>
