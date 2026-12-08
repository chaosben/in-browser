import { SvelteMap } from 'svelte/reactivity';
import { readStored, writeStored } from '@in-browser/brand/storage.js';
import { FilesError, list, readText as readFile, remove, watch, write } from '@in-browser/files/fs.js';
import { isReadBy, parseRead, pruneRead, READ, readText, type ReadEntries } from './types.js';

// Feed entries read, on every device (decided by the user): each browser writes only its own file
// `/.apps/start/read/<reader>.json` (one writer per file, so nothing is lost when two devices read one after the
// other), and an entry counts as read when any of the files names it. Each reader prunes its own file of entries the
// feed no longer has.

const READER_KEY = 'start:reader';

function readerId(): string {
	let id = readStored(READER_KEY);
	if (!id || !/^[a-z0-9]{8,32}$/.test(id)) {
		id = crypto.randomUUID().replaceAll('-', '').slice(0, 16);
		writeStored(READER_KEY, id);
	}
	return id;
}

class ReadState {
	/** Every reader's entries (reader id → entries) */
	readonly readers = new SvelteMap<string, ReadEntries>();
	private me = '';
	private timer: ReturnType<typeof setTimeout> | undefined;

	private get path() {
		return `${READ}/${this.me}.json`;
	}

	open(): () => void {
		this.me = readerId();
		void this.loadAll();
		const stop = watch((paths) => {
			if (paths.some((p) => p === READ || p.startsWith(READ + '/') || p === '/.apps/start')) void this.loadAll();
		});
		return () => {
			stop();
			this.flush();
		};
	}

	private async loadAll() {
		let names: string[] = [];
		try {
			names = (await list(READ)).map((e) => e.name).filter((n) => /^[a-z0-9]{8,32}\.json$/.test(n));
		} catch (e) {
			if (!(e instanceof FilesError && e.code === 'notFound')) console.warn('[start] read', e);
		}
		const ids = names.map((n) => n.slice(0, -5));
		for (const id of [...this.readers.keys()]) if (!ids.includes(id) && !(id === this.me && this.timer)) this.readers.delete(id);
		await Promise.all(
			ids.map(async (id) => {
				// Our own changes waiting to be written stay
				if (id === this.me && this.timer) return;
				const text = await readFile(`${READ}/${id}.json`).catch(() => null);
				this.readers.set(id, parseRead(text));
			})
		);
	}

	isRead(feed: string, entry: string): boolean {
		return isReadBy(this.readers.values(), feed, entry);
	}

	private get mine(): ReadEntries {
		return this.readers.get(this.me) ?? {};
	}

	private set mine(read: ReadEntries) {
		this.readers.set(this.me, read);
		clearTimeout(this.timer);
		this.timer = setTimeout(() => this.flush(), 1000);
	}

	markRead(feed: string, entries: readonly string[]) {
		const own = this.mine[feed] ?? [];
		const added = entries.filter((e) => !own.includes(e));
		if (added.length) this.mine = { ...this.mine, [feed]: [...own, ...added] };
	}

	/** This reader's entries of a feed (to put back, “Undo”) */
	own(feed: string): string[] {
		return [...(this.mine[feed] ?? [])];
	}

	setOwn(feed: string, entries: readonly string[]) {
		const next = { ...this.mine };
		if (entries.length) next[feed] = [...entries];
		else delete next[feed];
		this.mine = next;
	}

	/** The feed has these entries now: the others go from this reader's file */
	prune(feed: string, current: readonly string[]) {
		const own = this.mine[feed];
		if (!own || own.every((id) => current.includes(id))) return;
		this.mine = pruneRead(this.mine, feed, current);
	}

	private flush() {
		if (!this.timer || !this.me) return;
		clearTimeout(this.timer);
		this.timer = undefined;
		const read = this.mine;
		const step = Object.keys(read).length ? write(this.path, readText(read)) : remove(this.path);
		step.catch((e: unknown) => console.warn('[start] read', e));
	}
}

export const readState = new ReadState();
