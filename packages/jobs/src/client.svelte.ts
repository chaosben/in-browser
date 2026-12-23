import { SvelteMap } from 'svelte/reactivity';
import { loadJson, storeJson } from '@in-browser/brand/storage.js';
import { FilesError, list, readText, remove, watch, write } from '@in-browser/files/fs.js';
import { askDevice } from '@in-browser/files/p2p/p2p.svelte.js';
import type { Json } from '@in-browser/files/p2p/rpc.js';
import { DEVICES, JOB_FORMAT, JOBS_ROOT, jobPath, parseExecutor, parseJob, type Executor, type Job, type JobError } from './job.js';
import { isBlocked, noted, parseDirect, type Direct } from './blocked.js';
import { careOf, clampEvery, isDue, keyOf, wantedAt, wantsRefresh, type Care } from './frame.js';
import { kindOf } from './kinds/index.js';
import { BLOCKED, JobFailure, type Kind, type Net } from './kinds/kind.js';
import { JobRunner, type JobStore, type Outcome } from './runner.js';

// Jobs for the tools of a page: `want` keeps a job (its file) as long as the page shows it, `view` gives its result
// and why there is none, `ask` gets a result now – directly where the kind allows it, else from a hub on the live
// channel `jobs` (a shortcut, never needed: without an answer the file way stays). While a page watches, the browser
// itself does those of its jobs that nobody looks after, where the kind allows it (a feed whose server lets it). A
// server that keeps web pages out is asked once and remembered (`blocked.ts`).

/** The live channel jobs are asked on (answered by the hub, `packages/hub/src/jobs.ts`) */
export const JOBS_CHANNEL = 'jobs';

const store: JobStore = {
	async names(folder) {
		try {
			return (await list(folder)).map((e) => e.name);
		} catch (e) {
			if (e instanceof FilesError && e.code === 'notFound') return [];
			throw e;
		}
	},
	async read(path) {
		try {
			return await readText(path);
		} catch (e) {
			if (e instanceof FilesError && e.code === 'notFound') return null;
			throw e;
		}
	},
	write: (path, text) => write(path, text),
	remove: (path) => remove(path)
};

/** What this browser knows of servers read directly (`blocked.ts`) */
const DIRECT_KEY = 'jobs:direct';
const BLOCKED_ERROR: JobError = { code: 'unreachable', detail: BLOCKED };

/**
 * After a failed fetch: is the server there and only keeps web pages out? A request whose answer the page can't read
 * gets through then; it fails too when the browser is offline or the server is gone (or forbids even that).
 */
async function keepsPagesOut(url: string, timeout: number): Promise<boolean> {
	const stop = new AbortController();
	const timer = setTimeout(() => stop.abort(), timeout);
	try {
		// Never from the cache: that would answer offline too
		await fetch(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal });
		return true;
	} catch {
		return false;
	} finally {
		clearTimeout(timer);
		// The content is of no use
		stop.abort();
	}
}

/** Fetching from the page: only what the server lets web pages read, without cookies */
export const browserNet: Net = {
	async get(url, { maxBytes, timeout, mayBlock }) {
		let response: Response;
		try {
			response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(timeout) });
		} catch (e) {
			// The error doesn't tell whether the server keeps web pages out or isn't there
			const late = e instanceof DOMException && e.name === 'TimeoutError';
			if (mayBlock && !late && (await keepsPagesOut(url, timeout))) throw new JobFailure('unreachable', BLOCKED);
			throw new JobFailure('unreachable', 'browser');
		}
		if (!response.ok) throw new JobFailure('unreachable', `HTTP ${response.status}`);
		const reader = response.body?.getReader();
		const parts: Uint8Array[] = [];
		let size = 0;
		while (reader) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.length;
			if (size > maxBytes) {
				void reader.cancel();
				throw new JobFailure('invalid', 'too large');
			}
			parts.push(value);
		}
		const bytes = new Uint8Array(size);
		let at = 0;
		for (const p of parts) bytes.set(p, (at += p.length) - p.length);
		return { bytes, type: response.headers.get('content-type') ?? '', url: response.url || url };
	}
};

/** What a page sees of one job */
export interface JobView {
	job: Job | null;
	/** Who looks after it (a hub that knows the kind and is alive) */
	care: Care;
	/** The last failure: from the file, or this browser's own try */
	error: JobError | null;
}

const MINUTE = 60_000;

