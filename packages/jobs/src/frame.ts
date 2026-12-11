import { canonical, pastOr, shortHash, type Executor, type Job } from './job.js';
import type { Kind } from './kinds/kind.js';

// The rules every kind follows alike. No fixed times here (decided by the user: what suits feeds doesn't suit every
// kind): every deadline comes from the job's `every` or its kind.

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** The key of a request: equal requests share one job file */
export const keyOf = (request: unknown) => shortHash(canonical(request));

/** The user's interval, held within the kind's bounds */
export function clampEvery(kind: Kind, every: unknown): number {
	const value = typeof every === 'number' && Number.isFinite(every) ? every : kind.every.default;
	return Math.min(kind.every.max, Math.max(kind.every.min, value));
}

/**
 * Several hubs do a job one after another: each waits a part of the interval of its own (from its id), and the
 * first one's result makes the others' check unnecessary
 */
export const offsetOf = (deviceId: string, every: number) => (parseInt(shortHash(deviceId).slice(0, 4), 16) / 0x10000) * (every / 4);

/**
 * Due: the interval has passed since the last result anybody wrote (`changed`) and since this executor last checked
 * (`checked`, remembered by itself, never synced). A time in the future counts as long ago.
 */
export function isDue(job: Job, every: number, checked: number | undefined, now: number, offset = 0): boolean {
	const since = Math.max(checked ?? 0, pastOr(job.changed, now));
	return now - since >= every + offset;
}

/** Nobody said they need it for the kind's `keep` (a time in the future counts as now) */
export const isExpired = (job: Job, kind: Kind, now: number) => now - pastOr(job.wanted, now, now) > kind.keep;

/**
 * The time a tool writes as `wanted`: the start of its day (UTC). Every device that makes or refreshes the job on
 * that day writes the same file, so nothing differs between them for the sync.
 */
export const wantedAt = (now: number) => now - (now % DAY);

/** A tool says again that it needs the job after a quarter of `keep` */
export const wantsRefresh = (job: Job, kind: Kind, now: number) => now - pastOr(job.wanted, now, 0) > kind.keep / 4;

/** An executor writes its sign of life at the pace of its shortest job – at least hourly, at most every 5 minutes */
export const livenessPace = (shortest: number) => Math.min(60 * MINUTE, Math.max(5 * MINUTE, shortest));

/**
 * Looked after: an executor that knows the kind was alive within twice the job's interval (or twice its pace of
 * signs of life, when that is longer). A time in the future counts as now – its writer was alive then.
 */
export function caredFor(executors: readonly Executor[], kind: string, every: number, now: number): boolean {
	return executors.some((e) => e.kinds.includes(kind) && now - Math.min(e.seen, now) <= 2 * Math.max(every, livenessPace(every)));
}

/** Why a job isn't looked after: no executor at all, one that knows the kind but went silent, or none that knows it */
export type Care = { state: 'cared' } | { state: 'none' } | { state: 'silent'; seen: number } | { state: 'unknownKind' };

export function careOf(executors: readonly Executor[], kind: string, every: number, now: number): Care {
	if (caredFor(executors, kind, every, now)) return { state: 'cared' };
	const knowing = executors.filter((e) => e.kinds.includes(kind));
	if (knowing.length) return { state: 'silent', seen: Math.max(...knowing.map((e) => Math.min(e.seen, now))) };
	return executors.length ? { state: 'unknownKind' } : { state: 'none' };
}
