<script lang="ts">
	// Documents opened lately in any tool, newest first – this device only (each device keeps its own list): a list
	// (compact: without folder and date) or tiles
	import FileIcon from '@in-browser/files/FileIcon.svelte';
	import { FORMATS, openUrl } from '@in-browser/files/formats.js';
	import { stat } from '@in-browser/files/fs.js';
	import { filesMessages } from '@in-browser/files/i18n/index.svelte.js';
	import { basename, extname, parent } from '@in-browser/files/path.js';
	import { displayPath } from '@in-browser/files/sources/registry.js';
	import { allRecentDocuments, type OpenedDocument } from '@in-browser/files/sources/recent.js';
	import { formatShort } from '#lib/format.js';
	import { m } from '#lib/i18n/index.js';
	import { ROW_PAD, titleClass, viewOf, type WidgetProps } from './index.js';

	let { widget, density }: WidgetProps = $props();
	const tiles = $derived(viewOf(widget) === 'tiles');
	const count = $derived(typeof widget.config.count === 'number' ? Math.min(30, Math.max(1, widget.config.count)) : 10);

	const TOOLS = [...new Set(FORMATS.filter((f) => !f.fallback).map((f) => f.tool))];

	interface Shown extends OpenedDocument {
		href: string;
		kind: 'file' | 'directory';
	}
	let docs = $state.raw<Shown[] | null>(null);

	async function load() {
		const found: Shown[] = [];
		for (const doc of allRecentDocuments(TOOLS)) {
			if (found.length >= count) break;
			const format = FORMATS.find((f) => f.tool === doc.tool && f.ext === extname(doc.path).toLowerCase());
			if (!format) continue;
			const entry = await stat(doc.path).catch(() => null);
			if (!entry) continue;
			found.push({ ...doc, href: openUrl(format, doc.path), kind: format.kind === 'package' ? 'directory' : 'file' });
		}
		docs = found;
	}

	$effect(() => {
		void count;
		void load();
		const again = () => document.visibilityState === 'visible' && void load();
		document.addEventListener('visibilitychange', again);
		return () => document.removeEventListener('visibilitychange', again);
	});
</script>

{#if docs === null}
	<span class="loading loading-spinner loading-sm"></span>
{:else if !docs.length}
	<p class="text-sm opacity-70">{m.recent.empty}</p>
{:else}
	<ul class={tiles ? 'grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2' : 'flex flex-col'}>
		{#each docs as doc (doc.path)}
			{@const where = `${displayPath(parent(doc.path), filesMessages().root)}${doc.opened ? ` · ${formatShort(doc.opened)}` : ''}`}
			<li class="min-w-0">
				{#if tiles}
					<a href={doc.href} class="hover:bg-base-200 rounded-box flex flex-col items-center gap-1 p-2 text-center" title={where}>
						<FileIcon name={basename(doc.path)} kind={doc.kind} size={{ compact: 'size-8', normal: 'size-10', roomy: 'size-14' }[density]} />
						<span class={['w-full text-xs wrap-break-word hyphens-auto', titleClass(widget, 'line-clamp-2')]}>{basename(doc.path)}</span>
					</a>
				{:else}
					<a href={doc.href} class={['hover:bg-base-200 rounded-field flex items-center gap-2 px-2', ROW_PAD[density]]}>
						<FileIcon name={basename(doc.path)} kind={doc.kind} size={density === 'roomy' ? 'size-7' : 'size-5'} />
						<span class="min-w-0 flex-1">
							<span class={['text-sm', titleClass(widget, 'block truncate')]}>{basename(doc.path)}</span>
							{#if density !== 'compact'}<span class="block truncate text-xs opacity-60">{where}</span>{/if}
						</span>
					</a>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
