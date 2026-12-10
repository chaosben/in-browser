<script lang="ts">
	// Index page (`ui.md` “Index page”): the folders, playlists and files played recently; “Open folder …”, “Open file
	// …” and “New playlist …”. Files shared with the suite or opened with it arrive through the suite's default
	// (kept where the user says, then opened here).
	import { onMount } from 'svelte';
	import { navigate } from '@in-browser/brand/navigate.js';
	import type { MenuEntry } from '@in-browser/brand/ui/context-menu.svelte.js';
	import { formatDateTime } from '@in-browser/brand/i18n/tool.js';
	import { filesUrl } from '@in-browser/files/formats.js';
	import { stat, supported, watchSettled } from '@in-browser/files/fs.js';
	import { filesMessages } from '@in-browser/files/i18n/index.svelte.js';
	import IndexPage, { type IndexEntry } from '@in-browser/files/IndexPage.svelte';
	import { isPlaylist } from '@in-browser/media/sources.js';
	import { playerUrl } from '#lib/brand.js';
	import { intlLocale, m } from '#lib/i18n/index.js';
	import { createPlaylist, openFile, openFolder, play } from '#lib/model/actions.js';
	import { recent } from '#lib/model/recent.js';

	let entries = $state<IndexEntry[] | null>(null);
	const available = typeof navigator !== 'undefined' && supported();

	async function refresh() {
		const found = await Promise.all(
			recent.list().map(async (path): Promise<IndexEntry | null> => {
				try {
					const entry = await stat(path);
					if (!entry) {
						recent.forget(path);
						return null;
					}
					const folder = entry.kind === 'directory';
					return {
						path,
						modified: entry.modified ?? null,
						kind: folder ? 'directory' : 'file',
						...(folder ? { detail: m.home.folder } : isPlaylist(entry.name) ? { detail: m.home.playlist } : {})
					};
				} catch {
					return { path, modified: null };
				}
			})
		);
		entries = found.filter((e) => e !== null);
	}

	onMount(() => {
		if (!available) return;
		void refresh();
		const listed = () => new Set(recent.list());
		return watchSettled((paths) => {
			const known = listed();
			return paths.some((p) => known.has(p));
		}, 300, refresh);
	});

	const open = play;

	function menu(entry: IndexEntry): MenuEntry[] {
		return [
			{ label: filesMessages().start.open, icon: 'icon-[material-symbols-light--play-arrow-outline]', href: playerUrl(entry.path), run: () => open(entry.path) },
			{ label: m.commands.showInFiles, icon: 'icon-[material-symbols-light--open-in-new]', href: filesUrl(entry.path), run: () => navigate(filesUrl(entry.path)) },
			{ separator: true },
			{
				label: m.home.remove,
				icon: 'icon-[material-symbols-light--playlist-remove]',
				run: () => {
					recent.forget(entry.path);
					entries = entries?.filter((e) => e.path !== entry.path) ?? null;
				}
			}
		];
	}
</script>

<IndexPage
	tagline={m.home.tagline}
	{available}
	{entries}
	href={(entry) => playerUrl(entry.path)}
	{menu}
	empty={m.home.empty}
	tool="media-player"
	onallowed={refresh}
	formatDate={(ms) => formatDateTime(ms, intlLocale)}
>
	{#snippet actions()}
		<button class="btn btn-primary" onclick={() => openFolder()}>
			<span class="icon-[material-symbols-light--folder-open-outline] size-6" aria-hidden="true"></span>{m.home.openFolder}
		</button>
		<button class="btn" onclick={() => openFile()}>
			<span class="icon-[material-symbols-light--file-open-outline] size-6" aria-hidden="true"></span>{m.home.openFile}
		</button>
		<button class="btn" onclick={() => createPlaylist()}>
			<span class="icon-[material-symbols-light--playlist-add] size-6" aria-hidden="true"></span>{m.home.newPlaylist}
		</button>
	{/snippet}
	{#snippet extra()}
		<p class="text-sm opacity-60">{m.home.hint}</p>
	{/snippet}
</IndexPage>
