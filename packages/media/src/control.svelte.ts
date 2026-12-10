// A remote control's side of a player (a phone or tablet): it sends where to go – always a place – and shows the
// player's list and state as it answers. A change shows at once (`pending`) until the next state confirms it; a player
// that stops answering shows as not connected. The time runs on here from when the state was heard (clocks of
// devices differ, so the player's own clock is never used).

import type { FromPlayer, MediaLink, RemoteItem, Repeat, ToPlayer } from './protocol.js';

export type ControlLink = MediaLink<FromPlayer, ToPlayer>;
type PlayerState = Extract<FromPlayer, { t: 'state' }>;

/** Asking the player this often how it stands */
const HEARTBEAT_MS = 2000;
/** Without an answer for this long the player counts as gone */
const SILENT_MS = 5000;

export class MediaControl {
	items = $state.raw<RemoteItem[]>([]);
	/** The player's state as it last said it */
	player = $state.raw<PlayerState | null>(null);
	/** A place sent and not confirmed yet */
	pending = $state<number | null>(null);
	connected = $state(false);
	gone = $state(false);
	/** When the state was heard (`performance.now()`), for the time running on */
	heardAt = $state(0);
	private list = '';
	private lastHeard = 0;
	private readonly timer: ReturnType<typeof setInterval>;
	private readonly off: () => void;

	constructor(private readonly link: ControlLink) {
		this.off = link.onMessage((message) => this.hear(message));
		link.send({ t: 'hello' });
		this.timer = setInterval(() => {
			link.send({ t: 'hello' });
			if (this.connected && performance.now() - this.lastHeard > SILENT_MS) this.connected = false;
		}, HEARTBEAT_MS);
	}

	/** The piece shown as current: the place sent, else the player's */
	get index(): number {
		return this.pending ?? this.player?.index ?? 0;
	}

	/** Seconds into the current piece now */
	timeAt(now: number): number {
		const p = this.player;
		if (!p) return 0;
		const time = p.playing ? p.time + (now - this.heardAt) / 1000 : p.time;
		return p.duration ? Math.min(time, p.duration) : time;
	}

	private hear(message: FromPlayer) {
		if (message.t === 'gone') {
			this.gone = true;
			this.connected = false;
			return;
		}
		this.lastHeard = performance.now();
		this.connected = true;
		this.gone = false;
		if (message.t === 'items') {
			this.list = message.list;
			this.items = message.items;
			return;
		}
		// A state of a list not known yet: ask for it
		if (message.list !== this.list) this.link.send({ t: 'hello' });
		this.player = message;
		this.heardAt = performance.now();
		this.pending = null;
	}

	go(index: number) {
		if (index < 0 || index >= this.items.length) return;
		this.pending = index;
		this.link.send({ t: 'go', index });
	}

	/** The piece after, as the player counts it (shuffled, repeated); shown at once where the control knows it */
	next() {
		const p = this.player;
		if (p && p.next !== null && this.pending === null) this.pending = p.next;
		this.link.send({ t: 'next' });
	}

	previous() {
		this.link.send({ t: 'previous' });
	}

	play(on: boolean) {
		this.link.send({ t: 'play', on });
	}

	seek(time: number) {
		this.link.send({ t: 'seek', time });
	}

	shuffle(on: boolean) {
		this.link.send({ t: 'shuffle', on });
	}

	repeat(mode: Repeat) {
		this.link.send({ t: 'repeat', mode });
	}

	fullscreen(on: boolean) {
		this.link.send({ t: 'fullscreen', on });
	}

	/** The control leaves: the player takes its own keys again at once */
	leave() {
		this.link.send({ t: 'bye' });
	}

	destroy() {
		clearInterval(this.timer);
		this.off();
	}
}
