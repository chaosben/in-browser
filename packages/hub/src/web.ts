import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync, statSync, watchFile, unwatchFile } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { nodeMeetingPoint, type NodeMeetingPoint } from '@in-browser/meet/node.js';
import { addressOf as countedAs, type Entry } from '@in-browser/meet/protocol.js';
import { dayEnd, Doors, spend, usedUp, type Usage } from '@in-browser/meet/room.js';

// The hub's web server: where its devices meet when the user names the hub instead of the site (`packages/meet`).
// Every service has a first path part of its own – `/meet/<room>` the meeting point, `/w/<four words>` the address
// of a share's words –, `/` says what answers here. Nothing lies directly below `/`, so more can follow.
//
// It is locked: a connection gets only into a room that is open – one the hub's own device is in, or one a device
// signed in at the hub asked for (`Doors`, `Device` `meet.open`) – or shows the access key of a friend.

export interface WebConfig {
	/** The name the hub is reached by, with the port unless it is 443 (`hub.example.org:8443`) */
	host: string;
	port: number;
	/** Certificate and private key (PEM files); without them: plain HTTP */
	cert?: string;
	key?: string;
	/** A web server in front holds the certificate: listens on this computer only and takes the visitor's address
	 * from `X-Real-IP` */
	proxy?: boolean;
}

/** Somebody the hub's owner lets use it as their meeting point */
export interface Friend {
	name: string;
	key: string;
	/** Bytes per day passed on for this key; none: no limit */
	limit?: number;
}

export interface WebOptions {
	config: WebConfig;
	/** The site, for the way from `/w/…` into Files */
	site: string;
	/** The hub's device (told at `/`, so a browser knows its own hub) */
	device: () => string | null;
	friends: () => Friend[];
	log: (text: string) => void;
}

export interface Web {
	point: NodeMeetingPoint;
	doors: Doors;
	/** The port it listens on (the configured one, or the one the system gave for 0) */
	port: number;
	close(): void;
}

/** Ways in that were refused, per address and minute, before the address is turned away unseen for a minute */
const REFUSED_MAX = 30;
/** Addresses remembered for it at once */
const REFUSED_KEPT = 10_000;
const MINUTE = 60_000;
const WORDS = /^\/w\/([a-z]{2,12}(?:-[a-z]{2,12}){3})\/?$/;
const HOST = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]{1,5})?$/i;

const digest = (text: string) => createHash('sha256').update(text).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

