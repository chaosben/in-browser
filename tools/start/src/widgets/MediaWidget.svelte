<script lang="ts">
	// Pictures, videos and music of a folder, a playlist or a single file (alone – the Media Player adds its folder's
	// pieces, a widget doesn't). Pictures only: a slideshow that starts by itself; videos and music wait for a tap.
	// It repeats the whole list (a single file over and over). “Picture” fills the widget with the piece, its controls
	// over the lower edge while they are needed; music shows its symbol, name and controls instead. “Compact” is only
	// the name and the controls. Playing ends with the page, as in the Media Player.
	import { untrack } from 'svelte';
	import { FilesError, watchSettled } from '@in-browser/files/fs.js';
	import { parent } from '@in-browser/files/path.js';
	import MediaControls from '@in-browser/media/MediaControls.svelte';
	import MediaStage from '@in-browser/media/MediaStage.svelte';
	import { DEFAULT_SECONDS, MAX_SECONDS, MIN_SECONDS, Player } from '@in-browser/media/player.svelte.js';
	import { concerns, fileItems, folderItems, playlistItems, readPlaylist, sourceKind, type SourceKind } from '@in-browser/media/sources.js';
	import { mediaMessages } from '@in-browser/media/i18n/index.svelte.js';
	import { m } from '#lib/i18n/index.js';
	import { CARD, titleClass, viewOf, type WidgetProps } from './index.js';

	let { widget, density }: WidgetProps = $props();
	const path = $derived(typeof widget.config.path === 'string' && widget.config.path.startsWith('/') ? widget.config.path : null);
	const seconds = $derived(typeof widget.config.seconds === 'number' ? Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, widget.config.seconds)) : DEFAULT_SECONDS);
	const compact = $derived(viewOf(widget) === 'compact');

	const t = $derived(mediaMessages());
	const pad = $derived(CARD[density].body);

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

	/** The stage is seen: a picture or video, and everything in full screen. Else it only plays the sound */
	const staged = $derived(player.fullscreen || (!compact && player.current?.kind !== 'audio'));
	const onlyMusic = $derived(player.items.every((i) => i.kind === 'audio'));

	// --- The controls over a picture: while paused, a moment after the mouse moved or a tap, with the keyboard in them ---

	const MOUSE_MS = 2000;
	const TOUCH_MS = 3000;
	let awake = $state(false);
	let bar = $state<HTMLElement>();
	/** What pressed last (a click doesn't say so in every browser) */
	let pointer = 'mouse';
	let timer: ReturnType<typeof setTimeout> | undefined;
	const shown = $derived(!player.playing || awake);

	function wake(ms: number | null) {
		clearTimeout(timer);
		awake = true;
		if (ms !== null) timer = setTimeout(() => (awake = false), ms);
	}
	function sleep() {
		clearTimeout(timer);
		awake = false;
	}
	$effect(() => () => clearTimeout(timer));

	function moved(e: PointerEvent) {
		const inBar = !!bar?.contains(e.target as Node);
		if (e.pointerType === 'mouse') wake(inBar ? null : MOUSE_MS);
		else if (inBar) wake(TOUCH_MS);
	}

	function tapped() {
		if (pointer === 'mouse') return;
		if (awake) sleep();
		else wake(TOUCH_MS);
	}
</script>

{#if status === 'loading'}
	<div class={['pt-1', pad]}><span class="loading loading-spinner loading-sm"></span></div>
{:else if status === 'missing'}
	<p class={['pt-1 text-sm opacity-70', pad]}>{path ? m.media.missing : m.media.notSet}</p>
{:else if !player.items.length}
	<p class={['pt-1 text-sm opacity-70', pad]}>{m.media.empty}</p>
{:else}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={box}
		class={[
			'relative flex flex-1 flex-col',
			staged ? 'rounded-b-box min-h-32 justify-end overflow-hidden' : ['gap-2 pt-1', pad, !compact && (onlyMusic ? 'justify-center' : 'justify-end')],
			player.fullscreen && !shown && 'cursor-none'
		]}
		onpointerdown={(e) => {
			pointer = e.pointerType;
			moved(e);
		}}
		onpointermove={moved}
		onpointerleave={(e) => e.pointerType === 'mouse' && sleep()}
	>
		<!-- Always the same stage, also unseen: another one would cut the sound. `absolute` in both cases, so it lies
		     in this box and never over the card -->
		<div class={['absolute', staged ? 'inset-0' : 'pointer-events-none top-0 left-0 size-px overflow-hidden opacity-0']} aria-hidden={!staged}>
			<MediaStage {player} dark={player.fullscreen} muted={slideshow} bare={!player.fullscreen} onclick={tapped} ondblclick={toggleFullscreen} />
		</div>
		{#if !staged && player.current}
			<div class="flex min-w-0 items-center gap-3">
				{#if !compact}
					<span class="bg-base-200 rounded-field flex size-12 shrink-0 items-center justify-center" aria-hidden="true">
						<span class="icon-[material-symbols-light--music-note] size-8 opacity-70"></span>
					</span>
				{/if}
				<div class="min-w-0 flex-1">
					{#if player.failed}
						<p role="status" class="text-sm wrap-break-word">{t.cannotPlay(player.current.name)}</p>
					{:else}
						<p data-media-title class={['text-sm', !compact && 'font-medium', titleClass(widget, 'truncate')]} title={player.current.name}>{player.current.name}</p>
					{/if}
					{#if !compact && player.items.length > 1}
						<p class="text-xs tabular-nums opacity-70">{t.counter(player.index + 1, player.items.length)}</p>
					{/if}
				</div>
			</div>
		{/if}
		<!-- Only the controls themselves take the pointer: the shade above them belongs to the picture -->
		<div
			data-media-controls
			class={staged
				? [
						'pointer-events-none relative bg-linear-to-t from-black/80 to-transparent pt-6 transition-opacity duration-300 has-[:focus-visible]:opacity-100 motion-reduce:transition-none',
						pad,
						!shown && 'opacity-0'
					]
				: undefined}
		>
			<div bind:this={bar} class={!staged || shown ? 'pointer-events-auto' : undefined}>
				<MediaControls {player} dark={staged} onfullscreen={compact ? undefined : toggleFullscreen} fullscreen={player.fullscreen} />
			</div>
		</div>
	</div>
{/if}
