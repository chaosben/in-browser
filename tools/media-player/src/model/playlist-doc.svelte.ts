// The list that plays: a playlist file – its lines as read (what the player doesn't understand stays as it is), every
// change an undo step, saved 1.5 s after a change (right away when the page is hidden or left) – only while the file
// is still the one read; otherwise `conflict` pauses saving until the user chooses. Or the pieces of a folder or a
// file's folder (`draft`): changed the same way, for this playing only – nothing is written, the files stay as they
// are; “Save as playlist …” keeps it (decided by the user, 2026-12-10: the list should be workable whatever is open).

import { reportSaveFailure } from '@in-browser/files/documents.js';
import { stat, write } from '@in-browser/files/fs.js';
import { basename, parent } from '@in-browser/files/path.js';
import { emptyPlaylist, entryOf, writePlaylist, type Playlist } from '@in-browser/media/playlist.js';
import { readPlaylist } from '@in-browser/media/sources.js';

const SAVE_AFTER = 1500;
const HISTORY = 100;

type Stamp = { size: number; modified: number | null };

export class PlaylistDoc {
	/** The playlist file; null: a folder's pieces, kept nowhere */
	readonly path: string | null;
	readonly name: string;
	/** Where its relative places start */
	readonly folder: string;
	playlist = $state.raw<Playlist>(null!);
	dirty = $state(false);
	saving = $state(false);
	saveError = $state<string | null>(null);
	conflict = $state<'changed' | null>(null);
	private undoStack = $state.raw<Playlist[]>([]);
	private redoStack = $state.raw<Playlist[]>([]);
	private stamp: Stamp;
	private timer: ReturnType<typeof setTimeout> | null = null;
	private pending: Promise<void> | null = null;

	private constructor(path: string | null, folder: string, playlist: Playlist, stamp: Stamp) {
		this.path = path;
		this.name = path ? basename(path) : basename(folder);
		this.folder = folder;
		this.playlist = playlist;
		this.stamp = stamp;
	}

	/** The pieces of a folder as a list to change for this playing */
	static draft(folder: string, paths: string[]): PlaylistDoc {
		return new PlaylistDoc(null, folder, { ...emptyPlaylist(), entries: paths.map((p) => entryOf(p, folder)) }, { size: 0, modified: null });
	}

	/** Changed since it was made (a draft then keeps its own order instead of the folder's) */
	get edited() {
		return this.undoStack.length > 0 || this.redoStack.length > 0;
	}

	static async open(path: string): Promise<PlaylistDoc> {
		const entry = await stat(path);
		const playlist = await readPlaylist(path);
		return new PlaylistDoc(path, parent(path), playlist, { size: entry?.size ?? 0, modified: entry?.modified ?? null });
	}

	get canUndo() {
		return this.undoStack.length > 0;
	}

	get canRedo() {
		return this.redoStack.length > 0;
	}

	private change(entries: Playlist['entries']) {
		this.undoStack = [...this.undoStack.slice(-HISTORY + 1), this.playlist];
		this.redoStack = [];
		this.set({ ...this.playlist, entries });
	}

	/** Takes out the entries at `indices` */
	remove(indices: number[]) {
		const out = new Set(indices);
		if (!out.size) return;
		this.change(this.playlist.entries.filter((_, i) => !out.has(i)));
	}

	/** Moves the entries at `indices` one place up (-1) or down (1); gives their new places */
	move(indices: number[], by: -1 | 1): number[] {
		const entries = [...this.playlist.entries];
		const placed = new Set<number>();
		let moved = false;
		// The one nearest the end it moves to goes first; one blocked (at the end, or behind a blocked one) stays
		for (const i of [...new Set(indices)].sort((a, b) => (by < 0 ? a - b : b - a))) {
			const j = i + by;
			if (j < 0 || j >= entries.length || placed.has(j)) {
				placed.add(i);
				continue;
			}
			[entries[i], entries[j]] = [entries[j], entries[i]];
			placed.add(j);
			moved = true;
		}
		if (!moved) return indices;
		this.change(entries);
		return [...placed].sort((a, b) => a - b);
	}

	/** Adds files after the entry `after` (null: at the end); gives their places */
	add(paths: string[], after: number | null): number[] {
		if (!paths.length) return [];
		const at = after === null ? this.playlist.entries.length : after + 1;
		const entries = [...this.playlist.entries];
		entries.splice(at, 0, ...paths.map((p) => entryOf(p, this.folder)));
		this.change(entries);
		return paths.map((_, k) => at + k);
	}

	undo() {
		const step = this.undoStack.at(-1);
		if (!step) return;
		this.undoStack = this.undoStack.slice(0, -1);
		this.redoStack = [...this.redoStack, this.playlist];
		this.set(step);
	}

	redo() {
		const step = this.redoStack.at(-1);
		if (!step) return;
		this.redoStack = this.redoStack.slice(0, -1);
		this.undoStack = [...this.undoStack, this.playlist];
		this.set(step);
	}

	private set(playlist: Playlist) {
		this.playlist = playlist;
		if (!this.path) return;
		this.dirty = true;
		this.schedule();
	}

	private schedule() {
		if (this.timer) clearTimeout(this.timer);
		this.timer = setTimeout(() => void this.save(), SAVE_AFTER);
	}

	/** Saves now what waits (page hidden or left) */
	flush(): Promise<void> {
		if (this.timer) {
			clearTimeout(this.timer);
			this.timer = null;
		}
		return this.dirty ? this.save() : (this.pending ?? Promise.resolve());
	}

	async save(): Promise<void> {
		if (this.pending) {
			await this.pending;
			if (!this.dirty) return;
		}
		const path = this.path;
		if (this.conflict || !path) return;
		const playlist = this.playlist;
		this.saving = true;
		this.pending = (async () => {
			try {
				if (!(await this.unchanged())) {
					this.conflict = 'changed';
					return;
				}
				const text = writePlaylist(playlist);
				await write(path, text);
				const written = await stat(path);
				this.stamp = { size: written?.size ?? new Blob([text]).size, modified: written?.modified ?? null };
				if (this.playlist === playlist) this.dirty = false;
				this.saveError = null;
			} catch (e) {
				console.error('[media-player] save', e);
				reportSaveFailure(this, e, () => void this.save());
			} finally {
				this.saving = false;
				this.pending = null;
			}
		})();
		await this.pending;
		if (this.dirty && !this.conflict && !this.saveError) this.schedule();
	}

	/** Whether the file is still the one read or last written */
	async unchanged(): Promise<boolean> {
		if (!this.path) return true;
		const now = await stat(this.path);
		return !!now && now.size === this.stamp.size && now.modified === this.stamp.modified;
	}

	/**
	 * A change was announced (`watch`): someone else's? Its own save's announcement comes while the save runs, so it
	 * is compared once that is done. `conflict`: changed elsewhere with unsaved changes here; `reload`: the version
	 * saved elsewhere may be shown.
	 */
	async external(paths: string[]): Promise<'none' | 'conflict' | 'reload'> {
		if (!this.path || !paths.includes(this.path)) return 'none';
		await this.pending;
		if (await this.unchanged()) return 'none';
		if (this.dirty) {
			this.conflict = 'changed';
			return 'conflict';
		}
		return 'reload';
	}

	/** “Keep my version”: the file is written from this one */
	async keepMine() {
		if (!this.path) return;
		const now = await stat(this.path);
		this.stamp = { size: now?.size ?? 0, modified: now?.modified ?? null };
		this.conflict = null;
		this.dirty = true;
		await this.save();
	}

	dispose() {
		if (this.timer) clearTimeout(this.timer);
	}
}
