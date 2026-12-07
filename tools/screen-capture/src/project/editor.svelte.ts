import { deleteMediaFile, projectFileDate, saveProject } from '#lib/storage/store.js';
import { addItem, clipsChanged, clipsOf, pasteItems, findItem, group, groupOf, isClip, setTrackState, trackState, ungroup, updateItem } from '#lib/timeline/ops.js';
import { clipCanvasArea, growTo, largestClipArea, refitDefaults, resizeCanvas, shrunkSources, type Size } from './canvas.js';
import { cleanCrop, croppedRect, fullRect } from '@in-browser/graphics/crop.js';
import { createClip } from './defaults.js';
import { pruneHistory } from '@in-browser/graphics/history.js';
import { canvasSize, placeRecording, recordingSources, type Recording } from './project.js';
import { newId, type Clip, type ImageAnnotation, type ImageAsset, type Item, type Point, type Rect, type LibraryEntry, type Project, type Selection, type Source, type Timeline, type TrackState } from './types.js';
import { entriesUse } from './library.js';
import { reportSaveFailure } from '@in-browser/files/documents.js';
import { parseColor } from '@in-browser/graphics/color.js';

const HISTORY_LIMIT = 100;

/** An item whose picture can be cropped */
export type Croppable = Clip | ImageAnnotation;

/** Undo/redo step: the canvas size belongs to it, because positions are relative to the canvas; so does the background */
interface Snapshot extends Size {
	timeline: Timeline;
	background: string;
}

/**
 * Holds the open project. Timeline changes go through `update`, which maintains undo/redo
 * and saves automatically (debounced). The project is only ever replaced immutably.
 */
export class Editor {
	project: Project = $state.raw()!;
	#selection = $state<Selection>(null);
	saving = $state(false);
	/** The last save failed (e.g. a connected folder without access); shown until a save works */
	saveError = $state<string | null>(null);
	/** Open question whether to grow the canvas for new material that is shown shrunk */
	canvasOffer = $state.raw<{ size: Size; sourceIds: string[] } | null>(null);
	/** Clip or image in crop mode; ends when the selection no longer contains it */
	#cropping = $state<string | null>(null);

	get selection(): Selection {
		return this.#selection;
	}

	set selection(selection: Selection) {
		this.#selection = selection;
		if (this.#cropping && !(selection?.kind === 'items' && selection.ids.includes(this.#cropping))) this.#cropping = null;
	}

	#undo = $state.raw<Snapshot[]>([]);
	#redo = $state.raw<Snapshot[]>([]);
	#lastMergeKey: string | null = null;
	#saveTimer: ReturnType<typeof setTimeout> | undefined;

	/**
	 * @param onTimelineChange called after every change; `clipsChanged` is false if only annotations,
	 * zoom or the background changed (then redrawing the preview is enough).
	 */
	constructor(
		project: Project,
		private onTimelineChange: (clipsChanged: boolean) => void = () => {}
	) {
		this.project = project;
	}

	get canUndo() {
		return this.#undo.length > 0;
	}

	get canRedo() {
		return this.#redo.length > 0;
	}

	/** IDs of the selected items on the tracks */
	get selectedIds(): string[] {
		const s = this.selection;
		return s?.kind === 'items' ? s.ids : [];
	}

	get selectedItems(): Item[] {
		return this.selectedIds.map((id) => findItem(this.project.timeline, id)).filter((item) => !!item);
	}

	/**
	 * The item whose properties are being edited: the clicked one (even if its group is selected
	 * too) or the only selected one.
	 */
	get selectedItem() {
		const s = this.selection;
		if (s?.kind !== 'items') return null;
		const id = s.primary && s.ids.includes(s.primary) ? s.primary : s.ids.length === 1 ? s.ids[0] : null;
		return id ? (findItem(this.project.timeline, id) ?? null) : null;
	}

	get selectedClip() {
		const item = this.selectedItem;
		return item && isClip(item) ? item : null;
	}

	/** Pixel size of an item's picture if it can be cropped: a clip with a picture, or an image */
	pictureSize(item: Item): Size | null {
		if (isClip(item)) {
			const source = this.source(item.sourceId);
			return source?.hasVideo ? source : null;
		}
		if (item.kind !== 'image') return null;
		return this.project.images.find((i) => i.id === item.imageId) ?? null;
	}

	/** Selected picture (clip or image) in crop mode */
	get cropping(): Croppable | null {
		const item = this.selectedItem;
		return item && item.id === this.#cropping && this.pictureSize(item) ? (item as Croppable) : null;
	}

	startCrop(id: string) {
		this.#cropping = id;
	}

	endCrop() {
		this.#cropping = null;
	}

	/** Crops a clip or an image; its content stays in place, only the visible part changes (`crop.ts`) */
	setCrop(id: string, crop: Rect, mergeKey?: string) {
		this.update((t) => {
			const item = findItem(t, id);
			if (!item || !(isClip(item) || item.kind === 'image')) return t;
			return updateItem<Croppable>(t, id, { crop: cleanCrop(crop), rect: croppedRect(fullRect(item.rect, item.crop), crop) });
		}, mergeKey);
	}

	get selectedOverlay() {
		const item = this.selectedItem;
		return item?.type === 'annotation' ? item : null;
	}

	get selectedZoom() {
		const s = this.selection;
		return s?.kind === 'zoom' ? (this.project.timeline.zoom.find((z) => z.id === s.id) ?? null) : null;
	}

	/** Colors used in the project (`#rrggbb`, without opacity), offered for reuse in the color fields */
	get colors(): string[] {
		const values: (string | null)[] = [];
		for (const item of this.project.timeline.items) {
			if (item.type !== 'annotation') continue;
			if ('color' in item) values.push(item.color);
			if ('background' in item) values.push(item.background);
		}
		// No background (fully see-through) is no color
		if (parseColor(this.project.background).alpha > 0) values.push(this.project.background);
		return [...new Set(values.filter((v) => v !== null).map((v) => parseColor(v).hex))];
	}

	/** Selected items on unlocked tracks */
	get #editableIds(): string[] {
		const timeline = this.project.timeline;
		return this.selectedItems.filter((item) => !trackState(timeline, item.track).locked).map((item) => item.id);
	}

