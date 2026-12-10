// The operating system's controls for what plays (lock screen, media keys, headphones) through the Media Session API,
// where the browser has it. The page calls it in an effect: it reads the player's piece and playing state and gives
// back what takes the handlers off again.

import type { Player } from './player.svelte.js';

export function mediaSession(player: Player, local: (action: () => void) => void = (a) => a()): () => void {
	if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return () => {};
	const session = navigator.mediaSession;
	const item = player.current;
	session.metadata = item ? new MediaMetadata({ title: item.name }) : null;
	session.playbackState = item ? (player.playing ? 'playing' : 'paused') : 'none';
	const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
		['play', () => local(() => player.play())],
		['pause', () => local(() => player.pause())],
		['previoustrack', () => local(() => player.previous())],
		['nexttrack', () => local(() => player.next())],
		['seekto', (d) => d.seekTime !== undefined && local(() => player.seek(d.seekTime!))]
	];
	for (const [action, handler] of handlers) {
		try {
			session.setActionHandler(action, handler);
		} catch {
			// An action this browser doesn't know
		}
	}
	return () => {
		for (const [action] of handlers) {
			try {
				session.setActionHandler(action, null);
			} catch {
				// as above
			}
		}
		session.metadata = null;
		session.playbackState = 'none';
	};
}
