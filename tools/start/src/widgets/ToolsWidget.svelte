<script lang="ts">
	// Favourite tools of the suite, each a link to its page in this tab (a middle click opens a new one): tiles with the
	// tool's icon and name, or rows.
	import { toolName } from '@in-browser/brand/i18n/index.svelte.js';
	import { TOOL_ICONS } from '@in-browser/brand/tool-icons.js';
	import { toolsOf } from '#lib/model/tools.js';
	import { m } from '#lib/i18n/index.js';
	import { ROW_PAD, titleClass, viewOf, type WidgetProps } from './index.js';

	let { widget, density }: WidgetProps = $props();
	const tools = $derived(toolsOf(widget));
	const tiles = $derived(viewOf(widget) === 'tiles');
	/** The tile behind the icon and the icon, by view and density (classes written out in full) */
	const box = $derived(tiles ? { compact: 'size-9', normal: 'size-11', roomy: 'size-14' }[density] : { compact: 'size-5', normal: 'size-6', roomy: 'size-8' }[density]);
</script>

{#if !tools.length}
	<p class="text-sm opacity-70">{m.tools.empty}</p>
{:else}
	<ul class={tiles ? 'grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2' : 'flex flex-col'}>
		{#each tools as tool (tool)}
			<li class="min-w-0">
				<a href="/{tool}" class={['hover:bg-base-200 rounded-box flex items-center', tiles ? 'flex-col gap-1 p-2 text-center' : ['gap-2 px-2', ROW_PAD[density]]]}>
					<span class={['flex shrink-0 items-center justify-center', tiles ? 'rounded-xl' : 'rounded-md', box]} style:background-color={TOOL_ICONS[tool].color} aria-hidden="true">
						<span class={[TOOL_ICONS[tool].class, 'size-[75%] text-white']}></span>
					</span>
					<span class={tiles ? ['w-full text-xs wrap-break-word hyphens-auto', titleClass(widget, 'line-clamp-2')] : ['min-w-0 text-sm', titleClass(widget, 'truncate')]}>{toolName(tool)}</span>
				</a>
			</li>
		{/each}
	</ul>
{/if}
