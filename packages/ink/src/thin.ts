// Thinning a finished stroke: points that lie on the line between their neighbours say nothing and are left out
// (a pen sends several hundred a second, a tenth of a point apart). Done once at pen-up, never while drawing.

/** How far (page points) the thinned line may run from a point left out – in place and in half its width */
export const THIN_TOLERANCE = 0.05;

/**
 * `points` (x, y, pressure per point) without those closer than `tolerance` to the line through the points kept.
 * `perPressure` is how much half the line's width changes per unit of pressure, so a change of width keeps its
 * points like a bend does. The first and the last point always stay.
 */
export function thin(points: Float32Array, tolerance: number, perPressure: number): Float32Array {
	const n = points.length / 3;
	if (n < 3) return points;
	const keep = new Uint8Array(n);
	keep[0] = keep[n - 1] = 1;
	const limit = tolerance * tolerance;
	// Spans still to look at (no recursion: a stroke may have tens of thousands of points)
	const spans = [0, n - 1];
	while (spans.length) {
		const b = spans.pop()!;
		const a = spans.pop()!;
		if (b - a < 2) continue;
		const ax = points[a * 3];
		const ay = points[a * 3 + 1];
		const az = points[a * 3 + 2] * perPressure;
		const dx = points[b * 3] - ax;
		const dy = points[b * 3 + 1] - ay;
		const dz = points[b * 3 + 2] * perPressure - az;
		const len = dx * dx + dy * dy + dz * dz;
		let far = 0;
		let at = -1;
		for (let i = a + 1; i < b; i++) {
			const px = points[i * 3] - ax;
			const py = points[i * 3 + 1] - ay;
			const pz = points[i * 3 + 2] * perPressure - az;
			// To the segment, not the endless line: a pen turning back on its own line keeps the turn
			const t = len > 0 ? Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / len)) : 0;
			const d = (px - t * dx) ** 2 + (py - t * dy) ** 2 + (pz - t * dz) ** 2;
			if (d > far) {
				far = d;
				at = i;
			}
		}
		if (far > limit) {
			keep[at] = 1;
			spans.push(a, at, at, b);
		}
	}
	let count = 0;
	for (let i = 0; i < n; i++) count += keep[i];
	if (count === n) return points;
	const out = new Float32Array(count * 3);
	let o = 0;
	for (let i = 0; i < n; i++) {
		if (!keep[i]) continue;
		out[o++] = points[i * 3];
		out[o++] = points[i * 3 + 1];
		out[o++] = points[i * 3 + 2];
	}
	return out;
}
