import { describe, expect, it } from 'vitest';
import { careOf, clampEvery, isDue, isExpired, wantedAt } from './frame.js';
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
		// Two devices asking for a job on the same day write the same time: their files don't differ for the sync
		const day = Date.UTC(2026, 11, 11);
		expect([wantedAt(day), wantedAt(day + 13 * 60 * MIN), wantedAt(day + 24 * 60 * MIN - 1)]).toEqual([day, day, day]);
	});

	it('tells who looks after a job, by the job’s interval', () => {
		const hub = (seen: number, kinds = ['feed']) => ({ name: 'hub', kinds, seen });
		expect(careOf([], 'feed', 30 * MIN, now()).state).toBe('none');
		expect(careOf([hub(now() - 50 * MIN)], 'feed', 30 * MIN, now()).state).toBe('cared');
		expect(careOf([hub(now() - 3 * 60 * MIN)], 'feed', 30 * MIN, now())).toEqual({ state: 'silent', seen: now() - 3 * 60 * MIN });
		expect(careOf([hub(now() - 3 * 60 * MIN)], 'feed', 24 * 60 * MIN, now()).state).toBe('cared');
		expect(careOf([hub(now(), ['weather'])], 'feed', 30 * MIN, now()).state).toBe('unknownKind');
	});
});

function now() {
	return Date.UTC(2026, 11, 8, 12);
}
