// Adding like a stamp (`ui.md` “Canvas and drawing”): a command or tile chooses what to add, the preview shows it at
// the pointer in its real size, and a click puts it there – the tool stays chosen until Esc (pictures and codes from a
// dialog, zoom segments: one). What two points define – lines, arrows, boxes, a callout's tip and box – is dragged
// open, or clicked point by point. `OverlayEditor` shows and places; the editor page says what (`Placing`).

import { moveAnnotation, overlayBounds } from '#lib/render/overlays.js';
import type { Annotation, Point, Rect, ToolKind } from '#lib/project/types.js';

/** What the next click on the preview adds */
export interface Placing {
	/** The command shown pressed meanwhile (`add-step`, `icon` …) */
	command: string;
	/** One, then back to selecting */
	once: boolean;
	/** One point: the new item, made now (at the playhead) – its box's middle goes to the pointer */
	make?(): Annotation | null;
	/** Two points: the new item between them (null: nothing, e.g. both the same) */
	span?(a: Point, b: Point): Annotation | null;
	/** A zoom segment: the side of the view it zooms to (canvas fractions), its middle at the pointer */
	zoom?: number;
	/** Adds what was placed (the editor's `placeAnnotation`, or a zoom segment's view) */
	place(item: Annotation | Rect): void;
}

class PlacingState {
	current = $state.raw<Placing | null>(null);
	/** The first point of a two-point item clicked so far */
	first = $state.raw<Point | null>(null);

	start(placing: Placing) {
		this.current = placing;
		this.first = null;
	}

	/** Esc: the first point back, else the tool ends */
	back(): boolean {
		if (this.first) this.first = null;
		else if (this.current) this.current = null;
		else return false;
		return true;
	}

	end() {
		this.current = null;
		this.first = null;
	}
}

export const placing = new PlacingState();

/** Kinds made of two points */
export const TWO_POINTS = new Set<ToolKind>(['arrow', 'line', 'rect', 'ellipse', 'highlight', 'spotlight', 'blur', 'callout']);

/** Smallest side of a box dragged open (canvas fractions); less is taken for “the same point” */
const MIN = 0.005;

/** An annotation of a two-point kind (made with its defaults) between `a` and `b`: a line's ends, a box's corners, a
 * callout's tip and the middle of its text box */
export function spanOverlay(o: Annotation, a: Point, b: Point, W: number, H: number): Annotation | null {
	if (Math.abs(a.x - b.x) < MIN && Math.abs(a.y - b.y) < MIN) return null;
	switch (o.kind) {
		case 'arrow':
		case 'line':
			return { ...o, from: a, to: b };
		case 'rect':
		case 'ellipse':
		case 'highlight':
		case 'spotlight':
		case 'blur': {
			const rect = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.max(MIN, Math.abs(a.x - b.x)), h: Math.max(MIN, Math.abs(a.y - b.y)) };
			return { ...o, rect };
		}
		case 'callout': {
			// The box alone (its tip inside it), then centered on `b`
			const box = overlayBounds({ ...o, tip: { x: o.x, y: o.y } }, W, H);
			const moved = { ...o, ...moveAnnotation(o, b.x - (box.x + box.w / 2), b.y - (box.y + box.h / 2)) } as Annotation;
			return moved.kind === 'callout' ? { ...moved, tip: a } : null;
		}
		default:
			return null;
	}
}
