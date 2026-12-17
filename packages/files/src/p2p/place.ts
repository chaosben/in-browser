// Where devices meet: the site's own meeting point, or – named by its host – a hub that is one (`packages/meet`,
// the hub's `web.ts`). A place is written as the host a user types, with a port where it isn't 443
// (`hub.example.org`, `hub.example.org:8443`); the site is `null`.

const HOST = /^(?=.{1,253}(?::|$))[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]{1,5})?$/;
/** On this computer: reached without TLS (a browser lets a page do that, and a certificate for it can't be had) */
const LOOPBACK = /^(localhost|127\.0\.0\.1)(:|$)/;

/** The host in what was typed or pasted – a bare host or an address (`https://hub.example.org/…`); `null` for anything else */
export function parseHost(text: string): string | null {
	const typed = text.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '');
	return HOST.test(typed) ? typed : null;
}

/** Where a hub's meeting point is entered (`wss:`) */
export const meetOrigin = (host: string) => `${LOOPBACK.test(host) ? 'ws' : 'wss'}://${host}`;
/** Where a hub's pages are (`https:`): what it says about itself, the address of four words */
export const webOrigin = (host: string) => `${LOOPBACK.test(host) ? 'http' : 'https'}://${host}`;

/** The place a link names (`…&at=hub.example.org`); `null`: the site */
export function placeOf(text: string): string | null {
	const at = /[#&?]at=([^&\s]+)/.exec(text)?.[1];
	return at ? parseHost(decodeURIComponent(at)) : null;
}

/** What a link carries for a place other than the site */
export const atParam = (host: string | null | undefined) => (host ? `&at=${encodeURIComponent(host)}` : '');

/** What a hub says about itself at `/` */
export interface HubInfo {
	app: 'in-browser-hub';
	services: string[];
	/** The hub's device, once it is one of somebody's devices */
	device: string | null;
	/** Whether the access key that was shown is one of its friends' */
	friend?: boolean;
}

/** Asks the hub at `host` who it is; `null` when nothing answers there as a hub */
export async function askHub(host: string, key?: string): Promise<HubInfo | null> {
	try {
		const response = await fetch(`${webOrigin(host)}/${key ? `?key=${encodeURIComponent(key)}` : ''}`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
		const info = (await response.json()) as HubInfo;
		return response.ok && info?.app === 'in-browser-hub' && Array.isArray(info.services) && info.services.includes('meet') ? info : null;
	} catch {
		return null;
	}
}

/** An access key a hub's owner gives a friend: 26 characters Base32 (a setup key has 20, like a one-time key) */
export const ACCESS_KEY_LENGTH = 26;
