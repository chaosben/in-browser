// Do two ends of a connection sit in the same network? Judged from the addresses both name in their descriptions:
// the same public IPv4 address (both behind one router) or IPv6 addresses of one /64. A connection between such
// two that fails means the local network doesn't let them talk – the browser may not use it (an operating system's
// permission for the local network), or the Wi-Fi keeps its devices apart.

/** The addresses that tell a network: public IPv4 addresses as they are, global IPv6 ones as their /64 */
export function networksOf(sdp: string | undefined | null): Set<string> {
	const found = new Set<string>();
	for (const line of (sdp ?? '').split(/\r?\n/)) {
		const match = /^a=candidate:\S+ \d+ \S+ \d+ (\S+) \d+ typ (\S+)/.exec(line);
		if (!match) continue;
		const [, address, type] = match;
		if (/^\d+\.\d+\.\d+\.\d+$/.test(address)) {
			if (type === 'srflx' && !privateV4(address)) found.add(address);
		} else if (address.includes(':')) {
			const prefix = prefixOf(address);
			if (prefix) found.add(prefix);
		}
	}
	return found;
}

function privateV4(address: string): boolean {
	const [a, b] = address.split('.').map(Number);
	return a === 10 || a === 127 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

/** The /64 of a global IPv6 address (2000::/3); null for every other */
function prefixOf(address: string): string | null {
	const [head, tail = ''] = address.toLowerCase().split('::');
	const front = head ? head.split(':') : [];
	const back = tail ? tail.split(':') : [];
	if (!address.includes('::') && front.length !== 8) return null;
	const groups = [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill('0'), ...back];
	if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
	const first = parseInt(groups[0], 16);
	if (first < 0x2000 || first > 0x3fff) return null;
	return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':') + '::/64';
}

export function sameNetwork(local: string | undefined | null, remote: string | undefined | null): boolean {
	const mine = networksOf(local);
	for (const network of networksOf(remote)) if (mine.has(network)) return true;
	return false;
}

/** An address of the other end in the local network, as `host:port` (a private IPv4 address first, else an IPv6
 * address of a /64 both ends have) – what a page can send a request to, so the browser asks for the local network */
export function localAddressOf(local: string | undefined | null, remote: string | undefined | null): string | undefined {
	const mine = networksOf(local);
	let v6: string | undefined;
	for (const line of (remote ?? '').split(/\r?\n/)) {
		const match = /^a=candidate:\S+ \d+ udp \d+ (\S+) (\d+) typ host/i.exec(line);
		if (!match) continue;
		const [, address, port] = match;
		if (/^\d+\.\d+\.\d+\.\d+$/.test(address) && privateV4(address) && !address.startsWith('127.')) return `${address}:${port}`;
		const prefix = address.includes(':') ? prefixOf(address) : null;
		if (prefix && mine.has(prefix)) v6 ??= `[${address}]:${port}`;
	}
	return v6;
}

/** Checks without an answer for this long count as failed (a connection given up before the browser says so) */
const SILENT = 10_000;

/** A connection that failed although both ends are in the same network is reported to `report` (with an address of the other end there, `localAddressOf`) – when the browser
 * calls it failed, or when it is closed after `SILENT` of checks without ever connecting. A plain function that
 * returns the connection (`new` then gives that one), so nothing depends on subclassing the browser's class. */
export function watchedConnections(report: (address?: string) => void): typeof RTCPeerConnection {
	function Watched(configuration?: RTCConfiguration) {
		const connection = new RTCPeerConnection(configuration);
		let done = false;
		let checking = 0;
		const judge = () => {
			if (done) return;
			done = true;
			const local = connection.localDescription?.sdp;
			const remote = connection.remoteDescription?.sdp;
			if (sameNetwork(local, remote)) report(localAddressOf(local, remote));
		};
		// Both states are asked: Chrome on Android called such a connection failed (`connectionState`) while its ICE
		// state stayed `disconnected` (seen 2026-12-15)
		const changed = () => {
			const state = connection.iceConnectionState;
			if (state === 'checking') checking ||= Date.now();
			if (state === 'connected' || state === 'completed') done = true;
			else if (state === 'failed' || connection.connectionState === 'failed') judge();
		};
		connection.addEventListener('iceconnectionstatechange', changed);
		connection.addEventListener('connectionstatechange', changed);
		const close = connection.close.bind(connection);
		connection.close = () => {
			if (checking && Date.now() - checking >= SILENT) judge();
			close();
		};
		return connection;
	}
	return Watched as unknown as typeof RTCPeerConnection;
}
