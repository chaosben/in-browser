// The servers the P2P sync reaches by itself – without the library, so the privacy page (`/data-protection`) can list them
// while it is prerendered. Changing them changes that page too (`project.md`).

/**
 * Where devices find each other. Two devices meet only on a relay both use, so the list is ours, not the library's
 * (its default is picked from a list that changes with its versions – devices on different versions of the site
 * would then wait in different places, online and without an error). The first five are what every version before
 * used; the rest is reserve for failures and rate limits of single relays. Dropped: `relay.primal.net` (refuses the
 * events Trystero sends, seen 2026-12-09 – nobody could meet there).
 * Changing it: keep the relays of the versions still in use (open tabs, installed apps, hubs before their
 * update) for a while, and only ever drop a few at a time.
 */
export const RELAYS: readonly string[] = [
	'wss://relay.mostro.network',
	'wss://relay.nostr.com',
	'wss://nostr.sathoarder.com',
	'wss://relay.nostr.net',
	'wss://relay.ditto.pub',
	'wss://relay.snort.social'
];
/** Tell each device its public address; several, so one failing server doesn't keep devices apart */
export const STUN: readonly string[] = ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'];
