// A connection to one other device, as the P2P sync needs it: ordered binary frames in both directions – encrypted
// from device to device over the meeting point (`meeting.ts`, `pass.ts`).

export interface Link {
	/** Resolves once the frame is handed over (and the send buffer has room again: backpressure) */
	send(frame: Uint8Array<ArrayBuffer>): Promise<void>;
	onFrame(handler: (frame: Uint8Array<ArrayBuffer>) => void): () => void;
	onClose(handler: () => void): () => void;
	close(): void;
	/** Stops using the connection without ending it (a sign-in both sides refuse): the other side isn't told, and the
	 * room doesn't meet the device anew every few seconds. Without it: `close` */
	idle?(): void;
	/** What both ends agreed on for this connection alone (the hash of its key exchange), the same string on both
	 * sides: the sign-in binds to it */
	fingerprints(): string;
	/** How the connection runs (diagnostics) */
	stats?(): Promise<ConnectionStats>;
}

export interface ConnectionStats {
	/** `meet`: through the meeting point */
	type: string;
	/** Round-trip time in ms */
	rtt: number | null;
}
