import { canonical, DEVICE_NAME, DEVICES, devicePath, JOB_NAME, jobPath, kindFolder, parseExecutor, parseJob, pastOr, type Job, type JobError } from './job.js';
import { clampEvery, isDue, isExpired, keyOf, livenessPace, offsetOf } from './frame.js';
import { KINDS } from './kinds/index.js';
import { toJobError, type Kind, type Net } from './kinds/kind.js';

// Does jobs: the hub all of them, a browser only those of its page that nobody looks after. The same in both,
// over a small store (the hub's folder, the browser's file system). A job file changes only with a new result
// or a new error, so nothing unchanged travels.

export interface JobStore {
	/** Names in a folder, `[]` when it isn't there */
	names(folder: string): Promise<string[]>;
	/** `null` when it isn't there */
	read(path: string): Promise<string | null>;
	write(path: string, text: string): Promise<void>;
	remove(path: string): Promise<void>;
}

/** What came of a run */
export type Outcome = { result: unknown; changed: number } | { error: JobError };

export interface RunnerOptions {
	store: JobStore;
	net: Net;
	/** The kinds it does (all known ones by default; a function: asked anew for each pass) */
	kinds?: readonly Kind[] | (() => readonly Kind[]);
	/** An executor that signs its life and tidies the folder (the hub); a browser has none */
	device?: { id: string; name: string };
	/** Only these jobs (a browser: those its page shows) */
	only?: (kind: string, key: string) => boolean;
	/** Errors are kept to the caller (a browser: its fetch fails where a hub's wouldn't) */
	keepErrors?: boolean;
	/** Each run's outcome */
	onOutcome?: (kind: string, key: string, outcome: Outcome) => void;
	/** Wait meanwhile (the sync is busy) */
	paused?: () => boolean;
	now?: () => number;
	log?: (...args: unknown[]) => void;
	/** What a pass does, step by step (the hub's debug log): jobs waiting for the sync, each run and its outcome */
	trace?: (event: string, data: Record<string, unknown>) => void;
}

/** Signs of life of executors gone this long are removed (the longest a job is kept) */
const DEVICE_KEEP = Math.max(...KINDS.map((k) => k.keep));
/** The same job is done at once on a live request at most this often; else the last answer */
const ASK_PACE = 60_000;

export class JobRunner {
	private readonly now: () => number;
	/** When this executor last checked a job (path → ms), not synced */
	private readonly checked = new Map<string, number>();
	private readonly answers = new Map<string, { at: number; outcome: Outcome }>();
	private seenWritten = 0;
	private running: Promise<void> | null = null;

	constructor(private readonly options: RunnerOptions) {
		this.now = options.now ?? Date.now;
	}

	private get kinds(): readonly Kind[] {
		const kinds = this.options.kinds ?? KINDS;
		return typeof kinds === 'function' ? kinds() : kinds;
	}

	/** One pass over the jobs (a pass already running is waited for, not doubled) */
	tick(): Promise<void> {
		if (this.running) this.options.trace?.('busy', { note: 'the last pass is still running' });
		this.running ??= this.pass().finally(() => (this.running = null));
		return this.running;
	}

	private async pass() {
		const { store, device, only } = this.options;
		let shortest = Infinity;
		let waiting = 0;
		for (const kind of this.kinds) {
			const folder = kindFolder(kind.kind);
			let count = 0;
			for (const name of await store.names(folder)) {
				// A file still arriving
				if (name.startsWith('.')) continue;
				const path = `${folder}/${name}`;
				if (!JOB_NAME.test(name)) {
					// A conflict copy or a leftover: only an executor that tidies removes it
					if (device) await this.safely(() => store.remove(path));
					continue;
				}
				const key = name.slice(0, -'.json'.length);
				if (only && !only(kind.kind, key)) continue;
				const text = await store.read(path);
				const job = text === null ? null : parseJob(text, kind.kind);
				if (!job) continue;
				if (isExpired(job, kind, this.now())) {
					if (device) await this.safely(() => store.remove(path));
					continue;
				}
				if (++count > kind.maxJobs) continue;
				const every = clampEvery(kind, job.every);
				shortest = Math.min(shortest, every);
				if (this.options.paused?.()) {
					waiting++;
					continue;
				}
				const offset = device ? offsetOf(device.id, every) : 0;
				if (!isDue(job, every, this.checked.get(path), this.now(), offset)) continue;
				this.checked.set(path, this.now());
				// Known as an executor before its first result comes: a page asks only those it knows
				if (device) await this.sign(shortest);
				await this.execute(kind, key, job);
			}
		}
		if (waiting) this.options.trace?.('paused', { jobs: waiting });
		if (device) await this.signs(shortest);
	}

