<script lang="ts">
	// Searches, each opening its results in a new tab: one field with the searches as buttons beside it (Enter takes
	// the one chosen, a button chooses and – with a term – searches at once), or one field per search.
	import { iconUrl } from '#lib/model/links.js';
	import { searchesOf, searchUrl, type Search } from '#lib/model/search.js';
	import { locale, m } from '#lib/i18n/index.js';
	import { densityOf, viewOf, type WidgetProps } from './index.js';

	let { widget }: WidgetProps = $props();
	const searches = $derived(searchesOf(widget.config, locale));
	const each = $derived(viewOf(widget) === 'each');
	const density = $derived(densityOf(widget));
	const field = $derived({ compact: 'input-sm', normal: '', roomy: 'input-lg' }[density]);

	let term = $state('');
	let terms = $state<Record<string, string>>({});
	let chosenId = $state<string | null>(null);
	const chosen = $derived(searches.find((s) => s.id === chosenId) ?? searches[0]);

	function go(search: Search | undefined, text: string) {
		const url = search && searchUrl(search.url, text);
		if (url) window.open(url, '_blank', 'noopener,noreferrer');
	}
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
{:else if each}
	<div class={['flex flex-col', density === 'compact' ? 'gap-1' : density === 'roomy' ? 'gap-3' : 'gap-2']}>
		{#each searches as search (search.id)}
			<form
				class={['input flex w-full items-center gap-2', field]}
				onsubmit={(e) => {
					e.preventDefault();
					go(search, terms[search.id] ?? '');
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
			go(chosen, term);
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
							if (term.trim()) go(search, term);
						}}
					>
						{@render symbol(search, 'size-4')}{search.name}
					</button>
				{/each}
			</div>
		{/if}
	</form>
{/if}
