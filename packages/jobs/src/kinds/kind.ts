import type { JobError } from '../job.js';

// What every kind of job is: one module, registered in `index.ts`. A kind knows no transport – the same module
// checks and does a request from a job file and from a live channel, with the same `net` and the same limits.

/** The one way a kind reaches the network: only public https addresses (checked where it runs), size and time capped */
export interface Net {
	/** `mayBlock`: the server may keep web pages out – a browser then finds out whether it does (`BLOCKED`) */
	get(url: string, options: { maxBytes: number; timeout: number; accept?: string; mayBlock?: boolean }): Promise<{ bytes: Uint8Array; type: string; url: string }>;
}

/** The detail of an `unreachable` whose server is there but keeps web pages out (only a browser says it) */
export const BLOCKED = 'blocked';

/** A failed run, in the words of `JobError` */
export class JobFailure extends Error {
	constructor(
		readonly code: JobError['code'],
		readonly detail?: string
	) {
		super(detail ? `${code}: ${detail}` : code);
	}
}

export interface Kind<R = unknown, T = unknown> {
	/** Name of its folder (`/.apps/jobs/<kind>/`) */
	kind: string;
	/** The request checked and in its one spelling (equal requests give one job), else `null` */
	normalize(request: unknown): R | null;
	/** How often it is done again (ms): the user chooses within these bounds */
	every: { default: number; min: number; max: number };
	/** How long a job stays that nobody says they need any more (ms) */
	keep: number;
	/** A browser may do it itself where its page allows (a feed whose server lets web pages read it) */
	browser: boolean;
	/** At most this many jobs of the kind are done (the rest wait) */
	maxJobs: number;
	/** The result as JSON is at most this long */
	maxResult: number;
	run(request: R, net: Net): Promise<T>;
}

export function toJobError(e: unknown): JobError {
	if (e instanceof JobFailure) return e.detail ? { code: e.code, detail: e.detail.slice(0, 200) } : { code: e.code };
	return { code: 'unreachable', detail: (e instanceof Error ? e.message : String(e)).slice(0, 200) };
}
