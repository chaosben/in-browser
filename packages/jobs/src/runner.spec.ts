import { describe, expect, it } from 'vitest';
import { devicePath, jobPath, kindFolder } from './job.js';
import { keyOf } from './frame.js';
import { feedKind } from './kinds/feed.js';
import { JobFailure, type Net } from './kinds/kind.js';
import { JobRunner, type JobStore } from './runner.js';

const MIN = 60_000;
const FEED = (title: string) => `<rss><channel><title>${title}</title><item><title>Entry</title><link>https://a.example/1</link></item></channel></rss>`;

function memoryStore(files: Record<string, string>) {
	const writes: string[] = [];
	const store: JobStore = {
		names: async (folder) => [...new Set(Object.keys(files).filter((p) => p.startsWith(folder + '/')).map((p) => p.slice(folder.length + 1).split('/')[0]))],
		read: async (path) => files[path] ?? null,
		write: async (path, text) => void ((files[path] = text), writes.push(path)),
		remove: async (path) => void delete files[path]
	};
	return { store, writes };
}

const net = (answers: Record<string, string | Error>): Net => ({
	async get(url) {
		const answer = answers[url];
		if (answer === undefined || answer instanceof Error) throw answer ?? new JobFailure('unreachable', 'HTTP 404');
		return { bytes: new TextEncoder().encode(answer), type: 'application/rss+xml', url };
	}
});

const job = (url: string, fields: Record<string, unknown> = {}) => JSON.stringify({ format: 1, kind: 'feed', request: { url }, every: 30 * MIN, wanted: Date.now(), ...fields });
const pathOf = (url: string) => jobPath('feed', keyOf(feedKind.normalize({ url })));

describe('JobRunner', () => {
	it('writes a job only when its result is new, and leaves alone what it may not touch', async () => {
		const a = 'https://a.example/feed';
		const b = 'https://b.example/feed';
		const files: Record<string, string> = {
			[pathOf(a)]: job(a, { extra: 'kept' }),
			[pathOf(b)]: job(b),
			// written by a newer version: untouched
			[jobPath('feed', 'ffffffffffffffff')]: JSON.stringify({ format: 99, kind: 'feed', request: { url: a }, every: 1, wanted: 0 }),
			// a conflict copy and a kind this version doesn't know
			[`${kindFolder('feed')}/${keyOf({ url: a })} (conflict Laptop).json`]: '{}',
			[jobPath('weather', '0000000000000000')]: '{"kind":"weather"}'
		};
		const newer = files[jobPath('feed', 'ffffffffffffffff')];
		const { store, writes } = memoryStore(files);
		let now = Date.now();
		const runner = new JobRunner({ store, net: net({ [a]: FEED('A'), [b]: new Error('boom') }), device: { id: 'node1', name: 'Server' }, now: () => now });
		await runner.tick();
		// Its sign of life comes first: a page asks only an executor it knows
		expect(writes[0]).toBe(devicePath('node1'));
		const done = JSON.parse(files[pathOf(a)]);
		expect(done).toMatchObject({ extra: 'kept', result: { title: 'A' } });
		// One kind's error doesn't stop the pass: it is the job's error, the next job was done
		expect(JSON.parse(files[pathOf(b)]).error).toMatchObject({ code: 'unreachable' });
		expect(files[jobPath('feed', 'ffffffffffffffff')]).toBe(newer);
		expect(files[jobPath('weather', '0000000000000000')]).toBe('{"kind":"weather"}');
		expect(Object.keys(files).some((p) => p.includes('conflict'))).toBe(false);
		expect(JSON.parse(files[devicePath('node1')])).toMatchObject({ name: 'Server', kinds: ['feed', 'weather'] });

		// The same result and the same error again: no job written (only the sign of life, at its pace)
		writes.length = 0;
		now += 31 * MIN;
		await runner.tick();
		expect(writes).toEqual([devicePath('node1')]);
	});

	it('removes a job nobody wants any more, and a browser never tidies', async () => {
		const a = 'https://a.example/feed';
		const old = { [pathOf(a)]: job(a, { wanted: Date.now() - 31 * 24 * 60 * MIN }), [`${kindFolder('feed')}/x (conflict).json`]: '{}' };
		const browser = memoryStore({ ...old });
		await new JobRunner({ store: browser.store, net: net({}), keepErrors: true }).tick();
		expect((await Promise.all(Object.keys(old).map((p) => browser.store.read(p)))).every((t) => t !== null)).toBe(true);
		const files: Record<string, string> = { ...old };
		await new JobRunner({ store: memoryStore(files).store, net: net({}), device: { id: 'n', name: 'n' } }).tick();
		expect(files).toEqual({});
	});

	it('answers a live request by doing the job now and writing its file', async () => {
		const a = 'https://a.example/feed';
		const files: Record<string, string> = { [pathOf(a)]: job(a, { changed: Date.now(), result: { title: 'old', entries: [] } }) };
		const runner = new JobRunner({ store: memoryStore(files).store, net: net({ [a]: FEED('New') }), device: { id: 'n', name: 'n' } });
		const outcome = await runner.answer('feed', { url: a });
		expect(outcome).toMatchObject({ result: { title: 'New' } });
		expect(JSON.parse(files[pathOf(a)]).result.title).toBe('New');
		expect(await runner.answer('feed', { url: 'http://insecure.example/' })).toEqual({ error: { code: 'refused', detail: 'request' } });
	});
});
