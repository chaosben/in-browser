import { describe, expect, it } from 'vitest';
import { entryOf, entryPath, locationOf, parsePlaylist, writePlaylist } from './playlist.js';

describe('playlists', () => {
	// Written by other programs: whatever this suite doesn't understand comes back byte for byte
	it.each([
		['header, titles and durations', '#EXTM3U\n#EXTINF:5,Beach\nHoliday/beach.jpg\n#EXTINF:-1,Song\nmusic/song.mp3\n'],
		['tags of other programs and their order', '#EXTM3U\n#PLAYLIST:Mine\n#EXTVLCOPT:start-time=4\n#EXTINF:-1 tvg-id="x" logo="a,b",Radio\nhttp://example.org/stream\n\n#EXTALB:Album\nC:\\Music\\Lied.mp3\n# a comment at the end\n'],
		['CRLF, umlauts and a byte order mark, no final line break', '\uFEFF#EXTM3U\r\n#EXTINF:3,Größe\r\n../Bilder/Übersicht.png\r\n/Musik/Lied.flac'],
		['locations only', 'a.mp3\nb.mp3\n']
	])('%s survive reading and writing', (_, text) => {
		expect(writePlaylist(parsePlaylist(text))).toBe(text);
	});

	it('changes only what was changed: a new duration, an entry taken out, one added', () => {
		const list = parsePlaylist('#EXTM3U\n#EXTVLCOPT:x\n#EXTINF:5,Beach\nbeach.jpg\nsong.mp3\n');
		expect(list.entries.map((e) => [e.seconds, e.title, e.location])).toEqual([
			[5, 'Beach', 'beach.jpg'],
			[null, null, 'song.mp3']
		]);
		list.entries[0].seconds = 8;
		list.entries.splice(1, 1);
		list.entries.push(entryOf('/Photos/Trip/b.jpg', '/Photos/Lists'));
		expect(writePlaylist(list)).toBe('#EXTM3U\n#EXTVLCOPT:x\n#EXTINF:8,Beach\nbeach.jpg\n../Trip/b.jpg\n');
	});

	it('finds the files of the suite and leaves the rest alone', () => {
		const folder = '/Photos/Lists';
		expect(entryPath('a.jpg', folder)).toBe('/Photos/Lists/a.jpg');
		expect(entryPath('../Trip/b.jpg', folder)).toBe('/Photos/Trip/b.jpg');
		expect(entryPath('Sub\\c.jpg', folder)).toBe('/Photos/Lists/Sub/c.jpg');
		expect(entryPath('/Music/d.mp3', folder)).toBe('/Music/d.mp3');
		for (const other of ['https://example.org/x.mp3', 'C:\\Music\\x.mp3', 'file:///home/x.mp3', '//server/x.mp3']) expect(entryPath(other, folder)).toBeNull();
		expect(locationOf('/Music/d.mp3', '/')).toBe('Music/d.mp3');
		expect(locationOf('/Photos/Lists/a.jpg', '/Photos/Lists')).toBe('a.jpg');
	});
});
