<script lang="ts">
	// Links, each opening in a new tab: rows (a small symbol on the link's color and the name), the rows in columns, or
	// tiles (the symbol large, the name below). The density sets spacing and size.
	import { iconUrl, linkLabel, linksOf } from '#lib/model/links.js';
	import { m } from '#lib/i18n/index.js';
	import { ROW_PAD, titleClass, viewOf, type WidgetProps } from './index.js';

	let { widget, density }: WidgetProps = $props();
	const links = $derived(linksOf(widget.config));
	const view = $derived(viewOf(widget));
	const tiles = $derived(view === 'tiles');
	/** The symbol's box, by view and density (classes written out in full) */
	const box = $derived(tiles ? { compact: 'size-9', normal: 'size-11', roomy: 'size-14' }[density] : { compact: 'size-5', normal: 'size-6', roomy: 'size-8' }[density]);
	const glyph = $derived(tiles ? { compact: 'size-6', normal: 'size-7', roomy: 'size-9' }[density] : { compact: 'size-3.5', normal: 'size-4', roomy: 'size-5' }[density]);
	const listClass = $derived(
		tiles
			? 'grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2'
			: view === 'columns'
				? 'grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-x-3'
				: 'flex flex-col'
	);
</script>

{#if !links.length}
	<p class="text-sm opacity-70">{m.links.empty}</p>
{:else}
	<ul class={listClass}>
		{#each links as link (link.id)}
			{@const label = linkLabel(link)}
			<li class="min-w-0">
				<a
					href={link.url}
					target="_blank"
					rel="noopener noreferrer"
					class={['hover:bg-base-200 rounded-box flex items-center', tiles ? 'flex-col gap-1 p-2 text-center' : ['gap-2 px-2', ROW_PAD[density]]]}
					title={link.url}
				>
					<span class={['flex shrink-0 items-center justify-center', tiles ? 'rounded-xl' : 'rounded-md', box]} style:background-color={link.color}>
						{#if link.icon}
							<img src={iconUrl(link.icon, '#ffffff')} alt="" class={glyph} />
						{:else}
							<span class={['font-semibold text-white', tiles ? 'text-lg' : 'text-xs']} aria-hidden="true">{label.slice(0, 1).toUpperCase()}</span>
						{/if}
					</span>
					<span class={tiles ? ['w-full text-xs wrap-break-word hyphens-auto', titleClass(widget, 'line-clamp-2')] : ['min-w-0 text-sm', titleClass(widget, 'truncate')]}>{label}</span>
				</a>
			</li>
		{/each}
	</ul>
{/if}
