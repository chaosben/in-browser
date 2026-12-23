import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { remove, write } from '@in-browser/files/fs.js';
import { askDevice } from '@in-browser/files/p2p/p2p.svelte.js';
import { jobs } from './client.svelte.js';
import { devicePath } from './job.js';

vi.mock('@in-browser/files/p2p/p2p.svelte.js', { spy: true });

// A feed server that keeps web pages out is asked once, not again and again; being offline is never taken for it.

const FEED = '<rss><channel><title>News</title><item><title>Entry</title></item></channel></rss>';
let server: 'blocked' | 'offline' | 'open';
let asked: string[];

beforeEach(() => {
	localStorage.removeItem('jobs:direct');
	asked = [];
	vi.spyOn(window, 'fetch').mockImplementation(async (_url, init) => {
		asked.push(init?.mode ?? 'cors');
		if (server === 'open') return new Response(FEED);
		if (server === 'blocked' && init?.mode === 'no-cors') return new Response();
		throw new TypeError('Failed to fetch');
	});
});
afterEach(() => vi.restoreAllMocks());

it('asks a server that keeps web pages out only once, unless the feed is added anew', async () => {
	const feed = { url: 'https://blocked.example/feed' };
	server = 'blocked';
	const refused = { error: { code: 'unreachable', detail: 'blocked' } };
	expect(await jobs.ask('feed', feed)).toEqual(refused);
	expect(asked).toEqual(['cors', 'no-cors']);
	expect(await jobs.ask('feed', feed)).toEqual(refused);
	expect(asked).toHaveLength(2);

	// The page's own rounds leave it alone too, and the widget still learns why there is nothing
	const stop = jobs.watch();
	await jobs.want('feed', feed);
	await vi.waitFor(() => expect(jobs.view('feed', feed).error).toEqual(refused.error), { timeout: 5000 });
	stop();
	expect(asked).toHaveLength(2);

	server = 'open';
	expect(await jobs.ask('feed', feed, { fresh: true })).toMatchObject({ result: { title: 'News' } });
	expect(await jobs.ask('feed', feed)).toMatchObject({ result: { title: 'News' } });
	await jobs.drop('feed', feed);
	expect(localStorage.getItem('jobs:direct')).toBe('{}');
});

it('tries again after being offline', async () => {
	const feed = { url: 'https://offline.example/feed' };
	server = 'offline';
	expect(await jobs.ask('feed', feed)).toMatchObject({ error: { detail: 'browser' } });
	server = 'open';
	expect(await jobs.ask('feed', feed)).toMatchObject({ result: { title: 'News' } });
});

// Regression (2026-12-23): “Refresh” right after the first result asked nobody – the page had not read the hub's sign
// of life yet
it('asks a hub whose sign of life has only just arrived', async () => {
	server = 'offline';
	vi.mocked(askDevice).mockResolvedValue({ result: { title: 'From the hub' }, changed: 1 });
	await write(devicePath('HUB1'), JSON.stringify({ name: 'Hub', kinds: ['feed'], seen: Date.now() }));
	expect(await jobs.ask('feed', { url: 'https://hub.example/feed' })).toMatchObject({ result: { title: 'From the hub' } });
	expect(vi.mocked(askDevice).mock.lastCall?.[0]).toEqual(['HUB1']);
	await remove('/.apps');
});
