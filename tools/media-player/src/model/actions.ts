// What the overview and the player both offer: open a folder or a file, make a new playlist – each ends on the player
// of what was chosen.

import { navigate } from '@in-browser/brand/navigate.js';
import { toast } from '@in-browser/brand/ui/toast.svelte.js';
import { chooseFile } from '@in-browser/files/dialog.svelte.js';
import { write } from '@in-browser/files/fs.js';
import { filesErrorText } from '@in-browser/files/i18n/index.svelte.js';
import { emptyPlaylist, writePlaylist } from '@in-browser/media/playlist.js';
import { PLAYABLE_EXTENSIONS } from '@in-browser/media/sources.js';
import { playerUrl } from '#lib/brand.js';
import { m } from '#lib/i18n/index.js';
import { recent } from '#lib/model/recent.js';

export const play = (path: string) => navigate(playerUrl(path));

export async function openFolder(from = recent.lastFolder()) {
	const path = await chooseFile({ mode: 'folder', folder: from, accept: [], title: m.home.openFolderTitle });
	if (path) await play(path);
}

export async function openFile(from = recent.lastFolder()) {
	const path = await chooseFile({ mode: 'open', folder: from, accept: [...PLAYABLE_EXTENSIONS], title: m.home.openFileTitle });
	if (path) await play(path);
}

/** “New playlist …”: an empty `.m3u8` where the user says, then opened */
export async function createPlaylist(from = recent.lastFolder()) {
	const path = await chooseFile({ mode: 'save', folder: from, accept: ['.m3u8'], name: `${m.home.newPlaylistName}.m3u8`, title: m.home.newPlaylistTitle });
	if (!path) return;
	try {
		await write(path, writePlaylist(emptyPlaylist()));
		recent.usedFolderOf(path);
		await play(path);
	} catch (e) {
		console.error('[media-player] new playlist', e);
		toast(m.home.failed(filesErrorText(e)), 'error', 8000);
	}
}
