// Asking the browser for the local network. A browser that guards it (Chrome's “local network access”) asks the
// user when a page sends a request to an address there – and with that for the operating system's permission the
// browser itself may lack (Android 17, `browser-support.md`). WebRTC never raises that question, so the sync asks
// with such a request – by itself once per page when a device in the same network isn't reached and the browser
// hasn't been asked yet (decided by the user, 2026-12-15: not only when somebody looks for the fault), and on a
// click (tried on a tablet that day: the question came without a gesture's help and the devices connected).

const PERMISSION = 'local-network-access';

/** This browser knows the permission and hasn't been told “no” (then only its settings help) */
export async function canAskLocalNetwork(): Promise<boolean> {
	try {
		const status = await navigator.permissions.query({ name: PERMISSION as PermissionName });
		return status.state !== 'denied';
	} catch {
		return false;
	}
}

let asked = false;

/** Asks by itself, at most once per page and only while the browser would really ask (never granted, never
 * refused) and the page is in front; resolves true when access was granted by it */
export async function askLocalNetworkOnce(address: string): Promise<boolean> {
	if (asked || document.visibilityState !== 'visible') return false;
	try {
		if ((await navigator.permissions.query({ name: PERMISSION as PermissionName })).state !== 'prompt' || asked) return false;
	} catch {
		return false;
	}
	asked = true;
	return askLocalNetwork(address);
}

/** Makes the browser ask: a request to `address` (`host:port` of a device in the local network).
 * Nothing needs to answer there – the question comes before the request goes out. True when access is granted. */
export async function askLocalNetwork(address: string): Promise<boolean> {
	// https: the page's policy allows no other; the question waits for the user, so the timeout is generous
	await fetch(`https://${address}/`, { mode: 'no-cors', cache: 'no-store', targetAddressSpace: 'local', signal: AbortSignal.timeout(60_000) } as RequestInit).catch(() => undefined);
	try {
		return (await navigator.permissions.query({ name: PERMISSION as PermissionName })).state === 'granted';
	} catch {
		return false;
	}
}