class Jobs {
	/** Job files read so far (path → content, `null`: none) */
	readonly files = new SvelteMap<string, Job | null>();
	/** Errors of this browser's own tries (path → error), not written */
	readonly own = new SvelteMap<string, JobError>();
	/** Signs of life of the executors, with their device id (the file's name) */
	executors = $state.raw<(Executor & { id: string })[]>([]);
	now = $state(Date.now());
	/** Jobs this page wants (path → kind and every) */
	private readonly used = new Map<string, { kind: string; every: number }>();
	/** Which servers let this browser read them, kept per device */
	private direct: Direct = parseDirect(loadJson<unknown>(DIRECT_KEY, null));
	private readonly runner = new JobRunner({
		store,
		net: browserNet,
		kinds: () => [...new Set([...this.used.values()].map((u) => u.kind))].map(kindOf).filter((k): k is Kind => !!k && k.browser),
		keepErrors: true,
		only: (kind, key) => {
			const path = jobPath(kind, key);
			const use = this.used.get(path);
			const now = Date.now();
			if (!use || !kindOf(kind)?.browser || careOf(this.executors, kind, use.every, now).state === 'cared') return false;
			if (!isBlocked(this.direct, `${kind}/${key}`, now)) return true;
			// Known to fail: said without asking the server again
			const job = this.files.get(path);
			if (!job || isDue(job, use.every, undefined, now)) this.own.set(path, BLOCKED_ERROR);
			return false;
		},
		onOutcome: (kind, key, outcome) => {
			const path = jobPath(kind, key);
			this.note(kind, key, outcome);
			if ('error' in outcome) this.own.set(path, outcome.error);
			else this.own.delete(path);
		},
		log: (...args) => console.warn(...args)
	});
	private watchers = 0;

	/** Keeps the jobs of the page current while it is open; returns how to stop */
	watch(): () => void {
		const stops: (() => void)[] = [];
		if (this.watchers++ === 0) {
			void this.loadExecutors();
			stops.push(
				watch((paths) => {
					for (const p of paths) {
						if (p === DEVICES || p.startsWith(DEVICES + '/') || p === JOBS_ROOT) void this.loadExecutors();
						if (this.files.has(p)) void this.load(p);
						else if (p === JOBS_ROOT || (p.startsWith(JOBS_ROOT + '/') && !p.endsWith('.json'))) for (const known of this.files.keys()) if (known.startsWith(p)) void this.load(known);
					}
				})
			);
			const minute = setInterval(() => {
				this.now = Date.now();
				this.work();
			}, MINUTE);
			const visible = () => document.visibilityState === 'visible' && this.work();
			document.addEventListener('visibilitychange', visible);
			stops.push(() => clearInterval(minute), () => document.removeEventListener('visibilitychange', visible));
			setTimeout(() => this.work(), 1500);
		}
		return () => {
			if (--this.watchers === 0) for (const stop of stops.splice(0)) stop();
		};
	}

	/** The browser does what nobody looks after (only while the page is in sight) */
	private work() {
		if (document.visibilityState !== 'visible' || !this.used.size) return;
		this.runner.tick().catch((e: unknown) => console.warn('[jobs]', e));
	}

	/** Remembers whether the server let this browser read it (read again first: other tabs write too) */
	private note(kind: string, key: string, outcome: Outcome) {
		const read = 'result' in outcome;
		if (!read && outcome.error.detail !== BLOCKED) return;
		const before = parseDirect(loadJson<unknown>(DIRECT_KEY, null));
		this.direct = noted(before, `${kind}/${key}`, read ? 'read' : 'blocked', Date.now());
		if (this.direct !== before) storeJson(DIRECT_KEY, this.direct);
	}

	private async loadExecutors() {
		const found: (Executor & { id: string })[] = [];
		for (const name of await store.names(DEVICES).catch(() => [])) {
			const text = name.endsWith('.json') ? await store.read(`${DEVICES}/${name}`).catch(() => null) : null;
			const executor = text === null ? null : parseExecutor(text);
			if (executor) found.push({ ...executor, id: name.slice(0, -5) });
		}
		this.executors = found;
	}

	private async load(path: string) {
		const kind = path.split('/').at(-2) ?? '';
		const text = await store.read(path).catch(() => null);
		this.files.set(path, text === null ? null : parseJob(text, kind));
	}

