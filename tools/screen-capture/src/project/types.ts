import type { IconData } from '@in-browser/graphics/icons/types.js';
import type { BarcodeSpec } from '@in-browser/graphics/barcode.js';
import type { DisplayFont, RichText } from '@in-browser/graphics/rich-text.js';
import { FormatError, migrateFormat, type RawDocument } from '@in-browser/files/formats.js';
import { evenInsets, type Insets } from '@in-browser/graphics/text-box.js';

export type { IconData };

/** A media file in the project (recording or import), stored in the OPFS under `projects/<id>/media/<file>`. */
export interface Source {
	id: string;
	file: string;
	name: string;
	kind: 'recording' | 'import';
	duration: number;
	/** `false` for audio-only sources (audio file, microphone); `width`/`height` are 0 then. */
	hasVideo: boolean;
	width: number;
	height: number;
	hasAudio: boolean;
	/**
	 * Recordings of a resized window: top-left corner (pixels) of the used `width` × `height` area in the
	 * file; missing = (0, 0). The window was drawn 1:1 and centered into a larger fixed frame.
	 */
	crop?: { x: number; y: number };
	/** Recordings of a resized window: window size over time; outside of it the clip stays empty. */
	sizes?: SourceSize[];
}

/** Size of the recorded window from source time `t` (seconds) on */
export interface SourceSize {
	t: number;
	width: number;
	height: number;
}

/** Common fields of all items on a track. Items on the same track never overlap in time. */
interface ItemBase {
	id: string;
	/** Timeline seconds */
	start: number;
	/** Track (0 = back). Higher tracks are drawn later, so they are in front. */
	track: number;
	/** Link: items of the same group (e.g. screen, webcam, microphone of a recording) are selected together. */
	group?: string;
}

/** Crop of a clip in the frame */
export type ClipShape = 'rect' | 'rounded' | 'circle';

/** Where a recorded window sits in its clip while it is smaller than its largest size (default: center) */
export type Anchor = 'top-left' | 'top' | 'top-right' | 'left' | 'center' | 'right' | 'bottom-left' | 'bottom' | 'bottom-right';

/**
 * A segment of a source on the timeline (including audio-only sources). `in`/`out` are seconds within
 * the source.
 */
export interface VideoClip extends ItemBase {
	type: 'video';
	sourceId: string;
	in: number;
	out: number;
	/** Position of the visible part on the canvas (content coordinates), default: `placeRect` */
	rect: Rect;
	shape?: ClipShape;
	anchor?: Anchor;
	/** Visible part of the source (fractions of its used area, see `crop.ts` of `@in-browser/graphics`); missing = all of it */
	crop?: Rect;
	/** Volume 0…1 (default 1) */
	volume?: number;
	/** Fade in/out of picture and sound in seconds (missing or 0: none) */
	fadeIn?: number;
	fadeOut?: number;
}

/** Holds frame `at` of the source for `duration` seconds (without audio). */
export interface FreezeClip extends ItemBase {
	type: 'freeze';
	sourceId: string;
	at: number;
	duration: number;
	rect: Rect;
	shape?: ClipShape;
	anchor?: Anchor;
	crop?: Rect;
	/** Fade in/out of the picture in seconds (missing or 0: none) */
	fadeIn?: number;
	fadeOut?: number;
}

export type Clip = VideoClip | FreezeClip;

export interface Point {
	x: number;
	y: number;
}

/** Normalized to 0…1 relative to the project canvas (content coordinates). */
export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

// Sizes (width, size) are fractions of the canvas height so they look the same at any resolution.
interface AnnotationBase extends ItemBase {
	type: 'annotation';
	/** Timeline seconds */
	end: number;
	/** Smooth fade in and out in seconds (0: none) */
	fadeIn: number;
	fadeOut: number;
}

export type TextAlign = 'left' | 'center' | 'right' | 'justify';

/** Fonts of text annotations: the suite's display fonts (`@in-browser/graphics/fonts.js`) */
/** The display fonts and the user's own (`user:<family>`) */
export type FontId = DisplayFont | `user:${string}`;

interface Shadowed {
	/** Soft drop shadow */
	shadow: boolean;
}

/** Strokes that can look hand-drawn and draw themselves */
interface Drawable {
	/** Slightly irregular, like drawn with a pen (fixed per element) */
	sketch: boolean;
	/** Seconds in which the shape draws itself after its start (0: appears at once) */
	drawIn: number;
}

export interface ArrowAnnotation extends AnnotationBase, Shadowed, Drawable {
	kind: 'arrow';
	from: Point;
	to: Point;
	color: string;
	width: number;
}

