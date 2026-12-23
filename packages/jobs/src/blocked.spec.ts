import { describe, expect, it } from 'vitest';
import { isBlocked, noted, parseDirect } from './blocked.js';

const DAY = 24 * 60 * 60_000;
const T = 1_800_000_000_000;

describe('servers that keep web pages out', () => {
	it('are left alone for 30 days', () => {
		const direct = noted({}, 'feed/a', 'blocked', T);
		expect(isBlocked(direct, 'feed/a', T + 29 * DAY)).toBe(true);
		expect(isBlocked(direct, 'feed/a', T + 30 * DAY)).toBe(false);
		expect(isBlocked(direct, 'feed/b', T)).toBe(false);
		// The clock was set back
		expect(isBlocked(direct, 'feed/a', T - DAY)).toBe(false);
	});

	it('are tried again after a day when they could be read before, then after 30', () => {
		const outage = noted(noted({}, 'feed/a', 'read', T), 'feed/a', 'blocked', T);
		expect(isBlocked(outage, 'feed/a', T + DAY / 2)).toBe(true);
		expect(isBlocked(outage, 'feed/a', T + DAY)).toBe(false);
		expect(isBlocked(noted(outage, 'feed/a', 'read', T + DAY), 'feed/a', T + DAY)).toBe(false);
		expect(isBlocked(noted(outage, 'feed/a', 'blocked', T + DAY), 'feed/a', T + 20 * DAY)).toBe(true);
	});

	it('reads broken stored values as nothing', () => {
		expect(parseDirect('x')).toEqual({});
		expect(parseDirect({ a: null, b: { at: 'x' }, c: { at: T, blocked: true, read: false } })).toEqual({ c: { at: T, blocked: true, read: false } });
	});
});
