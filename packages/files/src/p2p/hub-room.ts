import type { Link } from './link.js';
import type { NetworkRoom } from './network.js';

// The room of a group as a device with a ticket enters it (`meet.ts`): first the hub, directly; the room on the relays
// only when that fails – then for as long as the room is entered (the hub is reached through the relays as well, and
// gives the next ticket there).

/** A connection to the hub shorter than this isn't made again directly (the hub turned the device away) */
const STEADY = 30_000;

export class HubRoom implements NetworkRoom {
	private linkHandlers: ((link: Link, peerId: string) => void)[] = [];
	private unreachableHandlers: ((peerId: string) => void)[] = [];
	private relays: NetworkRoom | null = null;
	private hub: Link | null = null;
	private left = false;
	/** Settles once the hub was dialed (reached or not) */
	dialing: Promise<void>;

	/** `dial` reaches the hub (null: no ticket, or not reached), `fallback` enters the room on the relays */
	constructor(
		private dial: () => Promise<Link | null>,
		private fallback: () => NetworkRoom
	) {
		this.dialing = this.reach();
	}

	/** The hub was reached directly, the relays aren't used */
	get direct(): boolean {
		return !!this.hub;
	}

	private async reach() {
		const link = await this.dial().catch(() => null);
		if (this.left) return link?.close();
		if (!link) return this.toRelays();
		this.hub = link;
		const since = Date.now();
		link.onClose(() => {
			if (this.hub !== link) return;
			this.hub = null;
			if (this.left) return;
			if (Date.now() - since < STEADY) this.toRelays();
			else this.dialing = this.reach();
		});
		this.linkHandlers.forEach((handler) => handler(link, 'hub'));
	}

	private toRelays() {
		if (this.relays || this.left) return;
		this.relays = this.fallback();
		this.relays.onLink((link, peerId) => this.linkHandlers.forEach((handler) => handler(link, peerId)));
		this.relays.onUnreachable?.((peerId) => this.unreachableHandlers.forEach((handler) => handler(peerId)));
	}

	onLink(handler: (link: Link, peerId: string) => void) {
		this.linkHandlers.push(handler);
		if (this.hub) handler(this.hub, 'hub');
	}

	onUnreachable(handler: (peerId: string) => void) {
		this.unreachableHandlers.push(handler);
	}

	leave() {
		this.left = true;
		this.hub?.close();
		this.hub = null;
		this.relays?.leave();
	}
}
