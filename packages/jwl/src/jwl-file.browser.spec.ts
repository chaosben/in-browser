import { describe, expect, it } from 'vitest';
import { jwlBlob, newPlaylist, readJwl } from './jwl-file.js';
import { mergeFiles, sameContent } from './merge.js';
import initSqlJs from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { bookmarkKey, inputKey, locKey, mediaKey, playlistKey, playlistTarget } from './model.js';
import { doc, inNewFormat, sample, template } from './testing.js';

// Writing a backup and reading it back gives the same data and the files byte for byte; the hidden mark in-browser
// wrote into merged backups until 2026-11-26 is dropped.

describe('JW Library files', () => {
	it('reads back what it wrote: data and files, without merge marks', async () => {
		const { data, files } = sample(['n1', 'n2']);
		const mark = { ...doc, document: 1, issue: 0, keySymbol: 'in-browser-merge', language: null, title: 'result-1' };
		data.locations.set(locKey(mark), mark);
		const blob = await jwlBlob({ kind: 'backup', name: '', deviceName: 'test', data, template: await template(), files });
		const read = await readJwl(blob);
		expect(read.kind).toBe('backup');
		expect([...read.data.locations.values()].some((l) => l.keySymbol === 'in-browser-merge')).toBe(false);
		expect(read.data.warnings).toEqual([]);
		expect(sameContent(read.data, data)).toBe(true);
		expect(read.data.locations.get(locKey(doc))?.title).toBe('Article');
		expect(new Uint8Array(await read.files.get('a'.repeat(64))!.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4, 5]));
		expect(read.manifest.userDataBackup?.schemaVersion).toBe(16);
	});

	// JW Library for iOS writes a file's hash without the leading zero of each byte: the same picture from two
	// devices is one file and one item, and each file keeps its hash as it came.
	it('takes a file’s hash in both notations for the same file', async () => {
		const full = '0a1b'.repeat(16);
		const short = 'a1b'.repeat(16);
		const written = async (hash: string) => {
			const { data, files } = sample(['n1']);
			const [[old, media]] = [...data.media];
			const key = mediaKey(hash);
			data.media = new Map([[key, { ...media, hash }]]);
			for (const item of data.playlists.values()) item.media = [{ hash: key, ticks: item.media[0].ticks }];
			return readJwl(await jwlBlob({ kind: 'backup', name: '', deviceName: 'test', data, template: await template(), files: new Map([[key, files.get(old)!]]) }));
		};
		const a = await written(full);
		const b = await written(short);
		expect([...a.data.media.values()].map((m) => m.hash)).toEqual([full]);
		expect([...b.data.media.values()].map((m) => m.hash)).toEqual([short]);
		expect([...a.files.keys()]).toEqual([short]);
		const merged = mergeFiles({ name: 'a', time: 1, data: a.data }, { name: 'b', time: 2, data: b.data }, a.files).data;
		expect(merged.playlists.size).toBe(1);
		expect([...merged.media.keys()]).toEqual([short]);
	});

	// Since January 2027 JW Library writes `?UNKNOWN?` where it left a place's specialty and edition empty, and media
	// into a folder: taken as different places, every input field, bookmark and playlist item there came twice.
	describe('the format since January 2027', () => {
		async function both() {
			const { data, files } = sample(['n1', 'n2']);
			const loc = locKey(doc);
			data.marks.set('m2', { guid: 'm2', loc, color: 2, style: 0, version: 1, ranges: [{ blockType: 1, identifier: 3, start: 0, end: 4 }] });
			data.notes.set('n3', { ...data.notes.get('n2')!, guid: 'n3', loc });
			const field = { loc, tag: 'tt1', value: 'Answer' };
			data.inputs.set(inputKey(field), field);
			const bookmark = { publication: loc, slot: 0, loc, title: 'Place', snippet: null, blockType: 0, blockId: null };
			data.bookmarks.set(bookmarkKey(bookmark), bookmark);
			const item = { label: 'Song', startTrim: null, endTrim: null, accuracy: 1, endAction: 0, thumbnail: 'a'.repeat(64), locations: [{ loc, type: 2, baseTicks: 10 }], media: [], markers: [] };
			const key = playlistKey(item, data.playlists);
			data.playlists.set(key, item);
			data.tagMaps.push({ tag: '2|Talk', target: playlistTarget(key), position: 1 });
			const blob = await jwlBlob({ kind: 'backup', name: '', deviceName: 'test', data, template: await template(), files });
			return { old: await readJwl(blob), recent: await readJwl(await inNewFormat(blob)) };
		}

		it('is the same content as the format before, merged either way', async () => {
			const { old, recent } = await both();
			for (const [mine, incoming] of [
				[old, recent],
				[recent, old]
			]) {
				const { data, stats } = mergeFiles({ name: 'mine', time: 1, data: mine.data }, { name: 'incoming', time: 2, data: incoming.data }, mine.files);
				expect(stats.conflicts).toBe(0);
				expect(sameContent(data, mine.data)).toBe(true);
				expect([data.locations.size, data.inputs.size, data.bookmarks.size, data.playlists.size]).toEqual([2, 1, 1, 2]);
			}
		});

		it('is written back in the format before, with everything in it', async () => {
			const { old, recent } = await both();
			const read = await readJwl(await jwlBlob({ kind: 'backup', name: '', deviceName: 'test', data: recent.data, template: recent.database, files: recent.files }));
			expect(sameContent(read.data, old.data)).toBe(true);
			expect(read.data.warnings).toEqual([]);
			expect(read.manifest.version).toBe(1);
			expect([...read.data.media.values()].map((m) => m.path)).toEqual(['picture.jpg']);
			expect(new Uint8Array(await read.files.get('a'.repeat(64))!.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4, 5]));
			const db = new (await initSqlJs({ locateFile: () => sqlWasmUrl })).Database(read.database);
			expect(db.exec("SELECT name FROM sqlite_master WHERE name IN ('_sqlx_migrations', 'IX_Location_Key')")).toEqual([]);
			expect(db.exec('SELECT LocationId FROM Location WHERE Specialty IS NOT NULL OR Edition IS NOT NULL')).toEqual([]);
			db.close();
		});
	});

	it('writes a new, empty playlist from JW Library’s schema, named as asked', async () => {
		const read = await readJwl(await newPlaylist('Talk'));
		expect(read.kind).toBe('playlist');
		expect(read.manifest.name).toBe('Talk.jwlplaylist');
		expect([...read.data.tags.values()]).toEqual([{ type: 2, name: 'Talk' }]);
		expect(read.data.schema).toBe(16);
	});
});
