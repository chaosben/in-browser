import { createSocket } from 'node:dgram';
import { networkInterfaces } from 'node:os';
import { RTCPeerConnection, type RTCDataChannel } from 'werift';
import type { Link } from '@in-browser/files/p2p/link.js';
import { deviceAnswer, ICE_CHARS, pairFingerprints, pieceLink, type MeetingPoint, type Ticket } from '@in-browser/files/p2p/meet.js';

// The hub's side of the meeting point (`meet.ts` of `@in-browser/files`): per device of the group one waiting ICE lite
// connection. Its credentials are random and live in this process only – after a restart the devices find the hub
// through the relays once and get a new ticket there. One socket per address family on every address of the computer
// (`0.0.0.0`, `::`): two ports per connection, so `ICE_PORTS` holds about a dozen devices (waiting and connected); a
// device beyond that gets no ticket and keeps using the relays.

/** Waiting connections at most (two ports each, as many again once their devices are connected) */
const MAX_WAITING = 12;
/** A waiting connection the device started on but that didn't open in this time is given up (a stale certificate) */
const OPEN_WAIT = 20_000;
/** Addresses on a ticket at most */
const MAX_HOSTS = 12;

interface Waiting {
	connection: RTCPeerConnection;
	ticket: Ticket;
}

export interface MeetingOptions {
	/** UDP ports to take (`ICE_PORTS`); random ones without */
	portRange?: [number, number];
	/** The router's public IPv4, when it forwards `portRange` to this computer */
	publicAddress?: () => string | undefined;
	/** Tests: how long a connection a device started on may take to open (`OPEN_WAIT`) */
	openWait?: number;
	log?: (line: string) => void;
}

export function meetingPoint({ portRange, publicAddress, openWait = OPEN_WAIT, log = () => {} }: MeetingOptions = {}): MeetingPoint {
	const waiting = new Map<string, Waiting>();
	const handlers: ((link: Link, device: string) => void)[] = [];

	const drop = (device: string, entry: Waiting | undefined = waiting.get(device)) => {
		if (!entry) return;
		if (waiting.get(device) === entry) waiting.delete(device);
		void entry.connection.close().catch(() => {});
	};

	return {
		async ticket(device, fingerprint) {
			drop(device);
			if (waiting.size >= MAX_WAITING) return null;
			let made: Waiting;
			try {
				made = await wait(fingerprint, portRange, openWait, (link) => {
					if (waiting.get(device) === made) waiting.delete(device);
					handlers.forEach((handler) => handler(link, device));
				}, () => drop(device, made));
			} catch (e) {
				log(`Direct connections: no port left for another device (${e instanceof Error ? e.message : e}) – it finds the hub through the relays`);
				return null;
			}
			drop(device);
			waiting.set(device, made);
			const hosts = hostsOf(made.ticket.hosts, publicAddress?.());
			return { ...made.ticket, hosts };
		},
		keep(devices) {
			for (const device of [...waiting.keys()]) if (!devices.has(device)) drop(device);
		},
		onLink(handler) {
			handlers.push(handler);
		},
		stop() {
			for (const device of [...waiting.keys()]) drop(device);
		}
	};
}

/** One waiting connection for the device whose certificate has `fingerprint`; `hosts` of its ticket name the ports per
 * family (address `0.0.0.0` / `::`), `hostsOf` puts in the addresses */
