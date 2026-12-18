import { describe, expect, it } from 'vitest';
import { beginVersion, keepNewest, listVersions, versionDataPath, type VersionStore } from './versions.js';

/** A version store in memory: paths → bytes */
function memoryStore(): VersionStore {
	const files = new Map<string, Uint8Array>();
	return {
		names: async (path) => [...new Set([...files.keys()].filter((p) => p.startsWith(path === '/' ? '/' : `${path}/`)).map((p) => p.slice(path === '/' ? 1 : path.length + 1).split('/')[0]))],
		read: async (path) => new File([files.get(path)! as BlobPart], 'f'),
		write: async (path) => {
			const chunks: Uint8Array[] = [];
			return new WritableStream<Uint8Array>({
				write: (chunk) => void chunks.push(chunk),
				close: () => void files.set(path, new Uint8Array(chunks.flatMap((c) => [...c])))
			});
		},
		remove: async (path) => {
			for (const p of [...files.keys()]) if (p === path || p.startsWith(`${path}/`)) files.delete(p);
		},
		stat: async (path) => (files.has(path) ? { kind: 'file', size: files.get(path)!.length, modified: 0 } : null)
	} as VersionStore;
}

describe('earlier versions', () => {
	it('keeps only the newest version of each path', async () => {
		const store = memoryStore();
		const keep = async (path: string, content: string, time: number) => {
			const entry = await beginVersion(store, { path, reason: 'replaced', size: content.length, modified: time }, time);
			const writer = (await store.write(versionDataPath(entry))).getWriter();
			await writer.write(new TextEncoder().encode(content));
			await writer.close();
		};
		await keep('/a.pdf', 'first', 1_000_000);
		await keep('/b.md', 'only', 2_000_000);
		await keep('/a.pdf', 'second', 3_000_000);
		await keep('/a.pdf', 'third', 4_000_000);

		await keepNewest(store);

		const left = await listVersions(store);
		expect(left.map((v) => [v.path, v.time])).toEqual([
			['/a.pdf', 4_000_000],
			['/b.md', 2_000_000]
		]);
		expect(await (await store.read(versionDataPath(left[0].entry))).text()).toBe('third');
	});
});