	/**
	 * The page needs this job, done every `every` ms (the user's choice): its file is made, or its interval and
	 * `wanted` brought up to date – with the day as `wanted` (`wantedAt`), so devices doing the same write the same
	 * file. Returns its key, `null` for a request the kind refuses.
	 */
	async want(kindName: string, raw: unknown, every?: number): Promise<string | null> {
		const kind = kindOf(kindName);
		const request = kind?.normalize(raw);
		if (!kind || !request) return null;
		const key = keyOf(request);
		const path = jobPath(kind.kind, key);
		const interval = clampEvery(kind, every);
		this.used.set(path, { kind: kind.kind, every: interval });
		if (!this.files.has(path)) await this.load(path);
		const job = this.files.get(path);
		const now = Date.now();
		if (job && job.every === interval && !wantsRefresh(job, kind, now)) return key;
		const wanted = wantedAt(now);
		const next: Job = job ? { ...job, every: interval, wanted } : { format: JOB_FORMAT, kind: kind.kind, request, every: interval, wanted };
		this.files.set(path, next);
		await store.write(path, JSON.stringify(next));
		if (!job) setTimeout(() => this.work(), 100);
		return key;
	}

	/** Nobody needs the job any more: its file goes (a device that still needs it makes it again) */
	async drop(kindName: string, raw: unknown) {
		const kind = kindOf(kindName);
		const request = kind?.normalize(raw);
		if (!kind || !request) return;
		const key = keyOf(request);
		const path = jobPath(kind.kind, key);
		const { [`${kind.kind}/${key}`]: known, ...others } = parseDirect(loadJson<unknown>(DIRECT_KEY, null));
		this.direct = others;
		if (known) storeJson(DIRECT_KEY, others);
		this.used.delete(path);
		this.own.delete(path);
		this.files.set(path, null);
		await store.remove(path);
	}

	/** The page no longer shows it (the job stays for the other devices) */
	release(kindName: string, raw: unknown) {
		const kind = kindOf(kindName);
		const request = kind?.normalize(raw);
		if (kind && request) this.used.delete(jobPath(kind.kind, keyOf(request)));
	}

	/** What there is of a job now (reactive) */
	view(kindName: string, raw: unknown): JobView {
		const kind = kindOf(kindName);
		const request = kind?.normalize(raw);
		if (!kind || !request) return { job: null, care: { state: 'none' }, error: { code: 'refused' } };
		const path = jobPath(kind.kind, keyOf(request));
		const job = this.files.get(path) ?? null;
		const care = careOf(this.executors, kind.kind, clampEvery(kind, job?.every), this.now);
		const error = care.state === 'cared' ? (job?.error ?? null) : (this.own.get(path) ?? job?.error ?? null);
		return { job, care, error };
	}

	/**
	 * A result now: the browser itself where the kind allows it, else a hub that knows the kind and is connected
	 * (live channel `jobs`). An existing job file gets the result too. A server known to keep web pages out isn't tried
	 * from here, unless `fresh` (the user adds the feed).
	 */
	async ask(kindName: string, raw: unknown, { fresh = false } = {}): Promise<Outcome> {
		const kind = kindOf(kindName);
		const request = kind?.normalize(raw);
		if (!kind || !request) return { error: { code: 'refused', detail: 'request' } };
		let outcome: Outcome = { error: { code: 'unreachable', detail: 'none' } };
		const key = keyOf(request);
		if (kind.browser && !fresh && isBlocked(this.direct, `${kind.kind}/${key}`, Date.now())) outcome = { error: BLOCKED_ERROR };
		else if (kind.browser) {
			outcome = await new JobRunner({ store, net: browserNet, kinds: [kind], keepErrors: true }).answer(kind.kind, request);
			this.note(kind.kind, key, outcome);
			if ('result' in outcome) {
				this.own.delete(jobPath(kind.kind, keyOf(request)));
				return outcome;
			}
			// Not a feed: a hub would read the same
			if (outcome.error.code === 'invalid') return outcome;
		}
		// Read anew: a hub whose sign of life has just arrived isn't known to the page yet
		await this.loadExecutors();
		const ids = this.executors.filter((e) => e.kinds.includes(kind.kind)).map((e) => e.id);
		try {
			const reply = (await askDevice(ids, JOBS_CHANNEL, { kind: kind.kind, request } as unknown as Json)) as unknown as Outcome;
			if (reply && typeof reply === 'object' && 'result' in reply) {
				// Shown at once; the hub wrote it into the job file, which follows with the sync
				const path = jobPath(kind.kind, keyOf(request));
				const job = this.files.get(path);
				if (job) this.files.set(path, { ...job, result: reply.result, changed: reply.changed });
				this.own.delete(path);
				return reply;
			}
			if (reply && typeof reply === 'object' && 'error' in reply) return reply;
		} catch {
			// No hub connected or none answered: the job file stays the way
		}
		return outcome;
	}
}

export const jobs = new Jobs();
