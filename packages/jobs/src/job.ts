// Jobs: what a browser can't do and the user's p2p-node can (fetching a feed a server keeps from web pages). A job is
// a file in the hidden, synced folder `/.apps/jobs/<kind>/<key>.json` holding the request and its result – the sync
// carries it, no protocol of its own. Whoever can do it does it (a p2p-node, a browser where the kind allows it); a
// tool only asks for the result. Pure: no browser and no Node APIs, used by both.

export const JOBS_ROOT = '/.apps/jobs';
/** Liveness of the executors: one file per device (`devices/<id>.json`), one writer each */
export const DEVICES = `${JOBS_ROOT}/devices`;
export const JOB_FORMAT = 1;

/** A job as its file holds it; unknown fields are kept when it is written again */
export interface Job {
	format: number;
	kind: string;
	request: unknown;
	/** How often it is done again (ms), chosen by the user – within the kind's bounds */
	every: number;
	/** The last time a tool said it needs it (ms); after the kind's `keep` the file goes */
	wanted: number;
	result?: unknown;
	/** Why the last try failed (`JobError`), the result stays */
	error?: JobError;
	/** When `result` or `error` was written (ms) */
	changed?: number;
	[field: string]: unknown;
}

/** What went wrong, in words the tool turns into text */
export interface JobError {
	/** `unreachable`: the server didn't answer as asked; `invalid`: it answered with no result of the kind (no feed);
	 * `refused`: the address may not be fetched (private, not https) */
	code: 'unreachable' | 'invalid' | 'refused';
	detail?: string;
}

/** An executor's sign of life (`devices/<id>.json`) */
export interface Executor {
	name: string;
	kinds: string[];
	/** Written at the pace of its shortest job (ms) */
	seen: number;
}

export const kindFolder = (kind: string) => `${JOBS_ROOT}/${kind}`;
export const jobPath = (kind: string, key: string) => `${kindFolder(kind)}/${key}.json`;
export const devicePath = (id: string) => `${DEVICES}/${id}.json`;

/** A job's file name: anything else in a kind's folder (a conflict copy, a leftover) is removed */
export const JOB_NAME = /^[0-9a-f]{16}\.json$/;
export const DEVICE_NAME = /^[A-Za-z0-9_-]{1,128}\.json$/;

/**
 * A short, stable hash of a text (two 32-bit FNV-1a rounds with different seeds, 16 hex digits). Not for secrets:
 * it names jobs and feed entries, whose texts are public anyway.
 */
export function shortHash(text: string): string {
	let a = 0x811c9dc5;
	let b = 0x01000193 ^ 0x5bd1e995;
	for (let i = 0; i < text.length; i++) {
		const c = text.charCodeAt(i);
		a = Math.imul(a ^ c, 0x01000193);
		b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 15);
	}
	return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

/** JSON with sorted keys: equal requests give equal keys */
export function canonical(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
	if (value && typeof value === 'object')
		return `{${Object.keys(value)
			.sort()
			.map((k) => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`)
			.join(',')}}`;
	return JSON.stringify(value) ?? 'null';
}

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** A job file's content, or `null` when it isn't one this version may touch (broken, other kind, newer format) */
export function parseJob(text: string, kind: string): Job | null {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return null;
	}
	const job = raw as Job;
	if (!job || typeof job !== 'object' || job.kind !== kind || !isNumber(job.format) || job.format > JOB_FORMAT) return null;
	if (!isNumber(job.every) || !isNumber(job.wanted)) return null;
	return job;
}

export function parseExecutor(text: string): Executor | null {
	try {
		const raw = JSON.parse(text) as Executor;
		if (!raw || typeof raw !== 'object' || !isNumber(raw.seen) || !Array.isArray(raw.kinds)) return null;
		return { name: typeof raw.name === 'string' ? raw.name : '', kinds: raw.kinds.filter((k): k is string => typeof k === 'string'), seen: raw.seen };
	} catch {
		return null;
	}
}

/** A time from another device: one in the future counts as long ago (clocks differ) */
export const pastOr = (time: number | undefined, now: number, otherwise = 0) => (time === undefined || time > now ? otherwise : time);
