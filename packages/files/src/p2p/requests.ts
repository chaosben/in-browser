import { FilesError, type FilesErrorCode } from '../entry.js';

// What the pages of a browser ask of the sync: one tab runs it (the lead), the others hand their requests over on a
// channel. A request waits until a tab has taken it – also when the sync is only starting, in this tab or another:
// one asked too early was lost before, and connecting a device then waited for ever (2026-12-23). It is taken once;
// when the tab that took it goes, it fails instead of running a second time.

export type RequestMessage<A> =
	| { request: A; id: string }
	/** The leading tab works on it */
	| { taken: string }
	| { reply: string; value?: unknown; error?: string; code?: FilesErrorCode; path?: string }
	/** The sync of a tab has started: what nobody has taken is asked again */
	| { ready: true };

interface Waiting<A> {
	action: A;
	taken: boolean;
	resolve: (value: unknown) => void;
	reject: (error: Error) => void;
}

export class Requests<A> {
	private waiting = new Map<string, Waiting<A>>();
	private run: ((action: A) => Promise<unknown>) | null = null;

	constructor(private post: (message: RequestMessage<A>) => void) {}

	ask(action: A): Promise<unknown> {
		if (this.run) return this.run(action);
		const id = crypto.randomUUID();
		return new Promise((resolve, reject) => {
			this.waiting.set(id, { action, taken: false, resolve, reject });
			this.post({ request: action, id });
		});
	}

	/** This tab's sync has started: it does what is asked from now on, and what waited */
	serve(run: (action: A) => Promise<unknown>) {
		this.run = run;
		this.post({ ready: true });
		for (const [id, w] of this.left()) {
			this.waiting.delete(id);
			run(w.action).then(w.resolve, w.reject);
		}
	}

	/** This tab no longer leads */
	stop() {
		this.run = null;
	}

	/** A message of another tab */
	receive(message: RequestMessage<A>) {
		if ('request' in message) {
			if (!this.run) return;
			const { id } = message;
			this.post({ taken: id });
			this.run(message.request).then(
				(value) => this.post({ reply: id, value }),
				(error: unknown) =>
					this.post({
						reply: id,
						error: error instanceof Error ? error.message : String(error),
						...(error instanceof FilesError ? { code: error.code, path: error.path } : {})
					})
			);
		} else if ('taken' in message) {
			const w = this.waiting.get(message.taken);
			if (w) w.taken = true;
		} else if ('reply' in message) {
			const w = this.waiting.get(message.reply);
			this.waiting.delete(message.reply);
			if (message.error !== undefined) w?.reject(message.code ? new FilesError(message.code, message.path ?? '/') : new Error(message.error));
			else w?.resolve(message.value);
		} else for (const [id, w] of this.left()) this.post({ request: w.action, id });
	}

	/** What nobody has taken yet. Another tab leads now: what the one before had taken gets no answer any more. */
	private left(): [string, Waiting<A>][] {
		for (const [id, w] of [...this.waiting]) {
			if (!w.taken) continue;
			this.waiting.delete(id);
			w.reject(new Error('The page that synced was closed'));
		}
		return [...this.waiting];
	}
}
