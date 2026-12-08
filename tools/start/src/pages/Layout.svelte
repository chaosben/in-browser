<script lang="ts">
	// Layout of the tool Start Page (used by src/routes/start/+layout.svelte of the app)
	import type { Snippet } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import ToolLayout from '@in-browser/files/ToolLayout.svelte';
	import { HelpState } from '@in-browser/brand/help.svelte.js';
	import { locale, m } from '#lib/i18n/index.js';

	let { children }: { children: Snippet } = $props();

	// Help window (BrandBar button, F1, ?)
	const help = new HelpState('start');
</script>

<ToolLayout
	slug="start"
	{locale}
	description={m.brand.description}
	home={resolve('/start')}
	helpPage={resolve('/help/start')}
	icon={asset('start/favicon.svg')}
	manifests={{ en: asset('start/manifest.webmanifest'), de: asset('start/manifest.de.webmanifest') }}
	{help}
	helpContent={m.help}
>
	{@render children()}
</ToolLayout>
