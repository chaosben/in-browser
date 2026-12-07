// Placing an item like a stamp (`ui.md` “Canvas and drawing”): the chosen item follows the pointer at its real size
// and a click puts it there. The preview and the click use this one calculation, so what was shown is what lands.

import type { Point } from './shapes.js';
import { snapMove, type Guides, type Rect, type SnapTargets, type Tolerance } from './snap.js';

export interface Placed {
	/** The item's box: its middle at the pointer, inside the frame, snapped */
	rect: Rect;
	/** What it snapped to (for `SnapGuides`); null without snapping */
	guides: Guides | null;
}

const clamp = (v: number, lo: number, hi: number) => (hi < lo ? (lo + hi) / 2 : Math.min(Math.max(v, lo), hi));

/** Where an item of `size` lands when placed at `point`: its middle there, kept inside `frame` (a larger item is
 * centered on it), moved onto the nearest guide of `snap` (the switch “Snap”, Alt the opposite – the caller decides) */
export function placeAt(point: Point, size: { w: number; h: number }, frame: Rect, snap?: { targets: SnapTargets; tol: Tolerance }): Placed {
	const { w, h } = size;
	const x = clamp(point.x - w / 2, frame.x, frame.x + frame.w - w);
	const y = clamp(point.y - h / 2, frame.y, frame.y + frame.h - h);
	if (!snap) return { rect: { x, y, w, h }, guides: null };
	const moved = snapMove({ x, y, w, h }, snap.targets, snap.tol);
	return { rect: { x: x + moved.dx, y: y + moved.dy, w, h }, guides: moved.guides };
}
