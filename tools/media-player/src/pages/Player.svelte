<script lang="ts">
	// The player of a folder, a playlist or a file (`?path=`): the current piece large, its controls below, the queue
	// as a side panel, the ribbon with “File”, “Play”, “View” and – for a playlist that can be changed – “Playlist”.
	// Full screen shows only the piece on black (controls and pointer hide after 2 s, taps left/right go back/on on
	// touch screens). While it plays it offers itself to remote controls (live session `play`); one that is heard
	// steers alone (`Player.local`). Playing ends with the page (decided by the user, `media-player.md`).
	import { onDestroy, untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { setBrandBar } from '@in-browser/brand/brand-bar.svelte.js';
	import { saveStateOf, setBrandFooter } from '@in-browser/brand/brand-footer.svelte.js';
	import { installCommandKeys, type Command } from '@in-browser/brand/commands.js';
	import { toolName } from '@in-browser/brand/i18n/index.svelte.js';
	import { navigate } from '@in-browser/brand/navigate.js';
	import PanelRail from '@in-browser/brand/PanelRail.svelte';
	import { panelCommand, type PanelSpec } from '@in-browser/brand/panels.js';
	import Ribbon from '@in-browser/brand/Ribbon.svelte';
	import type { GroupSize, RibbonTab } from '@in-browser/brand/ribbon.js';
	import { loadJson, storeJson } from '@in-browser/brand/storage.js';
	import type { MenuEntry } from '@in-browser/brand/ui/context-menu.svelte.js';
	import { Picker } from '@in-browser/brand/ui/pick.svelte.js';
	import { coarsePointer } from '@in-browser/brand/ui/pointer.svelte.js';
	import { toast } from '@in-browser/brand/ui/toast.svelte.js';
	import { chooseFile, chooseFiles } from '@in-browser/files/dialog.svelte.js';
	import { ExternalVersions, holdDocument, type DocumentHold } from '@in-browser/files/documents.js';
	import { filesUrl } from '@in-browser/files/formats.js';
	import { canWrite, FilesError, watch, watchSettled, write } from '@in-browser/files/fs.js';
	import { filesErrorText } from '@in-browser/files/i18n/index.svelte.js';
	import { mediaExtensions } from '@in-browser/files/kinds.js';
	import { basename, normalize, parent, stem } from '@in-browser/files/path.js';
	import { sendCommand } from '@in-browser/files/send.js';
	import { openShareDialog, shareCommand } from '@in-browser/files/share-dialog.svelte.js';
	import { accessAction } from '@in-browser/files/sources/connections.svelte.js';
	import NumberField from '@in-browser/graphics/NumberField.svelte';
	import { mediaMessages } from '@in-browser/media/i18n/index.svelte.js';
	import MediaControls from '@in-browser/media/MediaControls.svelte';
	import { mediaSession } from '@in-browser/media/media-session.js';
	import MediaStage from '@in-browser/media/MediaStage.svelte';
	import { DEFAULT_SECONDS, MAX_SECONDS, MIN_SECONDS, Player, type MediaItem } from '@in-browser/media/player.svelte.js';
	import { emptyPlaylist, entryName, entryOf, entryPath, locationOf, writePlaylist, type Playlist } from '@in-browser/media/playlist.js';
	import { REPEATS } from '@in-browser/media/protocol.js';
	import { offerPlayer } from '@in-browser/media/remote-link.js';
	import {
		concerns,
		fileItems,
		folderItems,
		mediaKind,
		playlistItems,
		sourceFolder,
		sourceKind,
		type PlaylistItem,
		type SourceKind
	} from '@in-browser/media/sources.js';
	import { m } from '#lib/i18n/index.js';
	import { createPlaylist, openFile, openFolder, play } from '#lib/model/actions.js';
	import { PlaylistDoc } from '#lib/model/playlist-doc.svelte.js';
	import { recent } from '#lib/model/recent.js';
	import type { QueueContext, QueueRow } from '#lib/panels/QueuePanel.svelte';

	const SECONDS_KEY = 'media-player:seconds';
	const COUNTER_KEY = 'media-player:counter';
	/** Controls and pointer hide in full screen after this long without moving */
	const IDLE_MS = 2000;

	const t = $derived(mediaMessages());
	const player = new Player();
	player.seconds = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Number(loadJson(SECONDS_KEY, DEFAULT_SECONDS)) || DEFAULT_SECONDS));

	let source = $state<{ path: string; kind: SourceKind } | null>(null);
	let doc = $state.raw<PlaylistDoc | null>(null);
	/** Why the playlist can't be changed here (null: it can, or it isn't a playlist) */
	let readOnly = $state<string | null>(null);
	let error = $state<string | null>(null);
	let access = $state<{ label: string; run: () => Promise<void> } | undefined>(undefined);
	let panel = $state<string | null>(null);
	let counter = $state(loadJson<boolean>(COUNTER_KEY, true) !== false);
	let screen = $state<HTMLElement>();
	let idle = $state(false);
	/** A remote control steers (polled: it counts as gone after a silence) */
	let steered = $state(false);
	const pick = new Picker<number>();
	/** The next list read is the first of this source (it starts playing) */
	let first = true;
	/** The piece a file source starts with */
	let firstPath: string | null = null;
	const narrow = new MediaQuery('max-width: 639px', false);
	const full = $derived(player.fullscreen);
	const editable = $derived(!!doc && !readOnly);
	const name = $derived(source ? basename(source.path) || '/' : '');

	// --- Opening: a folder, a playlist or a file, read again when it changes ---

	$effect(() => {
		const path = normalize(page.url.searchParams.get('path') ?? '');
		return untrack(() => open(path));
	});

	function open(path: string): () => void {
		let disposed = false;
		let hold: DocumentHold | null = null;
		let stops: (() => void)[] = [];
		source = null;
		first = true;
		firstPath = null;
		error = null;
		readOnly = null;
		doc = null;
		const external = new ExternalVersions();

		const failed = (e: unknown) => {
			console.error('[media-player] open', e);
			error = e instanceof FilesError && e.code === 'notFound' ? m.player.missing : filesErrorText(e);
			access = accessAction(e, () => location.reload());
		};

		const openDoc = async (quiet: boolean) => {
			const next = await PlaylistDoc.open(path);
			if (disposed) return;
			untrack(() => {
				doc?.dispose();
				doc = next;
				pick.clear();
			});
			if (!quiet) toast(m.player.reloaded(next.name));
		};

		(async () => {
			try {
				const kind = await sourceKind(path);
				if (disposed) return;
				if (!kind) {
					error = m.player.missing;
					return;
				}
				if (kind === 'playlist') {
					hold = await holdDocument(`media-player:${path}`);
					if (disposed) return void hold?.close();
					await openDoc(true);
					if (disposed) return;
					if (!hold) readOnly = m.player.openElsewhere;
					else if (!(await canWrite(path))) readOnly = m.player.readOnly;
					hold?.saves(() => untrack(() => doc)?.flush());
					stops.push(
						watch(async (paths) => {
							const current = untrack(() => doc);
							if (!current || (await current.external(paths)) !== 'reload') return;
							if (!(await external.shouldReload(current.name, String(Date.now())))) return;
							if (!disposed && !current.dirty) await openDoc(!external.silent).catch((e) => console.error('[media-player] reload', e));
						})
					);
					// The pieces follow the playlist (below)
				} else {
					// The folder's pieces as a list to change for this playing; read again while it is unchanged
					const read = async (initial: boolean) => {
						const { items, start } = kind === 'folder' ? { items: await folderItems(path), start: 0 } : await fileItems(path, true);
						const current = untrack(() => doc);
						if (disposed || (!initial && current?.edited)) return;
						if (initial) firstPath = items[start]?.path ?? null;
						untrack(() => {
							current?.dispose();
							doc = PlaylistDoc.draft(sourceFolder(path, kind), items.map((i) => i.path));
						});
					};
					await read(true);
					stops.push(watchSettled((paths) => concerns(paths, path, kind), 300, () => void read(false).catch((e) => console.warn('[media-player] read again', e))));
				}
				if (disposed) return;
				source = { path, kind };
				recent.remember(path);
			} catch (e) {
				if (!disposed) failed(e);
			}
		})();

		return () => {
			disposed = true;
			for (const stop of stops) stop();
			stops = [];
			const current = untrack(() => doc);
			// The last save first, then the lock
			void (hold?.close() ?? Promise.resolve()).finally(() => current?.dispose());
		};
	}

	// The pieces of the list: read again (their sizes) whenever it changes; what plays stays
	$effect(() => {
		const current = doc;
		const playlist = current?.playlist;
		if (!current || !playlist) return;
		let gone = false;
		void playlistItems(current.folder, playlist).then(
			(items) => {
				if (gone) return;
				untrack(() => {
					const start = first && firstPath ? Math.max(0, items.findIndex((i) => i.path === firstPath)) : 0;
					player.load(items, first ? start : player.index, { keep: !first });
					if (first && items.length) player.play();
					first = false;
				});
			},
			(e) => console.warn('[media-player] playlist', e)
		);
		return () => (gone = true);
	});

	// --- Remote controls, the operating system's controls, full screen ---

	$effect(() => {
		const s = source;
		if (!s) return;
		return untrack(() => offerPlayer(player, sourceFolder(s.path, s.kind), basename(s.path) || '/'));
	});

	$effect(() => mediaSession(player, (a) => player.local(a)));

	$effect(() => {
		const timer = setInterval(() => (steered = player.controlled), 500);
		return () => clearInterval(timer);
	});

	onDestroy(() => {
		player.leave();
		if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
	});

	function enterFullscreen() {
		if (!screen) return;
		if (screen.requestFullscreen && document.fullscreenEnabled) {
			screen.requestFullscreen().catch(() => player.setFullscreen(true));
		} else player.setFullscreen(true);
		wake();
	}

	function exitFullscreen() {
		if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
		player.setFullscreen(false);
	}

	const toggleFullscreen = () => (full ? exitFullscreen() : enterFullscreen());
	player.onfullscreen = (on) => (on ? enterFullscreen() : exitFullscreen());

	$effect(() => {
		const changed = () => player.setFullscreen(!!screen && document.fullscreenElement === screen);
		document.addEventListener('fullscreenchange', changed);
		return () => document.removeEventListener('fullscreenchange', changed);
	});

	// Without the browser's full screen (a phone that has none for pages) the page covers the window: Esc leaves
	$effect(() => {
		if (!full) return;
		const key = (e: KeyboardEvent) => {
			wake();
			if (e.key === 'Escape' && !document.fullscreenElement) exitFullscreen();
		};
		window.addEventListener('keydown', key);
		return () => window.removeEventListener('keydown', key);
	});

	// Controls and pointer hide after a while in full screen
	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	function wake() {
		idle = false;
		if (idleTimer) clearTimeout(idleTimer);
		idleTimer = untrack(() => full) ? setTimeout(() => (idle = untrack(() => full)), IDLE_MS) : null;
	}
	$effect(() => {
		if (full) untrack(wake);
		else idle = false;
	});
	onDestroy(() => idleTimer && clearTimeout(idleTimer));

	// The screen stays on while a full screen plays
	$effect(() => {
		if (!full || !player.playing || !('wakeLock' in navigator)) return;
		let lock: WakeLockSentinel | null = null;
		let gone = false;
		const take = () => {
			if (document.visibilityState !== 'visible') return;
			navigator.wakeLock.request('screen').then(
				(l) => (gone ? void l.release() : (lock = l)),
				() => {}
			);
		};
		take();
		document.addEventListener('visibilitychange', take);
		return () => {
			gone = true;
			document.removeEventListener('visibilitychange', take);
			void lock?.release().catch(() => {});
		};
	});

	/** A click on the piece: in full screen on a touch screen left third back, right third on, else the controls */
	function stageClick(e: MouseEvent) {
		if (!full) return;
		const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const x = (e.clientX - rect.left) / rect.width;
		if (coarsePointer.current && x < 1 / 3) player.local(() => player.previous());
		else if (coarsePointer.current && x > 2 / 3) player.local(() => player.next());
		else wake();
	}

	// --- The queue ---

	const rows = $derived.by((): QueueRow[] => {
		if (doc) {
			const at = new Map(player.items.map((item, i) => [(item as PlaylistItem).entry, i]));
			return doc.playlist.entries.map((entry, i) => {
				const path = entryPath(entry.location, doc!.folder);
				return { key: i, name: entryName(entry), kind: path ? mediaKind(basename(path)) : null, item: at.get(i) ?? null };
			});
		}
		return player.items.map((item, i) => ({ key: i, name: item.name, kind: item.kind, item: i }));
	});
	const currentRow = $derived(rows.find((r) => r.item === player.index)?.key ?? null);
	const selected = $derived(pick.ordered(rows.map((r) => r.key)));
	$effect(() => {
		const keys = rows.map((r) => r.key);
		untrack(() => pick.keep(keys));
	});

	const queue: QueueContext = {
		get rows() {
			return rows;
		},
		get current() {
			return currentRow;
		},
		pick,
		play: (row) => row.item !== null && player.local(() => (player.go(row.item!), player.play())),
		menu: (row) => queueMenu(row)
	};

	const PANELS: PanelSpec<QueueContext>[] = [
		{ id: 'queue', icon: 'icon-[material-symbols-light--queue-music]', label: m.commands.queue, load: () => import('#lib/panels/QueuePanel.svelte').then((c) => c.default) }
	];
	const openPanel = { get: () => panel, set: (id: string | null) => (panel = id) };

	// --- Changing a playlist ---

	function removeSelected() {
		if (!doc || !editable || !selected.length) return;
		const current = doc;
		const count = selected.length;
		current.remove(selected);
		pick.clear();
		toast(m.player.removed(count), 'success', 8000, { label: m.common.undo, run: () => current.undo() });
	}

	function move(by: -1 | 1) {
		if (!doc || !editable || !selected.length) return;
		pick.set(doc.move(selected, by));
	}

	async function addFiles() {
		if (!doc || !editable) return;
		const current = doc;
		const paths = await chooseFiles({
			mode: 'open',
			multiple: true,
			folder: current.folder,
			accept: [...mediaExtensions('image'), ...mediaExtensions('video'), ...mediaExtensions('audio')],
			title: m.commands.addFilesTitle
		});
		if (!paths?.length || doc !== current) return;
		const after = selected.length ? selected.at(-1)! : null;
		pick.set(current.add(paths, after));
		toast(m.player.added(paths.length), 'success');
	}

	/** “Save as playlist …”: what plays, in the order shown, as a new playlist */
	async function saveAs() {
		if (!source) return;
		const folder = sourceFolder(source.path, source.kind);
		const path = await chooseFile({ mode: 'save', folder, accept: ['.m3u8'], name: `${stem(name) || m.home.newPlaylistName}.m3u8`, title: m.commands.saveAs });
		if (!path) return;
		const target = parent(path);
		let playlist: Playlist;
		if (doc) {
			// Every line kept; places counted from the new file's folder
			const from = doc.folder;
			playlist = {
				...doc.playlist,
				entries: doc.playlist.entries.map((entry) => {
					const at = entryPath(entry.location, from);
					return at ? { ...entry, location: locationOf(at, target) } : entry;
				})
			};
		} else playlist = { ...emptyPlaylist(), entries: player.items.map((item: MediaItem) => entryOf(item.path, target)) };
		try {
			await write(path, writePlaylist(playlist));
			recent.usedFolderOf(path);
			toast(m.player.saved(basename(path)), 'success', 8000, { label: m.player.open, run: () => void play(path) });
		} catch (e) {
			console.error('[media-player] save as', e);
			toast(m.home.failed(filesErrorText(e)), 'error', 8000);
		}
	}

	// --- Commands ---

	const local = (action: () => void) => () => player.local(action);
	const has = () => player.items.length > 0;
	const mm = m.commands;
	const commands = {
		undo: { id: 'undo', label: mm.undo, icon: 'icon-[material-symbols-light--undo]', shortcut: { key: 'z', ctrl: true }, enabled: () => editable && !!doc?.canUndo, run: () => doc?.undo() },
		redo: { id: 'redo', label: mm.redo, icon: 'icon-[material-symbols-light--redo]', shortcut: { key: 'y', ctrl: true }, enabled: () => editable && !!doc?.canRedo, run: () => doc?.redo() },
		newPlaylist: { id: 'newPlaylist', label: mm.newPlaylist, icon: 'icon-[material-symbols-light--playlist-add]', run: () => void createPlaylist() },
		openFolder: { id: 'openFolder', label: mm.openFolder, icon: 'icon-[material-symbols-light--folder-open-outline]', run: () => void openFolder() },
		openFile: { id: 'openFile', label: mm.openFile, icon: 'icon-[material-symbols-light--file-open-outline]', shortcut: { key: 'o', ctrl: true, inText: true }, run: () => void openFile() },
		saveAs: { id: 'saveAs', label: mm.saveAs, tip: mm.saveAsTip, icon: 'icon-[material-symbols-light--save-as-outline]', enabled: () => !!source && has(), run: () => void saveAs() },
		showInFiles: { id: 'showInFiles', label: mm.showInFiles, icon: 'icon-[material-symbols-light--open-in-new]', enabled: () => !!source, run: () => source && navigate(filesUrl(source.path)) },
		share: {
			...shareCommand(() => source?.path),
			run: () => source && openShareDialog(source.kind === 'folder' ? { path: source.path } : { path: source.path, single: true })
		},
		send: sendCommand(() => (source && source.kind !== 'folder' ? source.path : null)),
		playPause: {
			id: 'playPause',
			label: mm.playPause,
			icon: 'icon-[material-symbols-light--play-pause]',
			shortcut: { key: ' ' },
			enabled: has,
			active: () => player.playing,
			run: local(() => player.toggle())
		},
		previous: { id: 'previous', label: mm.previous, icon: 'icon-[material-symbols-light--skip-previous-outline]', shortcut: { key: 'ArrowLeft' }, enabled: has, run: local(() => player.previous()) },
		next: { id: 'next', label: mm.next, icon: 'icon-[material-symbols-light--skip-next-outline]', shortcut: { key: 'ArrowRight' }, enabled: has, run: local(() => player.next()) },
		shuffle: { id: 'shuffle', label: mm.shuffle, icon: 'icon-[material-symbols-light--shuffle]', enabled: has, active: () => player.shuffle, run: local(() => player.setShuffle(!player.shuffle)) },
		repeat: {
			id: 'repeat',
			label: mm.repeat,
			icon: 'icon-[material-symbols-light--repeat]',
			enabled: has,
			active: () => player.repeat !== 'off',
			run: local(() => player.setRepeat(REPEATS[(REPEATS.indexOf(player.repeat) + 1) % REPEATS.length])),
			menu: (): MenuEntry[] => REPEATS.map((mode) => ({ label: mm.repeatModes[mode], checked: player.repeat === mode, run: local(() => player.setRepeat(mode)) }))
		},
		fullscreen: {
			id: 'fullscreen',
			label: mm.fullscreen,
			icon: 'icon-[material-symbols-light--fullscreen]',
			shortcut: { key: 'f' },
			enabled: has,
			active: () => full,
			run: toggleFullscreen
		},
		counter: {
			id: 'counter',
			label: mm.counter,
			tip: mm.counterTip,
			icon: 'icon-[material-symbols-light--123]',
			active: () => counter,
			run: () => storeJson(COUNTER_KEY, (counter = !counter))
		},
		queue: panelCommand(PANELS[0], openPanel),
		addFiles: { id: 'addFiles', label: mm.addFiles, icon: 'icon-[material-symbols-light--library-add-outline]', enabled: () => editable, run: () => void addFiles() },
		remove: { id: 'remove', label: mm.remove, icon: 'icon-[material-symbols-light--playlist-remove]', shortcut: { key: 'Delete' }, enabled: () => editable && selected.length > 0, run: removeSelected },
		moveUp: {
			id: 'moveUp',
			label: mm.moveUp,
			icon: 'icon-[material-symbols-light--arrow-upward]',
			shortcut: { key: 'ArrowUp', alt: true },
			enabled: () => editable && selected.length > 0 && selected[0] > 0,
			run: () => move(-1)
		},
		moveDown: {
			id: 'moveDown',
			label: mm.moveDown,
			icon: 'icon-[material-symbols-light--arrow-downward]',
			shortcut: { key: 'ArrowDown', alt: true },
			enabled: () => editable && selected.length > 0 && selected.at(-1)! < rows.length - 1,
			run: () => move(1)
		},
		selectAll: { id: 'selectAll', label: mm.selectAll, icon: 'icon-[material-symbols-light--select-all]', shortcut: { key: 'a', ctrl: true }, enabled: () => rows.length > 0, run: () => pick.selectAll(rows.map((r) => r.key)) },
		clearSelection: { id: 'clearSelection', label: mm.clearSelection, icon: 'icon-[material-symbols-light--deselect]', enabled: () => selected.length > 0, run: () => pick.clear() }
	} satisfies Record<string, Command>;

	/** Keys without a place in the ribbon: what presentation clickers send */
	const clickerKeys: Command[] = [
		{ id: 'pageUp', label: mm.previous, icon: commands.previous.icon, shortcut: { key: 'PageUp' }, enabled: has, run: local(() => player.previous()) },
		{ id: 'pageDown', label: mm.next, icon: commands.next.icon, shortcut: { key: 'PageDown' }, enabled: has, run: local(() => player.next()) }
	];

	function queueMenu(row: QueueRow): MenuEntry[] {
		const entry = (c: Command): MenuEntry => ({ label: c.label, icon: c.icon, disabled: c.enabled ? !c.enabled() : false, run: () => c.run?.() });
		const playRow: MenuEntry = { label: t.play, icon: 'icon-[material-symbols-light--play-arrow-outline]', disabled: row.item === null, run: () => queue.play(row) };
		if (!doc) return [playRow];
		return [playRow, { separator: true }, entry(commands.moveUp), entry(commands.moveDown), { separator: true }, entry(commands.remove)];
	}

	const g = m.ribbon.groups;
	const tabs: RibbonTab[] = [
		{
			id: 'file',
			label: m.ribbon.tabs.file,
			groups: [
				{ id: 'new', label: g.new, items: [commands.newPlaylist, commands.openFolder, commands.openFile] },
				{ id: 'file', label: g.file, items: [commands.saveAs, commands.showInFiles] },
				{ id: 'share', label: g.share, items: [commands.share, commands.send] }
			]
		},
		{
			id: 'play',
			label: m.ribbon.tabs.play,
			groups: [
				{ id: 'play', label: g.play, items: [commands.previous, commands.playPause, commands.next] },
				{ id: 'order', label: g.order, items: [commands.shuffle, commands.repeat] },
				{ id: 'pictures', label: g.pictures, items: [{ id: 'seconds', label: mm.seconds, custom: secondsField }] }
			]
		},
		{
			id: 'view',
			label: m.ribbon.tabs.view,
			groups: [
				{ id: 'show', label: g.show, items: [commands.fullscreen, commands.counter] },
				{ id: 'panels', label: g.panels, items: [commands.queue] }
			]
		},
		{
			id: 'queue',
			label: m.ribbon.tabs.queue,
			contextual: true,
			visible: () => editable,
			follow: () => selected.length > 0,
			groups: [
				{ id: 'items', label: g.items, items: [commands.addFiles, commands.remove, commands.selectAll, commands.clearSelection] },
				{ id: 'move', label: g.move, items: [commands.moveUp, commands.moveDown] }
			]
		}
	];

	$effect(() => installCommandKeys(() => [...Object.values(commands), ...clickerKeys]));

	// --- Frame ---

	$effect(() => {
		if (!source) return setBrandBar({ crumbs: [{ label: m.player.back, href: resolve('/media-player') }] });
		return setBrandBar({ crumbs: [{ label: name }] });
	});

	$effect(() => setBrandFooter({ status: player.items.length ? footerStatus : null, save: doc?.path ? saveStateOf(doc) : null }));
