// Offering something live to the other ends of this browser's connections (`p2p/live-ends.ts`), the same way for
// every tool: the device sharing a file with this browser (a guest share), else this user's other devices. The session
// (`{ kind, path, title }`, kinds in `live-sessions.ts`) is told every 10 s and again when a connection comes back; a
// control there talks to it on a channel of its own. Used by the PDF Editor's slides and the Media Player.

import type { Json } from './p2p/rpc.js';
import type { LiveEnd } from './p2p/live-ends.js';
import { connectionOf } from './path.js';

/** One end of a channel between two browsers, its messages checked on arrival */
export interface LiveLink<In, Out> {
	send(message: Out): void;
	onMessage(handler: (message: In) => void): () => void;
	close(): void;
}

/** A session tells itself this often (an end that came back hears it again) */
const ANNOUNCE_MS = 10_000;

/**
 * The channel `channel` on `end`: messages that `check` doesn't take are dropped; `latest` names a key for messages
 * of which only the newest needs to arrive (pointer positions).
 */
export function channelLink<In, Out extends Json>(end: LiveEnd, channel: string, check: (raw: unknown) => In | null, latest?: (message: Out) => string | undefined): LiveLink<In, Out> {
	const offs: (() => void)[] = [];
	return {
		send: (message) => end.send(channel, message, { latest: latest?.(message) }),
		onMessage(handler) {
			const off = end.onMessage(channel, (raw) => {
				const message = check(raw);
				if (message) handler(message);
			});
			offs.push(off);
			return off;
		},
		close: () => offs.splice(0).forEach((off) => off())
	};
}

/** The path of a file as the device sharing it names it (inside the share), or null for a file of this device */
function sharedPath(path: string): string | null {
	const place = connectionOf(path);
	return place?.id === 'share' ? place.inner : null;
}

/**
 * Offers the session `kind` of `path`: on the connection to the device sharing it with this browser, else to this
 * user's other devices (this tab takes the lead for that – only when there are any). `attach` is called once per end
 * and returns what lets go of it. Returns how to stop offering.
 */
export function offerLive(kind: string, path: string, title: string, attach: (end: LiveEnd) => () => void): () => void {
	let stopped = false;
	const cleanups: (() => void)[] = [];
	const attached = new Set<LiveEnd>();
	const inShare = sharedPath(path);

	const offer = (end: LiveEnd, at: string) => {
		const tell = (sessions: Json) => end.send('live', { sessions });
		if (!attached.has(end)) {
			attached.add(end);
			const detach = attach(end);
			// Heard again after the connection came back
			const off = end.onState(() => end.open && tell([{ kind, path: at, title }]));
			cleanups.push(() => {
				tell([]);
				off();
				detach();
			});
		}
		tell([{ kind, path: at, title }]);
	};

	void (async () => {
		if (inShare !== null) {
			const files = await import('./sources/share.js');
			const end = files.shareLiveEnd();
			if (!end || stopped) return;
			offer(end, inShare);
			const timer = setInterval(() => offer(end, inShare), ANNOUNCE_MS);
			cleanups.push(() => clearInterval(timer));
			return;
		}
		// A file of this device: its other devices may join (the live page leads, `takeLead`)
		const p2p = await import('./p2p/p2p.svelte.js');
		// Only with other devices to offer it to: taking the lead moves every connection of this browser to this page
		// (all rooms entered anew), which is for nothing when nobody could join
		for (let waited = 0; p2p.p2pStatus.view.state === 'off' && waited < 3000 && !stopped; waited += 250) await new Promise((r) => setTimeout(r, 250));
		if (stopped || p2p.p2pStatus.view.state !== 'online' || !p2p.p2pStatus.view.devices.length) return;
		await p2p.takeLead();
		if (stopped) return;
		const devices = () => p2p.liveEnds().filter((end) => end.peer.kind === 'device');
		for (const end of devices()) offer(end, path);
		cleanups.push(p2p.onLiveEnd((end) => end.peer.kind === 'device' && offer(end, path)));
		const timer = setInterval(() => devices().forEach((end) => offer(end, path)), ANNOUNCE_MS);
		cleanups.push(() => clearInterval(timer));
	})();

	return () => {
		stopped = true;
		cleanups.splice(0).forEach((cleanup) => cleanup());
	};
}
