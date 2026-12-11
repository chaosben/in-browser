<script lang="ts">
	import { setBrandBar } from '@in-browser/brand/brand-bar.svelte.js';
	import { BRAND } from '@in-browser/brand/brand.js';
	import { lang, m } from '#lib/i18n/index.svelte.js';
	import Shell from '#lib/Shell.svelte';
	import { THIRD_PARTIES } from '#lib/third-parties.js';

	// BrandBar: in-browser / Privacy (again after the switch to the browser language: `m` is no state)
	$effect(() => {
		void lang.current;
		return setBrandBar({ crumbs: [{ label: m.privacy.title }] });
	});
</script>

<!-- The privacy page (`/data-protection`): the short version, who sees an IP address, then the details -->
<Shell title={m.privacy.title} description={m.privacy.summary} path="/data-protection">
	<main class="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-8 sm:py-12">
		<header class="flex max-w-3xl flex-col gap-3">
			<h1 class="text-2xl font-bold text-balance sm:text-4xl">{m.privacy.title}</h1>
			<p class="text-lg sm:text-xl">{m.privacy.summary}</p>
		</header>

		<section id="who" class="flex scroll-mt-4 flex-col gap-4">
			<h2 class="border-base-300 border-b pb-1 text-xl font-semibold">{m.privacy.who.title}</h2>
			<p class="text-base-content/80 max-w-3xl">{m.privacy.who.intro}</p>
			<!-- A table on wide screens; on phones every row is a block with its labels -->
			<div role="table" class="flex flex-col" aria-label={m.privacy.who.title}>
				<div role="row" class="border-base-300 hidden gap-4 border-b pb-1 text-sm font-semibold opacity-70 sm:grid sm:grid-cols-[1fr_1.4fr_1.4fr]">
					<span role="columnheader">{m.privacy.who.columns.who}</span>
					<span role="columnheader">{m.privacy.who.columns.when}</span>
					<span role="columnheader">{m.privacy.who.columns.sees}</span>
				</div>
				{#each THIRD_PARTIES as party (party.id)}
					{@const texts = m.privacy.parties[party.id]}
					<div role="row" class="border-base-300 grid gap-1 border-b py-3 sm:grid-cols-[1fr_1.4fr_1.4fr] sm:gap-4">
						<div role="rowheader" class="flex min-w-0 flex-col gap-1">
							<span class="font-semibold">{texts.who}</span>
							{#if party.show}
								<span class="text-base-content/60 text-xs break-words">
									<span class="sr-only">{m.privacy.hosts}: </span>{party.hosts.join(', ')}
								</span>
							{/if}
						</div>
						<div role="cell">
							<span class="text-sm font-semibold opacity-70 sm:hidden">{`${m.privacy.who.columns.when}: `}</span>{texts.when}
						</div>
						<div role="cell">
							<span class="text-sm font-semibold opacity-70 sm:hidden">{`${m.privacy.who.columns.sees}: `}</span>{texts.sees}
						</div>
					</div>
				{/each}
			</div>
		</section>

		<section id="details" class="flex scroll-mt-4 flex-col gap-5">
			<h2 class="border-base-300 border-b pb-1 text-xl font-semibold">{m.privacy.details.title}</h2>
			{#each Object.entries(m.privacy.details.items) as [key, item] (key)}
				<div class="flex max-w-3xl flex-col gap-1">
					<h3 class="font-semibold">{item.title}</h3>
					<p>{item.text}</p>
					{#if 'link' in item}
						<a class="link link-primary inline-flex w-fit items-center gap-1 text-sm" href={item.link.href}>
							{item.link.label}
							<span class="icon-[material-symbols-light--arrow-forward] size-4" aria-hidden="true"></span>
						</a>
					{:else if key === 'open'}
						<a class="link link-primary inline-flex w-fit items-center gap-1 text-sm" href={BRAND.repoUrl} target="_blank" rel="noopener noreferrer">
							{m.principles.openSource.link}
							<span class="icon-[material-symbols-light--open-in-new] size-4" aria-hidden="true"></span>
						</a>
					{/if}
				</div>
			{/each}
		</section>
	</main>
</Shell>