export interface LineAnnotation extends AnnotationBase, Shadowed, Drawable {
	kind: 'line';
	from: Point;
	to: Point;
	color: string;
	width: number;
	dashed: boolean;
}

export interface RectAnnotation extends AnnotationBase, Shadowed, Drawable {
	kind: 'rect';
	rect: Rect;
	color: string;
	width: number;
	radius: number;
}

export interface EllipseAnnotation extends AnnotationBase, Shadowed, Drawable {
	kind: 'ellipse';
	rect: Rect;
	color: string;
	width: number;
}

/** Numbered circle for step-by-step instructions */
export interface StepAnnotation extends AnnotationBase, Shadowed {
	kind: 'step';
	/** Center */
	x: number;
	y: number;
	/** Diameter */
	size: number;
	number: number;
	/** Fill; the number is drawn in black or white, whichever reads better */
	color: string;
}

/** Look of a click animation */
export type ClickStyle = 'ripple' | 'rings' | 'dot' | 'burst';

/** Animated mark of a mouse click; the animation runs once over the item's duration */
export interface ClickAnnotation extends AnnotationBase {
	kind: 'click';
	/** Center */
	x: number;
	y: number;
	/** Largest diameter during the animation */
	size: number;
	color: string;
	style: ClickStyle;
}

export interface HighlightAnnotation extends AnnotationBase {
	kind: 'highlight';
	rect: Rect;
	/** Color including opacity (`#rrggbbaa`) */
	color: string;
}

/** Outline of a spotlight or blur area within its rect */
export type AreaShape = 'rect' | 'ellipse';

interface AreaBase extends AnnotationBase {
	rect: Rect;
	shape: AreaShape;
	/** Corner radius of a `rect` shape as a fraction of the canvas height */
	radius: number;
}

export interface SpotlightAnnotation extends AreaBase {
	kind: 'spotlight';
	/** Veil outside the area, color including opacity (`#rrggbbaa`) */
	color: string;
	/** Blur radius outside the area as a fraction of the canvas height, 0 = none */
	blur: number;
}

export interface BlurAnnotation extends AreaBase {
	kind: 'blur';
	/** Blur radius as a fraction of the canvas height */
	strength: number;
}

interface TextBase extends AnnotationBase, Shadowed {
	/** Top-left corner */
	x: number;
	y: number;
	/** The text without its formats (labels, search); `rich` holds it with them */
	text: string;
	/** The text with formats of its parts – sizes as fractions of the canvas height like `size`; missing: plain */
	rich?: RichText;
	size: number;
	color: string;
	font: FontId;
	/** The box's own style beyond font, size and color; missing: off */
	bold?: boolean;
	italic?: boolean;
	underline?: boolean;
	/** Line height × font size; missing: 1.25 (text made before there was a choice) */
	lineHeight?: number;
	align: TextAlign;
	/** Fixed box width (fraction of the canvas width), the text wraps inside; without it the box fits the longest line
	 * (auto width) */
	boxWidth?: number;
	/** Fixed box height (fraction of the canvas height; only with `boxWidth`): a fixed size, text that doesn't fit
	 * runs out below; without it the height follows the text (auto height) */
	boxHeight?: number;
	/** Corner radius of the background as a fraction of the canvas height */
	radius: number;
	/** Space between the background's edge and the text per side, as fractions of the canvas height */
	padding: Insets;
}

export interface TextAnnotation extends TextBase {
	kind: 'text';
	background: string | null;
}

/** Text box with a pointer to `tip` */
export interface CalloutAnnotation extends TextBase {
	kind: 'callout';
	background: string;
	tip: Point;
}

/** Own image from the media bin (`Project.images`), kept at its aspect ratio */
export interface ImageAnnotation extends AnnotationBase, Shadowed {
	kind: 'image';
	rect: Rect;
	imageId: string;
	/** Visible part of the image (fractions of it, see `crop.ts` of `@in-browser/graphics`); missing = all of it */
	crop?: Rect;
	/** Corner radius as a fraction of the canvas height */
	radius: number;
}

/** Material icon; its SVG is stored here, so it never depends on an icon collection being available */
export interface IconAnnotation extends AnnotationBase, Shadowed {
	kind: 'icon';
	rect: Rect;
	icon: IconData;
	color: string;
}

/** A QR code or barcode: what it is made of (`spec`, so it can be changed later) and its drawing (an SVG of plain
 * paths), kept at its aspect ratio */
