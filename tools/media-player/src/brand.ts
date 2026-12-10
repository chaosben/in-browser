import { resolve } from '$app/paths';

/** The player of a folder, playlist or file (`start`: a piece of a folder to begin with) */
export function playerUrl(path: string) {
	return `${resolve('/media-player/player')}?path=${encodeURIComponent(path)}`;
}