async function wait(fingerprint: string, portRange: [number, number] | undefined, openWait: number, opened: (link: Link) => void, failed: () => void): Promise<Waiting> {
	let answered = false;
	let ready = false;
	let local = '';
	let name = '';
	const connection: RTCPeerConnection = new RTCPeerConnection({
		iceLite: true,
		iceServers: [],
		iceUseDefaultStunServer: false,
		iceUseIpv4: true,
		iceUseIpv6: true,
		iceInterfaceAddresses: { udp4: '0.0.0.0', udp6: '::' },
		...(portRange && { icePortRange: portRange }),
		// The device's answer is put together from its first connection check, which carries its ICE user name.
		// Anybody can send to the open port, and the library doesn't check a check's signature: only one that names this
		// connection counts (the name is on the ticket alone), everything else stays unanswered and uses nothing up.
		// What keeps strangers out is the certificate and the sign-in.
		iceFilterStunResponse: (message) => {
			if (ready) return true;
			if (!answered) {
				const [to, ufrag, ...more] = String(message.getAttributeValue('USERNAME') ?? '').split(':');
				if (!name || to !== name || more.length || !ICE_CHARS.test(ufrag ?? '')) return false;
				answered = true;
				connection.setRemoteDescription({ type: 'answer', sdp: deviceAnswer(local, ufrag, fingerprint) }).then(
					() => (ready = true),
					() => failed()
				);
				setTimeout(() => channel.readyState !== 'open' && failed(), openWait);
			}
			// Unanswered: the device asks again, and is answered once the description is set
			return false;
		}
	});
	const channel = connection.createDataChannel('direct', { negotiated: true, id: 0 });
	try {
		await connection.setLocalDescription(await connection.createOffer());
		await new Promise<void>((resolve) => {
			if (connection.iceGatheringState === 'complete') return resolve();
			const sub = connection.iceGatheringStateChange.subscribe((state) => state === 'complete' && (sub.unSubscribe(), resolve()));
		});
	} catch (e) {
		void connection.close().catch(() => {});
		throw e;
	}
	local = connection.localDescription!.sdp;
	const own = /^a=fingerprint:sha-256 (\S+)/m.exec(local)?.[1];
	const hosts = [...local.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gm)].map(([, address, port]) => [address, Number(port)] as [string, number]);
	if (!own || !hosts.length) {
		void connection.close().catch(() => {});
		throw new Error('no address bound');
	}
	const hub = `sha-256 ${own.toUpperCase()}`;
	name = /^a=ice-ufrag:(\S+)/m.exec(local)![1];
	channel.stateChanged.subscribe((state) => state === 'open' && opened(channelLink(channel, connection, () => pairFingerprints(hub, fingerprint))));
	return {
		connection,
		ticket: {
			ufrag: name,
			pwd: /^a=ice-pwd:(\S+)/m.exec(local)![1],
			fingerprint: hub,
			hosts
		}
	};
}

/** The addresses of this computer (and the router's public one) with the port of their family */
export function hostsOf(bound: [string, number][], publicIpv4?: string, interfaces = networkInterfaces()): [string, number][] {
	const port4 = bound.find(([address]) => !address.includes(':'))?.[1];
	const port6 = bound.find(([address]) => address.includes(':'))?.[1];
	const hosts: [string, number][] = [];
	for (const entry of Object.values(interfaces).flat()) {
		if (!entry || entry.internal) continue;
		if (entry.family === 'IPv4' && port4) hosts.push([entry.address, port4]);
		// Link-local IPv6 needs a zone the device can't know
		else if (entry.family === 'IPv6' && port6 && !/^fe[89ab]/i.test(entry.address)) hosts.push([entry.address, port6]);
	}
	if (publicIpv4 && port4 && !hosts.some(([address]) => address === publicIpv4)) hosts.push([publicIpv4, port4]);
	// IPv4 first: what reaches the hub most often
	return hosts.sort(([a], [b]) => Number(a.includes(':')) - Number(b.includes(':'))).slice(0, MAX_HOSTS);
}

function channelLink(channel: RTCDataChannel, connection: RTCPeerConnection, fingerprints: () => string): Link {
	channel.bufferedAmountLowThreshold = 1 << 20;
	const close = () => {
		channel.close();
		void connection.close().catch(() => {});
	};
	return pieceLink(
		{
			send: (data) => channel.send(Buffer.from(data.buffer, data.byteOffset, data.byteLength)),
			get open() {
				return channel.readyState === 'open';
			},
			get buffered() {
				return channel.bufferedAmount;
			},
			drained: () =>
				new Promise((resolve) => {
					if (channel.bufferedAmount <= channel.bufferedAmountLowThreshold || channel.readyState !== 'open') return resolve();
					const low = channel.bufferedAmountLow.subscribe(() => (low.unSubscribe(), resolve()));
				}),
			onMessage: (handler) => void channel.onMessage.subscribe((data) => typeof data !== 'string' && handler(new Uint8Array(data))),
			onClose(handler) {
				channel.stateChanged.subscribe((state) => state === 'closed' && (void connection.close().catch(() => {}), handler()));
				connection.connectionStateChange.subscribe((state) => (state === 'failed' || state === 'closed') && (close(), handler()));
			},
			close
		},
		fingerprints,
		async () => ({ type: 'host', rtt: null })
	);
}

/** This computer's address per family towards the internet (no packet is sent): what the hub's other WebRTC
 * connections bind to, one socket per family */
export async function defaultAddresses(): Promise<{ udp4?: string; udp6?: string }> {
	const towards = (family: 'udp4' | 'udp6', remote: string) =>
		new Promise<string | undefined>((done) => {
			const socket = createSocket(family);
			socket.on('error', () => (socket.close(), done(undefined)));
			socket.connect(9, remote, () => {
				const { address } = socket.address();
				socket.close();
				done(address);
			});
		});
	const [udp4, udp6] = await Promise.all([towards('udp4', '1.1.1.1'), towards('udp6', '2606:4700:4700::1111')]);
	return { ...(udp4 && { udp4 }), ...(udp6 && !/^fe[89ab]/i.test(udp6) && { udp6 }) };
}