	/** Can the selection be linked (at least two items, not all in the same group yet)? */
	get canLink() {
		const groups = new Set(this.selectedItems.map((item) => item.group ?? item.id));
		return this.#editableIds.length > 1 && groups.size > 1;
	}

	/** Links the selected items (Ctrl+G) */
	link() {
		if (this.canLink) this.update((t) => group(t, this.#editableIds));
	}

	/** Unlinks the selected items (Ctrl+Shift+G) */
	unlink() {
		const ids = this.#editableIds;
		if (ids.length) this.update((t) => ungroup(t, ids));
	}

	/** Selects exactly one item or zoom segment */
	select(kind: 'item' | 'zoom', id: string) {
		this.selection = kind === 'zoom' ? { kind, id } : { kind: 'items', ids: [id] };
	}

	selectItems(ids: string[], primary?: string) {
		this.selection = ids.length ? { kind: 'items', ids, primary } : null;
	}

	/**
	 * Click on an item: selects it along with its group (`single`: only the item). `additive` adds to the
	 * selection, or removes it again if all of it was already selected.
	 */
	clickItem(id: string, { single = false, additive = false } = {}) {
		const ids = single ? [id] : groupOf(this.project.timeline, id);
		if (!additive) return this.selectItems(ids, id);
		const current = this.selectedIds;
		const all = ids.every((i) => current.includes(i));
		if (all) this.selectItems(current.filter((i) => !ids.includes(i)));
		else this.selectItems([...new Set([...current, ...ids])], id);
	}

	isSelected(kind: 'item' | 'zoom', id: string) {
		const s = this.selection;
		if (s?.kind === 'zoom') return kind === 'zoom' && s.id === id;
		return kind === 'item' && !!s?.ids.includes(id);
	}

	source(id: string): Source | undefined {
		return this.project.sources.find((s) => s.id === id);
	}

	/**
	 * Changes the timeline. Consecutive calls with the same `mergeKey` (e.g. during a mouse drag)
	 * form one undo step; `fn` is always applied to the state before the gesture, so intermediate
	 * steps (e.g. annotations cut away along the way) don't destroy anything.
	 */
	update(fn: (timeline: Timeline) => Timeline, mergeKey?: string) {
		const before = this.project.timeline;
		const merging = !!mergeKey && mergeKey === this.#lastMergeKey && this.#undo.length > 0;
		const base = merging ? this.#undo.at(-1)!.timeline : before;
		const after = fn(base);
		if (after === before) return;
		if (!merging) this.#undo = [...this.#undo, this.#snapshot()].slice(-HISTORY_LIMIT);
		this.#lastMergeKey = mergeKey ?? null;
		this.#redo = [];
		this.#setTimeline(after, before);
	}

	/** Ends a gesture: the next change becomes its own undo step, even with the same `mergeKey`. */
	endGesture() {
		this.#lastMergeKey = null;
	}

	/** Undoes the running gesture `mergeKey` without a trace in the history (e.g. dropped onto the library) */
	cancelGesture(mergeKey: string) {
		const before = this.#undo.at(-1);
		if (this.#lastMergeKey !== mergeKey || !before) return;
		this.#undo = this.#undo.slice(0, -1);
		this.#lastMergeKey = null;
		this.#restore(before);
	}

	undo() {
		const previous = this.#undo.at(-1);
		if (!previous) return;
		this.#undo = this.#undo.slice(0, -1);
		this.#redo = [...this.#redo, this.#snapshot()];
		this.#lastMergeKey = null;
		this.#restore(previous);
	}

	redo() {
		const next = this.#redo.at(-1);
		if (!next) return;
		this.#redo = this.#redo.slice(0, -1);
		this.#undo = [...this.#undo, this.#snapshot()];
		this.#lastMergeKey = null;
		this.#restore(next);
	}

	#snapshot(): Snapshot {
		return { timeline: this.project.timeline, width: this.project.width, height: this.project.height, background: this.project.background };
	}

	#restore({ timeline, width, height, background }: Snapshot) {
		const resized = width !== this.project.width || height !== this.project.height;
		const previous = this.project.timeline;
		if (resized) this.project = { ...this.project, width, height };
		if (background !== this.project.background) this.project = { ...this.project, background };
		this.#setTimeline(timeline, previous, resized);
	}

	/**
	 * Canvas size that shows clips shrunk to fit (larger sources, see `shrunkSources`) 1:1 – only for
	 * `sourceIds` if given; `null` if nothing is shrunk.
	 */
	largerCanvas(sourceIds?: string[]): Size | null {
		const shrunk = shrunkSources(this.project.timeline, this.project.sources, this.project);
		return growTo(this.project, sourceIds ? shrunk.filter((s) => sourceIds.includes(s.id)) : shrunk);
	}

	/**
	 * Resizes the canvas (one undo step): existing content keeps its size in pixels and stays centered,
	 * clips that were shrunk to fit a smaller canvas fill a larger one 1:1, webcams move to its corner.
	 * With `offset` (old canvas in the new one, pixels) the content moves there and nothing is refitted.
	 */
	resizeCanvas(size: Size, offset?: Point) {
		const from = { width: this.project.width, height: this.project.height };
		if (from.width === size.width && from.height === size.height && !offset) return;
		this.#resize(size, (t) => {
			const resized = resizeCanvas(t, from, size, offset);
			return offset ? resized : refitDefaults(resized, this.project.sources, from, size);
		});
	}

	/** New canvas size and the converted timeline as one undo step */
	#resize(size: Size, convert: (timeline: Timeline) => Timeline) {
		const before = this.#snapshot();
		this.#undo = [...this.#undo, before].slice(-HISTORY_LIMIT);
		this.#redo = [];
		this.#lastMergeKey = null;
		const timeline = convert(before.timeline);
		this.project = { ...this.project, width: size.width, height: size.height };
		this.#setTimeline(timeline, before.timeline, true);
	}

	/** Canvas reduced to the largest clip with a picture (`largestClipArea`), or `null` */
	clipCanvas() {
		return largestClipArea(this.project.timeline, this.project.sources, this.project);
	}

	/** Canvas at the original size of a clip's visible part (`clipCanvasArea`), or `null` */
	clipCanvasOf(id: string) {
		const clip = this.project.timeline.items.find((i) => i.id === id);
		if (!clip || clip.type === 'annotation') return null;
		return clipCanvasArea(clip, this.source(clip.sourceId), this.project);
	}

	/**
	 * Canvas takes the size of the clip at its original resolution (one undo step): the clip fills it 1:1, the
	 * rest keeps its size in pixels around the clip's center, webcams in default placement move to the corner.
	 */
	fitCanvasToClip(id: string) {
		const area = this.clipCanvasOf(id);
		if (!area) return;
		const from = { width: this.project.width, height: this.project.height };
		const { size, offset } = area;
		this.#resize(size, (t) => {
			const resized = refitDefaults(resizeCanvas(t, from, size, offset), this.project.sources, from, size, offset, true);
			return { ...resized, items: resized.items.map((i) => (i.id === id && i.type !== 'annotation' ? { ...i, rect: { x: 0, y: 0, w: 1, h: 1 } } : i)) };
		});
	}

	/**
	 * After new material was placed: asks whether to grow the canvas if it is shown shrunk. Several additions
	 * in a row (e.g. importing several files) share one question.
	 */
	#offerLargerCanvas(sourceIds: string[]) {
		const ids = [...(this.canvasOffer?.sourceIds ?? []), ...sourceIds];
		const size = this.largerCanvas(ids);
		this.canvasOffer = size && { size, sourceIds: ids };
	}

	/** Answer to `canvasOffer` */
	answerCanvasOffer(grow: boolean) {
		const offer = this.canvasOffer;
		this.canvasOffer = null;
		if (!grow || !offer) return;
		// Recomputed: things may have changed in the meantime
		const size = this.largerCanvas(offer.sourceIds);
		if (size) this.resizeCanvas(size);
	}

	/**
	 * Canvas background color (`#rrggbb`), an undo step; calls with the same `mergeKey` (dragging in the color field)
	 * form one step until `endGesture`
	 */
	setBackground(color: string, mergeKey?: string) {
		if (color === this.project.background) return;
		const merging = !!mergeKey && mergeKey === this.#lastMergeKey && this.#undo.length > 0;
		if (!merging) this.#undo = [...this.#undo, this.#snapshot()].slice(-HISTORY_LIMIT);
		this.#lastMergeKey = mergeKey ?? null;
		this.#redo = [];
		this.project = { ...this.project, background: color };
		this.onTimelineChange(false);
		this.#scheduleSave();
	}

	setTrackState(track: number, patch: Partial<TrackState>) {
		this.update((t) => setTrackState(t, track, patch));
	}

	/** New sources into the media bin; the first one with a picture sets the working resolution. */
	#addSources(sources: Source[]) {
		const first = !this.project.sources.some((s) => s.hasVideo) && sources.some((s) => s.hasVideo);
		this.project = {
			...this.project,
			sources: [...this.project.sources, ...sources],
			...(first && canvasSize(sources))
		};
	}

	/** Adds an imported source to the media bin only; `insertSource` places it in the timeline. */
	addSource(source: Source) {
		this.#addSources([source]);
		this.#scheduleSave();
	}

	/**
	 * Pastes copied items at `at` (one undo step) and selects them; `sources`/`images` they need come into the
	 * media bin first (their files are already in the project's folder).
	 */
	paste(items: Item[], at: number, sources: Source[] = [], images: ImageAsset[] = []) {
		if (sources.length) this.#addSources(sources);
		if (images.length) this.project = { ...this.project, images: [...this.project.images, ...images] };
		let ids: string[] = [];
		this.update((t) => {
			const result = pasteItems(t, items, at);
			ids = result.ids;
			return result.timeline;
		});
		this.selectItems(ids, ids[0]);
	}

	/** Media copied in from elsewhere (e.g. the global library) into the media bin */
	addMedia(sources: Source[], images: ImageAsset[]) {
		if (sources.length) this.#addSources(sources);
		if (images.length) this.project = { ...this.project, images: [...this.project.images, ...images] };
		this.#scheduleSave();
	}

	/** Saves a copy of `items` in the project library (not part of the undo history) */
	addToLibrary(name: string, items: Item[]): LibraryEntry {
		const entry: LibraryEntry = { id: newId(), name, items: $state.snapshot(items), sources: [], images: [] };
		this.project = { ...this.project, library: [...this.project.library, entry] };
		this.#scheduleSave();
		return entry;
	}

	/** Shows or hides the timeline (kept with the project, not an undo step) */
	setTimelineHidden(hidden: boolean) {
		if (!!this.project.timelineHidden === hidden) return;
		this.project = { ...this.project, timelineHidden: hidden || undefined };
		this.#scheduleSave();
	}

	renameLibraryEntry(id: string, name: string) {
		this.project = { ...this.project, library: this.project.library.map((e) => (e.id === id ? { ...e, name } : e)) };
		this.#scheduleSave();
	}

	removeLibraryEntry(id: string) {
		this.project = { ...this.project, library: this.project.library.filter((e) => e.id !== id) };
		this.#scheduleSave();
	}

	/** Adds a recording (screen, optionally webcam and microphone, linked). */
	addRecording(recording: Recording) {
		const sources = recordingSources(recording);
		this.#addSources(sources);
		const { width, height } = this.project;
		this.update((t) => placeRecording(t, recording, width, height));
		this.#offerLargerCanvas(sources.map((s) => s.id));
	}

	/** Inserts a source at `at` – on a track in front of everything already there – and selects it. */
	insertSource(sourceId: string, at: number) {
		const source = this.source(sourceId);
		if (!source) return;
		const clip = createClip(source, this.project.width, this.project.height, at);
		this.update((t) => addItem(t, clip));
		this.select('item', clip.id);
		this.#offerLargerCanvas([sourceId]);
	}

	/** Is the source used in the timeline or in the project library? */
	isSourceInTimeline(sourceId: string) {
		return this.#inUse('sources', sourceId);
	}

	/** Is the source only kept alive by the undo/redo history? */
	isSourceInHistory(sourceId: string) {
		return this.#inHistory('sources', sourceId);
	}

	/**
	 * Permanently deletes a source (including its file) that is not in the timeline. History steps that still
	 * use it are dropped, so undo can no longer bring it back.
	 */
	removeSource(sourceId: string) {
		return this.#removeAsset('sources', sourceId);
	}

	image(id: string): ImageAsset | undefined {
		return this.project.images.find((i) => i.id === id);
	}

	/** New own image in the media bin */
	addImage(image: ImageAsset) {
		this.project = { ...this.project, images: [...this.project.images, image] };
		this.#scheduleSave();
	}

	isImageInTimeline(imageId: string) {
		return this.#inUse('images', imageId);
	}

	isImageInHistory(imageId: string) {
		return this.#inHistory('images', imageId);
	}

	/** Permanently deletes an image that is not in the timeline (like `removeSource`) */
	removeImage(imageId: string) {
		return this.#removeAsset('images', imageId);
	}

	#inUse(kind: AssetKind, id: string) {
		return USES[kind](this.project.timeline, id) || entriesUse(this.project.library, id);
	}

	#inHistory(kind: AssetKind, id: string) {
		const uses = (s: Snapshot) => USES[kind](s.timeline, id);
		return this.#undo.some(uses) || this.#redo.some(uses);
	}

	async #removeAsset(kind: AssetKind, id: string) {
		const asset = this.project[kind].find((a) => a.id === id);
		if (!asset || this.#inUse(kind, id)) return;
		const pruned = pruneHistory(this.#undo, this.#redo, (s) => USES[kind](s.timeline, id));
		this.#undo = pruned.undo;
		this.#redo = pruned.redo;
		this.#lastMergeKey = null;
		const p = this.project;
		this.project =
			kind === 'sources'
				? { ...p, sources: p.sources.filter((s) => s.id !== id) }
				: { ...p, images: p.images.filter((i) => i.id !== id) };
		await this.save();
		await deleteMediaFile(this.project.id, asset.file);
	}

	/** `resized`: the canvas size changed too, so the preview must be rebuilt */
	#setTimeline(timeline: Timeline, previous: Timeline, resized = false) {
		this.project = { ...this.project, timeline };
		const s = this.selection;
		if (s) {
			if (s.kind === 'zoom') {
				if (!timeline.zoom.some((z) => z.id === s.id)) this.selection = null;
			} else {
				const ids = s.ids.filter((id) => timeline.items.some((item) => item.id === id));
				if (ids.length !== s.ids.length) this.selectItems(ids, s.primary);
			}
		}
		this.onTimelineChange(resized || clipsChanged(timeline, previous));
		this.#scheduleSave();
	}

	#scheduleSave() {
		clearTimeout(this.#saveTimer);
		this.#saveTimer = setTimeout(() => this.save(), 400);
	}

	/** Changes wait for saving, are being saved or couldn't be saved */
	get dirty() {
		return this.#saveTimer !== undefined || this.saving || this.saveError !== null;
	}

	/** Date of `project.json` after our own last save: a different one means it was changed elsewhere (sync) */
	lastWrite = 0;

	async save() {
		clearTimeout(this.#saveTimer);
		this.#saveTimer = undefined;
		this.saving = true;
		try {
			this.project = { ...this.project, updatedAt: Date.now() };
			await saveProject(this.project);
			this.lastWrite = (await projectFileDate(this.project.id)) ?? 0;
			this.saveError = null;
		} catch (e) {
			// Reported once per run of failures; the save state in the footer keeps showing it, the next change tries again
			console.error('[screen-capture] save', e);
			reportSaveFailure(this, e, () => void this.save());
		} finally {
			this.saving = false;
		}
	}
}

const usesSource = (t: Timeline, sourceId: string) => clipsOf(t).some((c) => c.sourceId === sourceId);
const usesImage = (t: Timeline, imageId: string) =>
	t.items.some((item) => item.type === 'annotation' && item.kind === 'image' && item.imageId === imageId);

/** Media kinds of the media bin, as named in `Project` */
type AssetKind = 'sources' | 'images';
const USES: Record<AssetKind, (t: Timeline, id: string) => boolean> = { sources: usesSource, images: usesImage };
