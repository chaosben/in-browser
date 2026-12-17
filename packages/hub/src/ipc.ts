// Messages between the starter and the sync process it runs (Node IPC channel)

/** Starter → sync process */
export type ToPeer = { type: 'stop' };

/** Sync process → starter */
export type FromPeer =
	/** A device answered with another protocol version: look for an update now */
	{ type: 'outdated'; version: number };

/** Exit code of the sync process when its device was removed from the group (the starter doesn't restart it) */
export const EXIT_REMOVED = 3;

/** Environment variable in which the starter hands the pairing link to the sync process (not an argument: those show in the list of processes) */
export const PAIR_LINK = 'IN_BROWSER_PAIR_LINK';

/** Environment variable with the web server's settings of the instance as JSON (`WebConfig`, `web.ts`); unset: the hub
 * is no meeting point */
export const WEB_CONFIG = 'IN_BROWSER_HUB_WEB';