export interface BarcodeAnnotation extends AnnotationBase, Shadowed {
	kind: 'barcode';
	rect: Rect;
	spec: BarcodeSpec;
	svg: string;
}

export type Annotation =
	| ArrowAnnotation
	| LineAnnotation
	| RectAnnotation
	| EllipseAnnotation
	| StepAnnotation
	| ClickAnnotation
	| HighlightAnnotation
	| SpotlightAnnotation
	| BlurAnnotation
	| TextAnnotation
	| CalloutAnnotation
	| ImageAnnotation
	| IconAnnotation
	| BarcodeAnnotation;

export type AnnotationKind = Annotation['kind'];

/** Annotations created from a tool tile (images, icons and codes need their content) */
export type ToolKind = Exclude<AnnotationKind, 'image' | 'icon' | 'barcode'>;

export type ShadowedAnnotation = Extract<Annotation, Shadowed>;

const SHADOWED: ReadonlySet<AnnotationKind> = new Set(['arrow', 'line', 'rect', 'ellipse', 'step', 'text', 'callout', 'image', 'icon', 'barcode']);

export type DrawableAnnotation = Extract<Annotation, Drawable>;

const DRAWABLE: ReadonlySet<AnnotationKind> = new Set(['arrow', 'line', 'rect', 'ellipse']);

/** Annotations that can look hand-drawn and draw themselves */
export function isDrawable(a: Annotation): a is DrawableAnnotation {
	return DRAWABLE.has(a.kind);
}

/** Annotations with a switchable drop shadow (not highlight, spotlight and blur) */
export function hasShadow(a: Annotation): a is ShadowedAnnotation {
	return SHADOWED.has(a.kind);
}

/** Everything that can be placed on a track */
export type Item = Clip | Annotation;

/** Zooms to `rect` during [start, end), with `easeIn`/`easeOut` seconds of transition at the start/end. */
export interface ZoomSegment {
	id: string;
	start: number;
	end: number;
	rect: Rect;
	easeIn: number;
	easeOut: number;
}

/** State of a track (index = track number) */
export interface TrackState {
	/** Neither picture nor sound */
	hidden?: boolean;
	/** No sound */
	muted?: boolean;
	/** Not editable in the UI (ripple still applies so everything stays in sync) */
	locked?: boolean;
}

export interface Timeline {
	items: Item[];
	tracks: TrackState[];
	/** Dedicated camera track, affects the whole frame */
	zoom: ZoomSegment[];
}

/** Format of `project.json` in a `.screencapture` package */
export const FORMAT = 'screen-capture';
export const VERSION = 3;

export interface Project {
	format: typeof FORMAT;
	version: typeof VERSION;
	id: string;
	name: string;
	createdAt: number;
	updatedAt: number;
	/** Working resolution (canvas), default: resolution of the first source. */
	width: number;
	height: number;
	/** Background color (`#rrggbb`, or `#rrggbbaa` see-through – `#00000000` none), visible wherever there is no clip */
	background: string;
	sources: Source[];
	/** Own images (media bin); placed as `image` annotations */
	images: ImageAsset[];
	timeline: Timeline;
	/** Saved elements to reuse in this project (not part of the undo history) */
	library: LibraryEntry[];
	/** The editor shows no timeline (a screenshot: one picture); missing = shown */
	timelineHidden?: boolean;
}

/**
 * Saved selection of items to insert again (project or global library). `sources`/`images`: the media they use –
 * only filled in the global library, which keeps its own copies of the files.
 */
export interface LibraryEntry {
	id: string;
	name: string;
	items: Item[];
	sources: Source[];
	images: ImageAsset[];
}

/** Image file in the project's media folder */
export interface ImageAsset {
	id: string;
	file: string;
	name: string;
	width: number;
	height: number;
}

/** Selection; `primary` is the clicked item (the panel shows its properties). */
export type Selection = { kind: 'items'; ids: string[]; primary?: string } | { kind: 'zoom'; id: string } | null;

export function newId(): string {
	return crypto.randomUUID().slice(0, 8);
}

/** Steps from each older format version to the next; every change of the format adds one (with a test). */
const MIGRATIONS: Record<number, (p: RawDocument) => RawDocument> = {
	// Version 2: projects became packages in the shared file system; `format` names the tool
	1: (p) => ({ ...p, format: FORMAT, version: 2 }),
	// Version 3: the padding of text and callouts per side
	2: (p) => {
		const items = (list: unknown) => (Array.isArray(list) ? list.map(paddingPerSide) : list);
		const timeline = p.timeline as { items?: unknown } | undefined;
		const library = Array.isArray(p.library) ? p.library.map((e: { items?: unknown }) => ({ ...e, items: items(e.items) })) : p.library;
		return { ...p, version: 3, ...(timeline ? { timeline: { ...timeline, items: items(timeline.items) } } : {}), ...(library ? { library } : {}) };
	}
};

