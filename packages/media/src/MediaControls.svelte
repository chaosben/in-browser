<script lang="ts">
	// The controls of a player, the same in the Media Player and the Start Page's widget: previous, play/pause, next,
	// the position (a picture's time too), the time, shuffle, repeat, volume and full screen. Fixed places: what
	// doesn't apply now is disabled, never hidden. They are laid out by their own width, not the window's (a widget can
	// be narrow in a wide window): one row of buttons with play in the middle, two rows where they don't fit. `compact` leaves out the second row (a small widget). Buttons go
	// through `act`, so the page can let a remote control lead (`Player.local`).
	import type { Snippet } from 'svelte';
	import type { Player } from './player.svelte.js';
	import { REPEATS } from './protocol.js';
	import { clock, mediaMessages } from './i18n/index.svelte.js';

	interface Props {
		player: Player;
		compact?: boolean;
		/** Dark over a picture (full screen) */
		dark?: boolean;
		/** Larger buttons (touch, full screen) */
		large?: boolean;
		/** Runs a button's action (default: at once) */
		act?: (action: () => void) => void;
		/** Full screen on or off; without it no button for it */
		onfullscreen?: () => void;
		fullscreen?: boolean;
		/** More at the right end (the tool's) */
		extra?: Snippet;
	}

	let { player, compact = false, dark = false, large = false, act = (a) => a(), onfullscreen, fullscreen = false, extra }: Props = $props();
	const t = $derived(mediaMessages());
	const has = $derived(player.items.length > 0);
	const btn = $derived(['btn btn-ghost btn-square', large ? 'btn-md' : 'btn-sm', dark && 'text-white hover:bg-white/20']);
	/** A switch that is on; over a dark picture the theme's own tint would hide its white symbol */
	const pressed = $derived(dark ? 'bg-white/25' : 'btn-active');
	const isImage = $derived(player.current?.kind === 'image');

	function nextRepeat() {
		act(() => player.setRepeat(REPEATS[(REPEATS.indexOf(player.repeat) + 1) % REPEATS.length]));
	}
</script>

<div class={['@container flex w-full min-w-0 flex-col gap-1', dark && 'text-white']}>
	<div class="flex items-center gap-2 px-1">
		<span class="min-w-7 shrink-0 text-right text-xs tabular-nums opacity-80">{clock(player.time)}</span>
		<input
			type="range"
			class={['range range-xs text-playhead min-w-0 flex-1', dark && '[--range-bg:rgb(255_255_255/0.3)]']}
			min="0"
			max={Math.max(player.duration, 0.01)}
			step="0.1"
			value={player.time}
			disabled={!has || !player.duration}
			aria-label={t.position}
			oninput={(e) => act(() => player.seek(Number(e.currentTarget.value)))}
		/>
		<span class="min-w-7 shrink-0 text-xs tabular-nums opacity-80">{clock(player.duration)}</span>
	</div>
	<!-- One row where the seven buttons fit: 32 px each with a mouse, 40 px under a finger -->
	<div class="grid grid-cols-2 items-center @2xs:grid-cols-[1fr_auto_1fr] pointer-fine:@3xs:grid-cols-[1fr_auto_1fr]">
		<div class="flex items-center @sm:gap-1">
			{#if !compact}
				<button type="button" class={[btn, player.shuffle && pressed]} aria-pressed={player.shuffle} title={t.shuffle} aria-label={t.shuffle} disabled={!has} onclick={() => act(() => player.setShuffle(!player.shuffle))}>
					<span class="icon-[material-symbols-light--shuffle] size-5" aria-hidden="true"></span>
				</button>
				<button type="button" class={[btn, player.repeat !== 'off' && pressed]} aria-pressed={player.repeat !== 'off'} title={t.repeat[player.repeat]} aria-label={t.repeat[player.repeat]} disabled={!has} onclick={nextRepeat}>
					{#if player.repeat === 'one'}
						<span class="icon-[material-symbols-light--repeat-one] size-5" aria-hidden="true"></span>
					{:else}
						<span class="icon-[material-symbols-light--repeat] size-5" aria-hidden="true"></span>
					{/if}
				</button>
			{/if}
		</div>
		<div class="col-span-2 row-start-1 flex items-center justify-center @2xs:col-[2] @sm:gap-1 pointer-fine:@3xs:col-[2]">
			<button type="button" class={btn} title={t.previous} aria-label={t.previous} disabled={!has} onclick={() => act(() => player.previous())}>
				<span class="icon-[material-symbols-light--skip-previous] size-6" aria-hidden="true"></span>
			</button>
			<button type="button" class={[btn, 'btn-circle']} title={player.playing ? t.pause : t.play} aria-label={player.playing ? t.pause : t.play} disabled={!has} onclick={() => act(() => player.toggle())}>
				{#if player.playing}
					<span class="icon-[material-symbols-light--pause] size-7" aria-hidden="true"></span>
				{:else}
					<span class="icon-[material-symbols-light--play-arrow] size-7" aria-hidden="true"></span>
				{/if}
			</button>
			<button type="button" class={btn} title={t.next} aria-label={t.next} disabled={!has} onclick={() => act(() => player.next())}>
				<span class="icon-[material-symbols-light--skip-next] size-6" aria-hidden="true"></span>
			</button>
		</div>
		<div class="flex items-center justify-end @sm:gap-1">
			{#if !compact}
				<button type="button" class={btn} title={player.muted ? t.unmute : t.mute} aria-label={player.muted ? t.unmute : t.mute} disabled={isImage} onclick={() => (player.muted = !player.muted)}>
					{#if player.muted}
						<span class="icon-[material-symbols-light--volume-off-outline] size-5" aria-hidden="true"></span>
					{:else}
						<span class="icon-[material-symbols-light--volume-up-outline] size-5" aria-hidden="true"></span>
					{/if}
				</button>
				<input
					type="range"
					class={['range range-xs hidden w-20 @md:block', dark && 'text-white [--range-bg:rgb(255_255_255/0.3)]']}
					min="0"
					max="1"
					step="0.05"
					value={player.volume}
					disabled={isImage}
					aria-label={t.volume}
					oninput={(e) => {
						player.volume = Number(e.currentTarget.value);
						player.muted = false;
					}}
				/>
			{/if}
			{#if onfullscreen}
				<button type="button" class={btn} title={fullscreen ? t.exitFullscreen : t.fullscreen} aria-label={fullscreen ? t.exitFullscreen : t.fullscreen} onclick={onfullscreen}>
					{#if fullscreen}
						<span class="icon-[material-symbols-light--fullscreen-exit] size-5" aria-hidden="true"></span>
					{:else}
						<span class="icon-[material-symbols-light--fullscreen] size-5" aria-hidden="true"></span>
					{/if}
				</button>
			{/if}
			{@render extra?.()}
		</div>
	</div>
</div>
