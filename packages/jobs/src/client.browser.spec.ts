import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { jobs } from './client.svelte.js';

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
