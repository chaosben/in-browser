// The player and its remote controls over the suite's live channels: the player offers itself as the live session
// `play` (`offerLive`) with the folder its pieces are counted from, a control talks to it on the channel `play`.

import type { Json } from '@in-browser/files/p2p/rpc.js';
import type { LiveEnd } from '@in-browser/files/p2p/live-ends.js';
import { channelLink, offerLive } from '@in-browser/files/live-offer.js';
import type { ControlLink } from './control.svelte.js';
import type { Player, PlayerLink } from './player.svelte.js';
import { fromPlayer, toPlayer, type FromPlayer, type ToPlayer } from './protocol.js';

const CHANNEL = 'play';

const playerEndLink = (end: LiveEnd) => channelLink<ToPlayer, FromPlayer & Json>(end, CHANNEL, toPlayer) as PlayerLink;

/** A remote control's end on `end` */
export const controlEndLink = (end: LiveEnd) => channelLink<FromPlayer, ToPlayer & Json>(end, CHANNEL, fromPlayer, (m) => (m.t === 'seek' ? 'seek' : undefined)) as ControlLink;

/** Offers `player` to remote controls as the session of `folder` (the paths it tells are counted from there) */
export function offerPlayer(player: Player, folder: string, title: string): () => void {
	player.base = folder;
	const stop = offerLive('play', folder, title, (end) => {
		const link = playerEndLink(end);
		const detach = player.attach(link);
		return () => {
			detach();
			link.close();
		};
	});
	return () => {
		stop();
		player.base = null;
	};
}
