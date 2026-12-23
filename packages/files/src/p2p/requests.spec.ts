import { describe, expect, it } from 'vitest';
import { FilesError } from '../entry.js';
import { Requests, type RequestMessage } from './requests.js';

/** Tabs of one browser: a message reaches every other tab, never its own */
function browser() {
	const open: Requests<string>[] = [];
	return {
		tab() {
			const tab: Requests<string> = new Requests<string>((message: RequestMessage<string>) => {
				for (const other of open) if (other !== tab) queueMicrotask(() => open.includes(other) && other.receive(structuredClone(message)));
			});
			open.push(tab);
			return tab;
		},
		close: (tab: Requests<string>) => void open.splice(open.indexOf(tab), 1)
	};
}

const settle = () => new Promise((r) => setTimeout(r, 5));

describe('requests to the tab that syncs', () => {
	// Regression (2026-12-23): “Connect” pressed while the page's sync was still starting waited for ever
	it('wait for a sync that is only starting, in this tab or another, and run once', async () => {
		const { tab } = browser();
		const [a, b] = [tab(), tab()];
		const ran: string[] = [];
		const own = a.ask('join');
		const other = b.ask('invite');
		await settle();
		a.serve(async (action) => (ran.push(action), `${action} done`));
		expect(await own).toBe('join done');
		expect(await other).toBe('invite done');
		expect(await b.ask('share')).toBe('share done');
		expect(ran).toEqual(['join', 'invite', 'share']);
	});

	it('fail when the tab that took them goes – never a second time in the next one', async () => {
		const { tab, close } = browser();
		const [a, b] = [tab(), tab()];
		a.serve(() => new Promise(() => {}));
		const taken = b.ask('createGroup');
		const failed = expect(taken).rejects.toThrow('closed');
		await settle();
		close(a);
		const late = b.ask('invite');
		const ran: string[] = [];
		b.serve(async (action) => void ran.push(action));
		await failed;
		await late;
		expect(ran).toEqual(['invite']);
	});

	it('bring back what went wrong with files as such', async () => {
		const { tab } = browser();
		const [a, b] = [tab(), tab()];
		a.serve(async () => Promise.reject(new FilesError('offline', '/x')));
		await expect(b.ask('live')).rejects.toMatchObject({ code: 'offline', path: '/x' });
	});
});
