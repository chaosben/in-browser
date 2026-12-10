<script lang="ts" module>
	import type { MenuEntry } from '@in-browser/brand/ui/context-menu.svelte.js';
	import type { Picker } from '@in-browser/brand/ui/pick.svelte.js';
	import type { MediaKind } from '@in-browser/media/protocol.js';

	/** A line of the queue: a piece, or (in a playlist) a line it names that isn't played */
	export interface QueueRow {
		key: number;
		name: string;
		kind: MediaKind | null;
		/** Its place in the player's list; null: not played (not a file of the suite) */
		item: number | null;
	}

	/** What the page gives the panel (getters, read reactively) */
	export interface QueueContext {
		readonly rows: QueueRow[];
		/** Key of the row playing */
		readonly current: number | null;
		readonly pick: Picker<number>;
		play(row: QueueRow): void;
		menu(row: QueueRow): MenuEntry[];
	}
</script>

<script lang="ts">
	// The side panel “Playlist” (a folder's pieces too): every entry in order, the one playing tinted. A click picks (for
	// the commands), Ctrl/Shift+click pick more; a double click, Enter or a tap plays; right click, a long press or ⋯
	// open its menu.
	import MoreButton from '@in-browser/brand/MoreButton.svelte';
	import PickMark from '@in-browser/brand/PickMark.svelte';
	import type { PanelProps } from '@in-browser/brand/panels.js';
	import { openContextMenu } from '@in-browser/brand/ui/context-menu.svelte.js';
	import { coarsePointer } from '@in-browser/brand/ui/pointer.svelte.js';
	import { MediaQuery } from 'svelte/reactivity';
	import { m } from '#lib/i18n/index.js';

	let { context, close }: PanelProps<QueueContext> = $props();

	const narrow = new MediaQuery('max-width: 639px', false);
	/** Only the entries whose name has this */
	let query = $state('');
	const shown = $derived.by(() => {
		const q = query.trim().toLocaleLowerCase();
		return q ? context.rows.filter((r) => r.name.toLocaleLowerCase().includes(q)) : context.rows;
	});
	const order = $derived(shown.map((r) => r.key));
	let listEl = $state<HTMLElement>();

	/** A click picks (decided by the user: a click that played left nothing to pick for the commands); a tap outside
	 * the selection mode, a double click or Enter plays */
	function click(e: MouseEvent, row: QueueRow) {
		if (context.pick.click(e, row.key, order, context.current) === 'open') play(row);
	}

	function play(row: QueueRow) {
		if (row.item === null) return;
		context.play(row);
		// On phones the panel is a sheet over the player: back to what plays
		if (coarsePointer.current || narrow.current) close();
	}

	function menu(e: MouseEvent, row: QueueRow) {
		context.pick.menu(e, row.key);
		openContextMenu(e, context.menu(row));
	}

	function key(e: KeyboardEvent) {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
			e.preventDefault();
			context.pick.selectAll(order);
			return;
		}
		const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[e.key];
		// Alt+arrows move the picked entries (a command)
		if (!step || !listEl || e.altKey || e.ctrlKey || e.metaKey) return;
		e.preventDefault();
		const items = [...listEl.querySelectorAll<HTMLElement>('[role="option"]')];
		const at = items.indexOf(document.activeElement as HTMLElement);
		const next = Math.max(0, Math.min(order.length - 1, at < 0 ? 0 : at + step));
		items[next]?.focus();
		if (e.shiftKey) context.pick.extend(order[next], order);
		else context.pick.only(order[next]);
	}

	const ICONS: Record<MediaKind, string> = {
		image: 'icon-[material-symbols-light--image-outline]',
		video: 'icon-[material-symbols-light--movie-outline]',
		audio: 'icon-[material-symbols-light--music-note]'
	};
</script>

{#if context.rows.length > 0}
	<div class="p-1 pb-0">
		<label class="input input-sm w-full">
			<span class="icon-[material-symbols-light--search] size-4 opacity-60" aria-hidden="true"></span>
			<input
				type="search"
				bind:value={query}
				placeholder={m.player.search}
				aria-label={m.player.search}
				onkeydown={(e) => {
					if (e.key === 'Escape' && query) {
						e.preventDefault();
						e.stopPropagation();
						query = '';
					}
				}}
			/>
		</label>
	</div>
{/if}
{#if context.rows.length === 0}
	<p class="p-6 text-center text-sm opacity-60">{m.player.queueEmpty}</p>
{:else if shown.length === 0}
	<p class="p-6 text-center text-sm opacity-60">{m.player.noMatch}</p>
{:else}
	<ul
		bind:this={listEl}
		class="flex flex-col gap-0.5 p-1"
		role="listbox"
		aria-label={m.commands.queue}
		aria-multiselectable="true"
		tabindex="-1"
		onkeydown={key}
		onpointerdown={(e) => context.pick.pointerdown(e)}
	>
		{#each shown as row, i (row.key)}
			{@const picked = context.pick.has(row.key)}
			<li
				role="option"
				aria-selected={picked}
				aria-current={row.key === context.current ? 'true' : undefined}
				tabindex={i === 0 ? 0 : -1}
				title={row.item === null ? m.player.notInList : row.name}
				data-queue-row={i}
				class={[
					'relative flex cursor-default items-center gap-2 rounded px-2 py-1.5 text-sm select-none',
					picked ? 'bg-selection/20' : row.key === context.current ? 'bg-selection/10' : 'hover:bg-base-200',
					row.item === null && 'opacity-50'
				]}
				onclick={(e) => click(e, row)}
				ondblclick={() => play(row)}
				oncontextmenu={(e) => menu(e, row)}
				onkeydown={(e) => {
					if (e.key === 'Enter' && e.target === e.currentTarget) {
						e.preventDefault();
						play(row);
					}
				}}
			>
				{#if context.pick.marking}<PickMark picked={picked} />{/if}
				{#if row.key === context.current}
					<span class="icon-[material-symbols-light--play-arrow] text-selection size-5 shrink-0" aria-hidden="true"></span>
				{:else if row.kind}
					<span class={[ICONS[row.kind], 'size-5 shrink-0 opacity-70']} aria-hidden="true"></span>
				{:else}
					<span class="icon-[material-symbols-light--link-off] size-5 shrink-0 opacity-70" aria-hidden="true"></span>
				{/if}
				<span class="min-w-0 flex-1 truncate">{row.name}</span>
				{#if coarsePointer.current}
					<MoreButton
						name={row.name}
						entries={() => {
							if (!picked) context.pick.only(row.key);
							return context.menu(row);
						}}
					/>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
