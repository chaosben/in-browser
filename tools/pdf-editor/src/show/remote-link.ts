// The presentation over the suite's live channels: the display offers itself as the live session `present`
// (`offerLive` of `@in-browser/files/live-offer.js`: to the device sharing the PDF with this browser, or this user's
// other devices), and a remote control there talks to it on the channel `present` with the messages of
// `protocol.ts`. Nothing of it knows whether the other end is a guest or a device.

import type { Json } from '@in-browser/files/p2p/rpc.js';
import type { LiveEnd } from '@in-browser/files/p2p/live-ends.js';
import { channelLink, offerLive } from '@in-browser/files/live-offer.js';
import { fromDisplay, toDisplay, type FromDisplay, type ShowLink, type ToDisplay } from './protocol.js';
import type { DisplayController } from './display.svelte.js';

const CHANNEL = 'present';

/** The display's end of a remote control on `end` */
export const displayEndLink = (end: LiveEnd) => channelLink<ToDisplay, FromDisplay & Json>(end, CHANNEL, toDisplay) as ShowLink<ToDisplay, FromDisplay>;

/** A remote control's end on `end`: of the pointer's positions only the newest goes out */
export const controlEndLink = (end: LiveEnd) =>
	channelLink<FromDisplay, ToDisplay & Json>(end, CHANNEL, fromDisplay, (m) => (m.t === 'pointer' ? 'pointer' : undefined)) as ShowLink<FromDisplay, ToDisplay>;

/** Offers a display to remote controls (`offerLive`). Returns how to stop offering. */
export function offerRemote(display: DisplayController, path: string, title: string): () => void {
	return offerLive('present', path, title, (end) => {
		const link = displayEndLink(end);
		const detach = display.attach(link, { remote: true });
		return () => {
			detach();
			link.close();
		};
	});
}
