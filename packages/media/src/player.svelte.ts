// A player of pictures, videos and music: the pieces in order, where it stands, playing or not, shuffle and repeat.
// It decides alone; the stage (`MediaStage.svelte`) shows the current piece and reports time and end, keys and
// buttons call its methods, and remote controls on other devices talk to it over links (`protocol.ts`). While a
// remote control is heard it alone steers – as the PDF Editor's slides do (decided by the user): the player's own keys
// and clicks wait (`local`) until it leaves or falls silent. A picture is shown for its seconds, counted here.

import type { FromPlayer, MediaKind, MediaLink, RemoteItem, Repeat, ToPlayer } from './protocol.js';

export type PlayerLink = MediaLink<ToPlayer, FromPlayer>;

export interface MediaItem {
	/** Where it lies in the suite's file system */
	path: string;
	name: string;
	kind: MediaKind;
	/** A picture's own display time (a playlist's `#EXTINF`) */
	seconds?: number;
	size?: number | null;
}

/** A remote control that said nothing for this long counts as gone (it asks every 2 s) */
export const REMOTE_SILENT_MS = 5000;
export const DEFAULT_SECONDS = 5;
export const MIN_SECONDS = 1;
export const MAX_SECONDS = 600;

/** A shuffled order of `count` pieces that starts with `first` */
function shuffled(count: number, first: number, random: () => number): number[] {
	const rest = Array.from({ length: count }, (_, i) => i).filter((i) => i !== first);
	for (let i = rest.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[rest[i], rest[j]] = [rest[j], rest[i]];
	}
	return count ? [first, ...rest] : [];
}

export class Player {
	items = $state.raw<MediaItem[]>([]);
	index = $state(0);
	playing = $state(false);
	/** Seconds into the current piece and its length (a picture's: its display time) */
	time = $state(0);
	duration = $state(0);
	shuffle = $state(false);
	repeat = $state<Repeat>('off');
	/** Display time of pictures without their own */
	seconds = $state(DEFAULT_SECONDS);
	fullscreen = $state(false);
	/** A remote control asked for full screen: the player shows a button for it (the browser needs a click) */
	askedFullscreen = $state(false);
	/** The current piece can't be played by this browser */
	failed = $state(false);
	/** Volume (0–1) and muting of videos and music */
	volume = $state(1);
	muted = $state(false);
	/** Which list the remote controls know (a new one with every new list) */
	list = crypto.randomUUID();
	/** Tells this player from one started before it (a reload) */
	readonly run = crypto.randomUUID();
	/** The folder remote controls resolve paths in (the live session's), null: none offered */
	base: string | null = null;
	/** The media element of the current video or music (set by the stage) */
	media: HTMLMediaElement | null = null;
	/** The page wants full screen (a remote control asked, the player's own button) */
	onfullscreen: ((on: boolean) => void) | null = null;
	private order: number[] = [];
	private readonly links = new Map<PlayerLink, () => void>();
	private remoteHeard = 0;
	private timer: ReturnType<typeof setInterval> | null = null;
	private ticked = 0;

	constructor(
		private readonly now: () => number = () => performance.now(),
		private readonly random: () => number = Math.random
	) {}

	get current(): MediaItem | null {
		return this.items[this.index] ?? null;
	}

	/** Seconds the current picture is shown */
	pictureSeconds(item: MediaItem | null = this.current): number {
		return item?.seconds && item.seconds > 0 ? item.seconds : this.seconds;
	}

	/** Takes another list. `start`: the piece to stand on; `keep`: the piece playing now stays where it is in the new
	 * list (the source changed while playing) */
	load(items: MediaItem[], start = 0, { keep = false } = {}) {
		const playingPath = keep ? this.current?.path : undefined;
		this.items = items;
		this.list = crypto.randomUUID();
		const kept = playingPath ? items.findIndex((i) => i.path === playingPath) : -1;
		if (kept >= 0) this.index = kept;
		else this.place(Math.min(Math.max(0, start), Math.max(0, items.length - 1)));
		this.order = this.shuffle ? shuffled(items.length, this.index, this.random) : [];
		this.sendItems();
		this.broadcast();
	}

	// --- Steering ---

	go(index: number) {
		if (!this.items.length) return;
		this.place(Math.min(Math.max(0, index), this.items.length - 1));
		this.broadcast();
	}

	/** The piece after (in the shuffled order with shuffle on), the first again with “repeat all”; null at the end */
	nextIndex(): number | null {
		if (!this.items.length) return null;
		const order = this.shuffle ? this.order : null;
		const at = order ? order.indexOf(this.index) : this.index;
		const count = this.items.length;
		if (at + 1 < count) return order ? order[at + 1] : at + 1;
		return this.repeat === 'all' ? (order ? order[0] : 0) : null;
	}

	previousIndex(): number | null {
		if (!this.items.length) return null;
		const order = this.shuffle ? this.order : null;
		const at = order ? order.indexOf(this.index) : this.index;
		if (at > 0) return order ? order[at - 1] : at - 1;
		return this.repeat === 'all' ? (order ? order.at(-1)! : this.items.length - 1) : null;
	}

	next() {
		const next = this.nextIndex();
		if (next !== null) this.go(next);
	}

	/** Back to the start of the piece when it has played a while, else the piece before */
	previous() {
		if (this.time > 3 && this.current?.kind !== 'image') return this.seek(0);
		const previous = this.previousIndex();
		if (previous !== null) this.go(previous);
	}

	play() {
		if (!this.current) return;
		this.playing = true;
		this.drive();
		this.broadcast();
	}