export async function startWeb(options: WebOptions): Promise<Web> {
	const { config, log } = options;
	const doors = new Doors();
	/** Rooms held open by connections that showed a friend's key, with their number */
	const keyed = new Map<string, { key: string; count: number }>();
	const used = new Map<string, Usage>();
	const refusals = new Map<string, { count: number; since: number }>();
	let warned = false;

	const addressOf = (request: IncomingMessage) => {
		if (!config.proxy) return countedAs(request.socket.remoteAddress ?? '');
		const real = request.headers['x-real-ip'];
		if (typeof real === 'string' && real) return countedAs(real.trim());
		if (!warned) log('The web server in front sends no X-Real-IP: every visitor counts as one address.');
		warned = true;
		return 'proxy';
	};
	const friendOf = (key: string | undefined | null) => (key ? options.friends().find((friend) => same(friend.key, key)) : undefined);
	const spent = (friend: Friend) => friend.limit !== undefined && usedUp(used.get(friend.key) ?? { day: 0, bytes: 0, packets: 0 }, Date.now(), { bytesPerDay: friend.limit, packetsPerDay: Infinity });

	const admit = (entry: Entry, request: IncomingMessage): boolean => {
		const address = addressOf(request);
		const now = Date.now();
		const refused = refusals.get(address);
		if (refused && now - refused.since > MINUTE) refusals.delete(address);
		else if (refused && refused.count >= REFUSED_MAX) return false;
		const friend = friendOf(entry.key);
		if (entry.key === undefined ? doors.isOpen(entry.room) || keyed.has(entry.room) : !!friend && !spent(friend)) return true;
		if (!refusals.has(address) && refusals.size >= REFUSED_KEPT) {
			for (const [other, { since }] of refusals) if (now - since > MINUTE) refusals.delete(other);
			if (refusals.size >= REFUSED_KEPT) refusals.delete(refusals.keys().next().value!);
		}
		const counted = refusals.get(address) ?? { count: 0, since: now };
		counted.count++;
		refusals.set(address, counted);
		if (counted.count === REFUSED_MAX) log(`Turning ${address} away for a minute: ${REFUSED_MAX} tries for rooms that are not open.`);
		return false;
	};

	const point = nodeMeetingPoint({
		admit,
		entered(entry) {
			const friend = friendOf(entry.key);
			if (!friend) return;
			const room = keyed.get(entry.room) ?? { key: friend.key, count: 0 };
			room.count++;
			keyed.set(entry.room, room);
		},
		left(entry) {
			const room = entry.key === undefined ? undefined : keyed.get(entry.room);
			if (room && --room.count <= 0) keyed.delete(entry.room);
		},
		// What flows through a friend's room counts for the friend, whoever sent it (a guest of theirs too)
		passed(entry, bytes) {
			const key = keyed.get(entry.room)?.key;
			const friend = key === undefined ? undefined : options.friends().find((f) => f.key === key);
			if (!friend || friend.limit === undefined) return;
			const now = Date.now();
			used.set(friend.key, spend(used.get(friend.key) ?? { day: 0, bytes: 0, packets: 0 }, now, bytes));
			if (!spent(friend)) return;
			log(`"${friend.name}" has used up today's ${Math.round(friend.limit / 1e9)} GB.`);
			const rooms = new Set([...keyed].filter(([, room]) => room.key === friend.key).map(([name]) => name));
			point.pause((other) => rooms.has(other.room), dayEnd(now));
		}
	});

	const answer = (request: IncomingMessage, response: ServerResponse) => {
		const url = new URL(request.url ?? '/', 'http://hub');
		if (request.method !== 'GET' && request.method !== 'HEAD') return void response.writeHead(405).end();
		if (url.pathname === '/') {
			const key = url.searchParams.get('key');
			const body = JSON.stringify({ app: 'in-browser-hub', services: ['meet', 'w'], device: options.device(), ...(key ? { friend: !!friendOf(key) } : {}) });
			response.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
			return void response.end(body);
		}
		const words = WORDS.exec(url.pathname)?.[1];
		// The words and where to ask for them – never a key. The host is the one the visitor typed.
		const host = HOST.test(request.headers.host ?? '') ? request.headers.host! : config.host;
		if (words) return void response.writeHead(302, { Location: `${options.site}/files#words=${words}&at=${encodeURIComponent(host)}`, 'Cache-Control': 'no-store' }).end();
		response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
	};

	const secure = !config.proxy && config.cert && config.key ? { cert: config.cert, key: config.key } : null;
	const read = () => ({ cert: readFileSync(secure!.cert), key: readFileSync(secure!.key) });
	const server: Server = secure ? createSecureServer(read(), answer) : createServer(answer);
	server.on('upgrade', (request, socket, head) => {
		if (!point.upgrade(request, socket, head)) socket.destroy();
	});
	// A renewed certificate is taken without a restart
	const renew = () => {
		try {
			(server as ReturnType<typeof createSecureServer>).setSecureContext(read());
			log('Certificate read anew.');
		} catch (e) {
			log(`The certificate could not be read: ${e instanceof Error ? e.message : e}`);
		}
	};
	if (secure) for (const file of [secure.cert, secure.key]) watchFile(file, { interval: 60_000 }, (now, before) => now.mtimeMs !== before.mtimeMs && renew());

	await new Promise<void>((resolve, reject) => {
		server.once('error', reject);
		// Behind a web server only that one reaches it
		server.listen(config.port, config.proxy ? '127.0.0.1' : undefined, resolve);
	});
	const address = server.address();
	return {
		point,
		doors,
		port: typeof address === 'object' && address ? address.port : config.port,
		close() {
			if (secure) for (const file of [secure.cert, secure.key]) unwatchFile(file);
			point.close();
			server.close();
			server.closeAllConnections();
		}
	};
}

/** The friends of an instance (`friends.json` in its sync folder, written by the starter's `friend` commands), read
 * anew when the file changed */
export function friendsFile(file: string): () => Friend[] {
	let read = -1;
	let friends: Friend[] = [];
	return () => {
		try {
			const changed = statSync(file).mtimeMs;
			if (changed !== read) {
				const list = JSON.parse(readFileSync(file, 'utf8')) as Friend[];
				friends = Array.isArray(list) ? list.filter((f) => f && typeof f.name === 'string' && typeof f.key === 'string') : [];
				read = changed;
			}
		} catch {
			friends = [];
			read = -1;
		}
		return friends;
	};
}
