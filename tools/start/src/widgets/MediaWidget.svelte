<script lang="ts">
	// Pictures, videos and music of a folder, a playlist or a single file (alone – the Media Player adds its folder's
	// pieces, a widget doesn't). Pictures only: a slideshow that starts by itself; videos and music wait for a tap.
	// It repeats the whole list (a single file over and over). “Picture” shows the piece with its controls,
	// “Compact” only its name and the controls (music). Playing ends with the page, as in the Media Player.
	import { untrack } from 'svelte';
	import { FilesError, watchSettled } from '@in-browser/files/fs.js';
	import { basename, parent } from '@in-browser/files/path.js';
	import MediaControls from '@in-browser/media/MediaControls.svelte';
	import MediaStage from '@in-browser/media/MediaStage.svelte';
	import { DEFAULT_SECONDS, MAX_SECONDS, MIN_SECONDS, Player } from '@in-browser/media/player.svelte.js';
	import { concerns, fileItems, folderItems, playlistItems, readPlaylist, sourceKind, type SourceKind } from '@in-browser/media/sources.js';
	import { m } from '#lib/i18n/index.js';
	import { titleClass, viewOf, type WidgetProps } from './index.js';

	let { widget }: WidgetProps = $props();
	const path = $derived(typeof widget.config.path === 'string' && widget.config.path.startsWith('/') ? widget.config.path : null);
	const seconds = $derived(typeof widget.config.seconds === 'number' ? Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, widget.config.seconds)) : DEFAULT_SECONDS);
	const compact = $derived(viewOf(widget) === 'compact');

	const player = new Player();
	player.repeat = 'all';
	let status = $state<'loading' | 'ready' | 'missing'>('loading');
	let box = $state<HTMLElement>();
	/** A slideshow of pictures only: it starts by itself */
	let slideshow = $state(false);

	$effect(() => player.setSeconds(seconds));

	$effect(() => {
		const source = path;
		if (!source) {
			status = 'missing';
			return;
		}
		let gone = false;
		let kind: SourceKind | null = null;
		const read = async (keep: boolean) => {
			try {
				kind ??= await sourceKind(source);
				if (!kind) throw new FilesError('notFound', source);
				const items =
					kind === 'folder' ? await folderItems(source) : kind === 'playlist' ? await playlistItems(parent(source), await readPlaylist(source)) : (await fileItems(source, false)).items;
				if (gone) return;
				untrack(() => {
					player.load(items, keep ? player.index : 0, { keep });
					slideshow = items.length > 0 && items.every((i) => i.kind === 'image');
					if (!keep && slideshow) player.play();
					status = 'ready';
				});
			} catch (e) {
				if (gone) return;
				if (!(e instanceof FilesError && e.code === 'notFound')) console.warn('[start] media', e);
				status = 'missing';
			}
		};
		untrack(() => {
			status = 'loading';
			void read(false);
		});
		const stop = watchSettled((paths) => !!kind && concerns(paths, source, kind), 500, () => void read(true));
		return () => {
			gone = true;
			stop();
			untrack(() => player.pause());
		};
	});

	$effect(() => {
		const changed = () => player.setFullscreen(!!box && document.fullscreenElement === box);
		document.addEventListener('fullscreenchange', changed);
		return () => document.removeEventListener('fullscreenchange', changed);
	});

	function toggleFullscreen() {
		if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
		else if (box?.requestFullscreen && document.fullscreenEnabled) void box.requestFullscreen().catch(() => {});
	}

	$effect(() => () => player.leave());
</script>

{#if status === 'loading'}
	<span class="loading loading-spinner loading-sm"></span>
{:else if status === 'missing'}
	<p class="text-sm opacity-70">{path ? m.media.missing : m.media.notSet}</p>
{:else if !player.items.length}
	<p class="text-sm opacity-70">{m.media.empty}</p>
{:else}
	<div bind:this={box} class={['flex min-h-0 flex-1 flex-col gap-1', player.fullscreen && 'bg-black p-2']}>
		{#if compact && !player.fullscreen}
			<p class={['text-sm', titleClass(widget, 'truncate')]} title={player.current?.name}>{player.current?.name ?? basename(path ?? '')}</p>
		{/if}
		<!-- Compact: the stage stays (it plays the sound) but takes no room -->
		<div class={compact && !player.fullscreen ? 'h-0 overflow-hidden' : 'rounded-box relative min-h-32 flex-1 overflow-hidden'}>
			<div class="absolute inset-0">
				<MediaStage {player} dark={player.fullscreen} muted={slideshow} ondblclick={toggleFullscreen} />
			</div>
		</div>
		<MediaControls {player} dark={player.fullscreen} onfullscreen={compact ? undefined : toggleFullscreen} fullscreen={player.fullscreen} />
	</div>
{/if}
