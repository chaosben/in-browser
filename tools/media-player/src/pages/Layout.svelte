<script lang="ts">
	// Layout of the Media Player (used by src/routes/media-player/+layout.svelte of the app)
	import type { Snippet } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import ToolLayout from '@in-browser/files/ToolLayout.svelte';
	import { HelpState } from '@in-browser/brand/help.svelte.js';
	import { locale, m } from '#lib/i18n/index.js';

	let { children }: { children: Snippet } = $props();

	// Help window (BrandBar button, F1, ?)
	const help = new HelpState('media-player');
</script>

<ToolLayout
	slug="media-player"
	{locale}
	description={m.brand.description}
	home={resolve('/media-player')}
	helpPage={resolve('/help/media-player')}
	icon={asset('media-player/favicon.svg')}
	manifests={{ en: asset('media-player/manifest.webmanifest'), de: asset('media-player/manifest.de.webmanifest') }}
	{help}
	helpContent={m.help}
>
	{@render children()}
</ToolLayout>
