import type { Link } from './link.js';

// How devices find each other: rooms, identified by a hash of a secret. Every other device in the same room shows up
// as a Link. The meeting point in the app (`meeting.ts`), one in memory in the browser specs.

export interface Network {
	/** `lane`: a connection of its own in the room, beside the main one (`meeting.ts`) */
	join(roomId: string, password: string, lane?: string): NetworkRoom;
	/** Whether the meeting point is reached. Returns how to stop listening. */
	onState?(handler: (state: NetworkState) => void): () => void;
}

export interface NetworkRoom {
	/** Called for every device that connects (also for those already there) */
	onLink(handler: (link: Link, peerId: string) => void): void;
	/** A device is in the room but no direct connection came about (e.g. blocked by the network) */
	onUnreachable?(handler: (peerId: string) => void): void;
	/** Tries the meeting point now when it waits to try again (the room was opened meanwhile) */
	retry?(): void;
	leave(): void;
}

/** `paused`: the meeting point passes nothing more on until `until` (its share of the day is used up) */
export type NetworkState = { state: 'connected' } | { state: 'unreachable' } | { state: 'paused'; until: number };
