import { describe, expect, it } from 'vitest';
import { thin } from './thin';

/** Points (x, y, pressure) from a function of the index */
const stroke = (n: number, at: (i: number) => [number, number, number]) => Float32Array.from(Array.from({ length: n }, (_, i) => at(i)).flat());

/** Largest distance of the points of `all` from the line through `kept` */
function worst(all: Float32Array, kept: Float32Array) {
	let most = 0;
	for (let i = 0; i < all.length; i += 3) {
		let least = Infinity;
		for (let k = 3; k < kept.length; k += 3) {
			const dx = kept[k] - kept[k - 3];
			const dy = kept[k + 1] - kept[k - 2];
			const t = Math.min(1, Math.max(0, ((all[i] - kept[k - 3]) * dx + (all[i + 1] - kept[k - 2]) * dy) / (dx * dx + dy * dy || 1)));
			least = Math.min(least, Math.hypot(all[i] - kept[k - 3] - t * dx, all[i + 1] - kept[k - 2] - t * dy));
		}
		most = Math.max(most, least);
	}
	return most;
}

describe('thinning a stroke', () => {
	it('keeps only the ends of a straight line', () => {
		expect(Array.from(thin(stroke(50, (i) => [i * 0.2, 5, 0.5]), 0.05, 1))).toEqual([0, 5, 0.5, expect.closeTo(9.8, 4), 5, 0.5]);
	});
	it('stays within the tolerance on a curve, with far fewer points', () => {
		const circle = stroke(400, (i) => [10 + 5 * Math.cos(i / 60), 10 + 5 * Math.sin(i / 60), 0.5]);
		const out = thin(circle, 0.05, 1);
		expect(out.length).toBeLessThan(circle.length / 4);
		expect(worst(circle, out)).toBeLessThanOrEqual(0.05 + 1e-4);
	});
	it('keeps where the width changes and where the pen turns back on its line', () => {
		const pressed = thin(stroke(21, (i) => [i, 0, i === 10 ? 1 : 0.5]), 0.05, 1);
		expect(Array.from(pressed.filter((_, i) => i % 3 === 2))).toContain(1);
		const back = thin(stroke(21, (i) => [i <= 10 ? i : 20 - i, 0, 0.5]), 0.05, 1);
		expect(Math.max(...back.filter((_, i) => i % 3 === 0))).toBe(10);
	});
	it('leaves a dot as it is', () => {
		const dot = Float32Array.of(3, 4, 0.5);
		expect(thin(dot, 0.05, 1)).toBe(dot);
	});
});