</script>

<svelte:head>
	{#if source}<title>{name} · {toolName('media-player')}</title>{/if}
</svelte:head>

{#snippet footerStatus()}
	<span class="tabular-nums">{t.counter(player.index + 1, player.items.length)}</span>
	{#if selected.length > 1}<span>{m.player.selected(selected.length)}</span>{/if}
	{#if steered}
		<span class="flex items-center gap-1">
			<span class="icon-[material-symbols-light--settings-remote-outline] size-4" aria-hidden="true"></span>{m.player.steered}
		</span>
	{/if}
{/snippet}

{#snippet secondsField(_size: GroupSize)}
	<div class="w-36" title={mm.secondsTip}>
		<NumberField
			label={mm.seconds}
			value={player.seconds}
			unit="s"
			min={MIN_SECONDS}
			max={MAX_SECONDS}
			oninput={(v) => {
				player.setSeconds(v);
				storeJson(SECONDS_KEY, player.seconds);
			}}
		/>
	</div>
{/snippet}

<div class="flex h-full min-h-0 flex-col">
	<Ribbon {tabs} quick={[commands.undo, commands.redo]} storage="media-player" initial="play" />

	{#if doc?.conflict}
		{@const current = doc}
		<div role="alert" class="alert alert-warning m-2 py-2">
			<span>{m.player.changed(current.name)}</span>
			<div class="flex gap-1">
				<button class="btn btn-sm" onclick={() => location.reload()}>{m.player.reload}</button>
				<button class="btn btn-ghost btn-sm" onclick={() => void current.keepMine()}>{m.player.keepMine}</button>
			</div>
		</div>
	{:else if readOnly}
		<div role="status" class="alert m-2 py-2">
			<span class="icon-[material-symbols-light--lock-outline] size-5" aria-hidden="true"></span>
			<span>{readOnly}</span>
		</div>
	{/if}

	<div class="flex min-h-0 flex-1">
		<PanelRail panels={PANELS} context={queue} bind:open={panel} storage="media-player" initial="queue" />

		<section class="flex min-w-0 flex-1 flex-col">
			{#if error}
				<div class="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
					<p class="max-w-md">{error}</p>
					<div class="flex gap-2">
						{#if access}<button class="btn btn-primary btn-sm" onclick={() => void access?.run()}>{access.label}</button>{/if}
						<a class="btn btn-sm" href={resolve('/media-player')}>{m.player.back}</a>
					</div>
				</div>
			{:else if !source}
				<div class="flex flex-1 items-center justify-center gap-2" role="status">
					<span class="loading loading-spinner"></span><span class="opacity-70">{m.player.loading}</span>
				</div>
			{:else}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div
					bind:this={screen}
					data-player-screen
					class={['relative flex min-h-0 flex-1 flex-col bg-black', full && 'fixed inset-0 z-50', full && idle && 'cursor-none']}
					onpointermove={() => full && wake()}
				>
					<div class="relative min-h-0 flex-1">
						{#if player.items.length}
							<MediaStage {player} dark onclick={stageClick} ondblclick={toggleFullscreen} />
						{:else}
							<p class="flex h-full items-center justify-center p-6 text-center text-white/70">{t.empty}</p>
						{/if}
						{#if full && counter && player.items.length}
							<span class="pointer-events-none absolute right-4 bottom-4 rounded bg-black/40 px-2 py-0.5 text-sm text-white/70 tabular-nums">
								{t.counter(player.index + 1, player.items.length)}
							</span>
						{/if}
						{#if player.askedFullscreen && !full}
							<div class="absolute inset-0 flex items-center justify-center bg-black/60">
								<button class="btn btn-primary btn-lg" onclick={enterFullscreen}>
									<span class="icon-[material-symbols-light--fullscreen] size-8" aria-hidden="true"></span>{t.tapFullscreen}
								</button>
							</div>
						{/if}
					</div>
					<div
						class={[
							full ? 'absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 pt-8 pb-3 transition-opacity duration-300' : 'bg-base-100 border-base-300 border-t px-2 py-1',
							full && idle && 'pointer-events-none opacity-0'
						]}
					>
						<MediaControls {player} dark={full} large={full || coarsePointer.current} compact={narrow.current && !full} act={(a) => player.local(a)} onfullscreen={toggleFullscreen} fullscreen={full} />
					</div>
				</div>
			{/if}
		</section>
	</div>
</div>
