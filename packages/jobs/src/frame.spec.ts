import { describe, expect, it } from 'vitest';
import { careOf, clampEvery, isDue, isExpired } from './frame.js';
import type { Job } from './job.js';
import { feedKind } from './kinds/feed.js';
import type { Kind } from './kinds/kind.js';

const MIN = 60_000;
const kind = feedKind as Kind;
const job = (fields: Partial<Job>): Job => ({ format: 1, kind: 'feed', request: { url: 'https://x.example/f' }, every: 30 * MIN, wanted: 0, ...fields });

describe('the frame of jobs', () => {
	it('holds the user’s interval within the kind’s bounds', () => {
		expect([clampEvery(kind, 1), clampEvery(kind, 45 * MIN), clampEvery(kind, 1e12), clampEvery(kind, 'x')]).toEqual([15 * MIN, 45 * MIN, 24 * 60 * MIN, 30 * MIN]);
	});

	it.each([
		['never done', undefined, undefined, true],
		['done by another just now', now() - MIN, undefined, false],
		['done long ago', now() - 31 * MIN, undefined, true],
		['checked here just now', now() - 31 * MIN, now() - MIN, false],
		['a time ahead of this clock counts as long ago', now() + 60 * MIN, undefined, true]
	])('is due: %s', (_, changed, checked, due) => {
		expect(isDue(job({ changed }), 30 * MIN, checked, now())).toBe(due);
	});

	it('keeps a job that is still wanted, also with a clock ahead', () => {
		expect(isExpired(job({ wanted: now() - 31 * 24 * 60 * MIN }), kind, now())).toBe(true);
		expect(isExpired(job({ wanted: now() - 29 * 24 * 60 * MIN }), kind, now())).toBe(false);
		expect(isExpired(job({ wanted: now() + 1e9 }), kind, now())).toBe(false);
	});

	it('tells who looks after a job, by the job’s interval', () => {
		const node = (seen: number, kinds = ['feed']) => ({ name: 'node', kinds, seen });
		expect(careOf([], 'feed', 30 * MIN, now()).state).toBe('none');
		expect(careOf([node(now() - 50 * MIN)], 'feed', 30 * MIN, now()).state).toBe('cared');
		expect(careOf([node(now() - 3 * 60 * MIN)], 'feed', 30 * MIN, now())).toEqual({ state: 'silent', seen: now() - 3 * 60 * MIN });
		expect(careOf([node(now() - 3 * 60 * MIN)], 'feed', 24 * 60 * MIN, now()).state).toBe('cared');
		expect(careOf([node(now(), ['weather'])], 'feed', 30 * MIN, now()).state).toBe('unknownKind');
	});
});

function now() {
	return Date.UTC(2026, 11, 8, 12);
}
