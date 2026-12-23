<script lang="ts">
	// One folder of the files: folders first, then files, each opening where it belongs (a document in its tool, a
	// folder or a file no tool opens in Files) – as a list or tiles
	import FileIcon from '@in-browser/files/FileIcon.svelte';
	import { filesUrl, formatsOf, openUrl } from '@in-browser/files/formats.js';
	import { FilesError, list, watchSettled, type Entry } from '@in-browser/files/fs.js';
	import { filesMessages } from '@in-browser/files/i18n/index.svelte.js';
	import { displayPath } from '@in-browser/files/sources/registry.js';
	import { m } from '#lib/i18n/index.js';
	import { ROW_PAD, titleClass, viewOf, type WidgetProps } from './index.js';

	let { widget, density }: WidgetProps = $props();
	const path = $derived(typeof widget.config.path === 'string' && widget.config.path.startsWith('/') ? widget.config.path : '/');
	const SHOWN = 12;
	const tiles = $derived(viewOf(widget) === 'tiles');

	let entries = $state.raw<Entry[] | null>(null);
	let missing = $state(false);

	const folderUrl = (folder: string) => `/files?path=${encodeURIComponent(folder)}`;

	function hrefOf(entry: Entry): string {
		const format = formatsOf(entry.name, entry.kind)[0];
		if (format) return openUrl(format, entry.path);
		return entry.kind === 'directory' ? folderUrl(entry.path) : filesUrl(entry.path);
	}

	async function load(folder: string) {
		try {
			const found = (await list(folder)).filter((e) => !e.name.startsWith('.'));
			const isFolder = (e: Entry) => e.kind === 'directory' && !formatsOf(e.name, 'directory').length;
			entries = found.sort((a, b) => Number(isFolder(b)) - Number(isFolder(a)) || a.name.localeCompare(b.name, undefined, { numeric: true }));
			missing = false;
		} catch (e) {
			if (!(e instanceof FilesError && e.code === 'notFound')) console.warn('[start] folder', e);
			entries = [];
			missing = true;
		}
	}

	$effect(() => {
		const folder = path;
		void load(folder);
		return watchSettled((paths) => paths.some((p) => p === folder || p.startsWith(folder === '/' ? '/' : folder + '/')), 500, () => void load(folder));
	});
</script>

{#if entries === null}
	<span class="loading loading-spinner loading-sm"></span>
{:else}
	<p class="mb-1 truncate text-xs opacity-60">{displayPath(path, filesMessages().root)}</p>
	{#if missing}
		<p class="text-sm opacity-70">{m.folder.missing}</p>
	{:else if !entries.length}
		<p class="text-sm opacity-70">{m.folder.empty}</p>
	{:else}
		<ul class={tiles ? 'grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2' : 'flex flex-col'}>
			{#each entries.slice(0, SHOWN) as entry (entry.path)}
				<li class="min-w-0">
					{#if tiles}
						<a href={hrefOf(entry)} class="hover:bg-base-200 rounded-box flex flex-col items-center gap-1 p-2 text-center" title={entry.name}>
							<FileIcon name={entry.name} kind={entry.kind} remote={entry.remote} size={{ compact: 'size-8', normal: 'size-10', roomy: 'size-14' }[density]} />
							<span class={['w-full text-xs wrap-break-word hyphens-auto', titleClass(widget, 'line-clamp-2')]}>{entry.name}</span>
						</a>
					{:else}
						<a href={hrefOf(entry)} class={['hover:bg-base-200 rounded-field flex items-center gap-2 px-2', ROW_PAD[density]]}>
							<FileIcon name={entry.name} kind={entry.kind} remote={entry.remote} size={density === 'roomy' ? 'size-7' : 'size-5'} />
							<span class={['min-w-0 flex-1 text-sm', titleClass(widget, 'truncate')]}>{entry.name}</span>
						</a>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
	<a href={folderUrl(path)} class="link link-hover mt-1 inline-block text-xs">
		{entries.length > SHOWN ? `${m.folder.more(entries.length - SHOWN)} · ` : ''}{m.folder.showInFiles}
	</a>
{/if}