	pause() {
		this.playing = false;
		this.drive();
		this.broadcast();
	}

	toggle() {
		if (this.playing) this.pause();
		else this.play();
	}

	seek(time: number) {
		const to = Math.min(Math.max(0, time), this.duration || time);
		this.time = to;
		if (this.media && this.current?.kind !== 'image') this.media.currentTime = to;
		this.broadcast();
	}

	setShuffle(on: boolean) {
		this.shuffle = on;
		this.order = on ? shuffled(this.items.length, this.index, this.random) : [];
		this.broadcast();
	}

	setRepeat(mode: Repeat) {
		this.repeat = mode;
		this.broadcast();
	}

	setSeconds(seconds: number) {
		this.seconds = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, seconds));
		if (this.current?.kind === 'image') this.duration = this.pictureSeconds();
	}

	setFullscreen(on: boolean) {
		if (on) this.askedFullscreen = false;
		if (this.fullscreen === on) return;
		this.fullscreen = on;
		this.broadcast();
	}

	// --- What the stage reports ---

	/** Time and length of the video or music playing */
	timed(time: number, duration: number) {
		this.time = time;
		if (Number.isFinite(duration)) this.duration = duration;
	}

	/** The piece came to its end */
	ended() {
		if (this.repeat === 'one') {
			this.seek(0);
			this.drive();
			return;
		}
		const next = this.nextIndex();
		if (next === null) {
			this.playing = false;
			this.drive();
			this.broadcast();
		} else this.go(next);
	}

	/** The browser couldn't play the current piece: it says so, and after a moment the next one comes */
	unplayable() {
		this.failed = true;
	}

	/** The browser refused to start playing (no click on the page yet): the button shows play again */
	refused() {
		this.playing = false;
		this.drive();
		this.broadcast();
	}

	private place(index: number) {
		this.index = index;
		this.time = 0;
		this.failed = false;
		const item = this.items[index];
		this.duration = item?.kind === 'image' ? this.pictureSeconds(item) : 0;
		this.drive();
	}

	/** Counts a picture's time while playing (videos and music count by their element) */
	private drive() {
		const counting = this.playing && this.current?.kind === 'image';
		if (counting && !this.timer) {
			this.ticked = this.now();
			this.timer = setInterval(() => this.tick(), 100);
		} else if (!counting && this.timer) {
			clearInterval(this.timer);
			this.timer = null;
		}
	}

	private tick() {
		const now = this.now();
		this.time += (now - this.ticked) / 1000;
		this.ticked = now;
		if (this.time >= this.duration) {
			this.time = this.duration;
			this.ended();
		}
	}

	// --- Remote controls ---

	/** A remote control is connected: it steers, the player's own keys and clicks wait */
	get controlled(): boolean {
		return this.remoteHeard > 0 && this.now() - this.remoteHeard < REMOTE_SILENT_MS;
	}

	/** Runs what a key or click on the player itself asks for – unless a remote control steers */
	local(action: () => void) {
		if (!this.controlled) action();
	}

	/** Hears a remote control on `link` and tells it list and state right away */
	attach(link: PlayerLink): () => void {
		const off = link.onMessage((message) => {
			this.remoteHeard = message.t === 'bye' ? 0 : this.now();
			this.hear(message);
		});
		this.links.set(link, off);
		link.send(this.itemsMessage());
		link.send(this.message());
		return () => {
			off();
			this.links.delete(link);
		};
	}

	private hear(message: ToPlayer) {
		switch (message.t) {
			case 'hello':
				for (const link of this.links.keys()) link.send(this.itemsMessage());
				return this.broadcast();
			case 'go':
				return this.go(message.index);
			case 'next':
				return this.next();
			case 'previous':
				return this.previous();
			case 'play':
				return message.on ? this.play() : this.pause();
			case 'seek':
				return this.seek(message.time);
			case 'shuffle':
				return this.setShuffle(message.on);
			case 'repeat':
				return this.setRepeat(message.mode);
			case 'fullscreen':
				if (message.on && !this.fullscreen) this.askedFullscreen = true;
				else if (!message.on) this.onfullscreen?.(false);
				return this.broadcast();
			case 'bye':
				return;
		}
	}

	/** Tells every control that the player is gone (the page goes) */
	leave() {
		for (const [link, off] of this.links) {
			link.send({ t: 'gone' });
			off();
		}
		this.links.clear();
		this.remoteHeard = 0;
		this.playing = false;
		this.drive();
	}

	private remoteItems(): RemoteItem[] {
		const base = this.base;
		const prefix = base === '/' ? '/' : `${base}/`;
		return this.items.map((i) => ({
			name: i.name,
			kind: i.kind,
			path: base !== null && i.path.startsWith(prefix) ? i.path.slice(prefix.length) : null,
			size: i.size ?? null
		}));
	}

	private itemsMessage(): FromPlayer {
		return { t: 'items', list: this.list, items: this.remoteItems() };
	}

	private message(): FromPlayer {
		return {
			t: 'state',
			list: this.list,
			index: this.index,
			next: this.nextIndex(),
			playing: this.playing,
			time: this.time,
			duration: this.duration,
			shuffle: this.shuffle,
			repeat: this.repeat,
			fullscreen: this.fullscreen,
			askedFullscreen: this.askedFullscreen,
			run: this.run
		};
	}

	private sendItems() {
		if (!this.links.size) return;
		const message = this.itemsMessage();
		for (const link of this.links.keys()) link.send(message);
	}

	private broadcast() {
		if (!this.links.size) return;
		const message = this.message();
		for (const link of this.links.keys()) link.send(message);
	}
}