	/** Writes this executor's sign of life when it is due (while it has jobs) */
	private async sign(shortest: number) {
		const { store, device } = this.options;
		const now = this.now();
		if (!device || shortest === Infinity || now - this.seenWritten < livenessPace(shortest)) return;
		this.seenWritten = now;
		await this.safely(() => store.write(devicePath(device.id), JSON.stringify({ name: device.name, kinds: this.kinds.map((k) => k.kind), seen: now })));
	}

	/** Its sign of life; those of executors long gone are removed */
	private async signs(shortest: number) {
		const { store, device } = this.options;
		if (!device) return;
		await this.sign(shortest);
		const now = this.now();
		for (const name of await store.names(DEVICES)) {
			if (name.startsWith('.') || name === `${device.id}.json`) continue;
			const path = `${DEVICES}/${name}`;
			const text = DEVICE_NAME.test(name) ? await store.read(path) : null;
			const executor = text === null ? null : parseExecutor(text);
			if (!executor || now - pastOr(executor.seen, now, now) > DEVICE_KEEP) await this.safely(() => store.remove(path));
		}
	}

	/** Does a job and writes what is new into its file (read again first: a tool may have changed it meanwhile) */
	private async execute(kind: Kind, key: string, job: Job): Promise<Outcome> {
		const started = this.now();
		this.options.trace?.('run', { kind: kind.kind, key });
		const outcome = await this.attempt(kind, job.request);
		this.options.trace?.('error' in outcome ? 'error' : 'done', {
			kind: kind.kind,
			key,
			ms: this.now() - started,
			...('error' in outcome ? { error: outcome.error } : {})
		});
		this.options.onOutcome?.(kind.kind, key, outcome);
		if ('error' in outcome && this.options.keepErrors) return outcome;
		const path = jobPath(kind.kind, key);
		const text = await this.options.store.read(path);
		const fresh = text === null ? null : parseJob(text, kind.kind);
		// Dropped meanwhile: it stays dropped
		if (!fresh) return outcome;
		let next: Job;
		if ('result' in outcome) {
			if (!fresh.error && canonical(fresh.result) === canonical(outcome.result)) return outcome;
			next = { ...fresh, result: outcome.result, changed: outcome.changed };
			delete next.error;
		} else {
			if (canonical(fresh.error) === canonical(outcome.error)) return outcome;
			next = { ...fresh, error: outcome.error, changed: this.now() };
		}
		await this.safely(() => this.options.store.write(path, JSON.stringify(next)));
		return outcome;
	}

	private async attempt(kind: Kind, raw: unknown): Promise<Outcome> {
		const request = kind.normalize(raw);
		if (!request) return { error: { code: 'refused', detail: 'request' } };
		try {
			const result = await kind.run(request, this.options.net);
			if (JSON.stringify(result).length > kind.maxResult) return { error: { code: 'invalid', detail: 'too large' } };
			return { result, changed: this.now() };
		} catch (e) {
			return { error: toJobError(e) };
		}
	}

	/**
	 * A request on a live channel: checked like a job; when its job file exists, that job is done now and its file
	 * written here (one writer, no conflict copies). The same job at most once a minute at once, else the last answer.
	 */
	async answer(kindName: string, raw: unknown): Promise<Outcome> {
		const kind = this.kinds.find((k) => k.kind === kindName);
		const request = kind?.normalize(raw);
		if (!kind || !request) return { error: { code: 'refused', detail: 'request' } };
		const key = keyOf(request);
		const last = this.answers.get(`${kind.kind}/${key}`);
		if (last && this.now() - last.at < ASK_PACE) return last.outcome;
		const path = jobPath(kind.kind, key);
		const text = await this.options.store.read(path);
		const job = text === null ? null : parseJob(text, kind.kind);
		const outcome = job ? (this.checked.set(path, this.now()), await this.execute(kind, key, job)) : await this.attempt(kind, request);
		for (const [k, a] of this.answers) if (this.now() - a.at >= ASK_PACE) this.answers.delete(k);
		this.answers.set(`${kind.kind}/${key}`, { at: this.now(), outcome });
		return outcome;
	}

	private async safely(step: () => Promise<void>) {
		try {
			await step();
		} catch (e) {
			this.options.log?.('[jobs]', e instanceof Error ? e.message : e);
		}
	}
}