/** One padding for all sides (before version 3) as one per side */
function paddingPerSide(item: unknown): unknown {
	const raw = item as Record<string, unknown> | null;
	return raw && typeof raw.padding === 'number' ? { ...raw, padding: evenInsets(raw.padding) } : item;
}

/** Brings a saved project to the current format version; newer or unknown formats are rejected (`FormatError`). */
export const migrate = (raw: unknown) => migrateFormat(raw, FORMAT, VERSION, MIGRATIONS);

/** Validates a saved project (after `migrate`) and fills in fields added later. */
export function parseProject(raw: unknown): Project {
	const p = migrate(raw) as unknown as Project;
	if (!Array.isArray(p.sources) || !p.timeline || !Array.isArray(p.timeline.items)) {
		throw new FormatError('unknown');
	}
	// Fill in fields added later (idempotent)
	return {
		...p,
		sources: p.sources.map((s) => (typeof s.hasVideo === 'boolean' ? s : { ...s, hasVideo: true })),
		images: Array.isArray(p.images) ? p.images : [],
		library: Array.isArray(p.library) ? p.library.map((e) => ({ ...e, items: e.items.map(fillItem) })) : [],
		timeline: {
			items: p.timeline.items.map(fillItem),
			tracks: p.timeline.tracks ?? [],
			zoom: (p.timeline.zoom ?? []).map(fillZoom)
		}
	};
}

/** Fields added to annotations later; defaults keep older projects looking the same */
export function fillItem(item: Item): Item {
	if (item.type !== 'annotation') return item;
	const raw = item as unknown as Record<string, unknown>;
	const patch: Record<string, unknown> = {};
	if ((item.kind === 'text' || item.kind === 'callout') && !raw.font) patch.font = 'system';
	if ((item.kind === 'text' || item.kind === 'callout') && !raw.align) patch.align = 'left';
	// Formerly fixed in relation to the font size
	if ((item.kind === 'text' || item.kind === 'callout') && typeof raw.radius !== 'number') patch.radius = 0.3 * item.size;
	// One value for all sides before version 3 (also in the global library, which has no version)
	if ((item.kind === 'text' || item.kind === 'callout') && typeof raw.padding === 'number') patch.padding = evenInsets(raw.padding);
	else if ((item.kind === 'text' || item.kind === 'callout') && (!raw.padding || typeof raw.padding !== 'object')) patch.padding = evenInsets(0.4 * item.size);
	if (item.kind === 'spotlight' && typeof raw.blur !== 'number') patch.blur = 0;
	if (isDrawable(item) && typeof raw.sketch !== 'boolean') patch.sketch = false;
	if (isDrawable(item) && typeof raw.drawIn !== 'number') patch.drawIn = 0;
	if ((item.kind === 'spotlight' || item.kind === 'blur') && raw.shape !== 'ellipse' && raw.shape !== 'rect') patch.shape = 'rect';
	if ((item.kind === 'spotlight' || item.kind === 'blur') && typeof raw.radius !== 'number') patch.radius = item.kind === 'spotlight' ? 0.01 : 0;
	// Text used to get a shadow only without a background
	if (hasShadow(item) && typeof raw.shadow !== 'boolean') patch.shadow = item.kind === 'text' ? !item.background : true;
	// Formerly one switch for both ends with a fixed 0.2 s
	if (typeof raw.fadeIn !== 'number') patch.fadeIn = raw.fade === false ? 0 : 0.2;
	if (typeof raw.fadeOut !== 'number') patch.fadeOut = raw.fade === false ? 0 : 0.2;
	if (!Object.keys(patch).length && !('fade' in raw)) return item;
	const { fade: _, ...rest } = { ...raw, ...patch };
	return rest as unknown as Annotation;
}

/** Formerly one transition for both ends of a zoom segment */
function fillZoom(zoom: ZoomSegment): ZoomSegment {
	const raw = zoom as ZoomSegment & { ease?: number };
	if (typeof raw.easeIn === 'number' && typeof raw.easeOut === 'number' && !('ease' in raw)) return zoom;
	const { ease = 0.6, ...rest } = raw;
	return { ...rest, easeIn: raw.easeIn ?? ease, easeOut: raw.easeOut ?? ease };
}
