<script lang="ts">
	// Searches, each opening its results in a new tab: one field with the searches as buttons beside it (Enter takes
	// the one chosen, a button chooses and – with a term – searches at once), one field per search, or those fields side
	// by side (tiled by the widget's width). A term searched for is emptied for the next one.
	import { iconUrl } from '#lib/model/links.js';
	import { searchesOf, searchUrl, type Search } from '#lib/model/search.js';
	import { locale, m } from '#lib/i18n/index.js';
	import { densityOf, viewOf, type WidgetProps } from './index.js';

	let { widget }: WidgetProps = $props();
	const searches = $derived(searchesOf(widget.config, locale));
	const view = $derived(viewOf(widget));
	const density = $derived(densityOf(widget));
	const field = $derived({ compact: 'input-sm', normal: '', roomy: 'input-lg' }[density]);

	let term = $state('');
	let terms = $state<Record<string, string>>({});
	let chosenId = $state<string | null>(null);
	const chosen = $derived(searches.find((s) => s.id === chosenId) ?? searches[0]);

	/** Opens the results in a new tab; true when it did */
	function go(search: Search | undefined, text: string): boolean {
		const url = search && searchUrl(search.url, text);
		if (!url) return false;
		window.open(url, '_blank', 'noopener,noreferrer');
		return true;
	}
	const gap = $derived({ compact: 'gap-1', normal: 'gap-2', roomy: 'gap-3' }[density]);
</script>

{#snippet symbol(search: Search, size: string)}
	<span class={['flex shrink-0 items-center justify-center rounded-md', size]} style:background-color={search.color} aria-hidden="true">
		{#if search.glyph}
			<span class={[search.glyph, 'size-[75%] text-white']}></span>
		{:else if search.icon}
			<img src={iconUrl(search.icon, '#ffffff')} alt="" class="size-[75%]" />
		{:else}
			<span class="text-xs font-semibold text-white">{search.name.slice(0, 1).toUpperCase()}</span>
		{/if}
	</span>
{/snippet}

{#if !searches.length}
	<p class="text-sm opacity-70">{m.search.empty}</p>
{:else if view === 'each' || view === 'side'}
	<div class={[view === 'side' ? 'grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]' : 'flex flex-col', gap]}>
		{#each searches as search (search.id)}
			<form
				class={['input flex w-full items-center gap-2', field]}
				onsubmit={(e) => {
					e.preventDefault();
					if (go(search, terms[search.id] ?? '')) terms[search.id] = '';
				}}
			>
				{@render symbol(search, 'size-5')}
				<input class="min-w-0 flex-1" type="search" bind:value={terms[search.id]} placeholder={m.search.placeholder(search.name)} aria-label={m.search.placeholder(search.name)} />
			</form>
		{/each}
	</div>
{:else}
	<form
		class="flex flex-col gap-2"
		onsubmit={(e) => {
			e.preventDefault();
			if (go(chosen, term)) term = '';
		}}
	>
		<label class={['input flex w-full items-center gap-2', field]}>
			<span class="icon-[material-symbols-light--search] size-5 shrink-0 opacity-70" aria-hidden="true"></span>
			<input class="min-w-0 flex-1" type="search" bind:value={term} placeholder={m.search.placeholder(chosen?.name ?? '')} aria-label={m.search.placeholder(chosen?.name ?? '')} />
		</label>
		{#if searches.length > 1}
			<div class="flex flex-wrap gap-1" role="group" aria-label={m.search.choose}>
				{#each searches as search (search.id)}
					<button
						type="button"
						class={['btn btn-xs gap-1.5 font-normal', search.id === chosen?.id ? 'btn-active border-selection' : 'btn-ghost']}
						aria-pressed={search.id === chosen?.id}
						onclick={() => {
							chosenId = search.id;
							if (term.trim() && go(search, term)) term = '';
						}}
					>
						{@render symbol(search, 'size-4')}{search.name}
					</button>
				{/each}
			</div>
		{/if}
	</form>
{/if}
