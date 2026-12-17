import { spawn } from 'node:child_process';
import { HEADER, entryUrl, packet, packetPeer, parseRoomMessage, roomOf, tokenOf } from '../packages/meet/src/protocol.ts';

// Measures the meeting point (`src/worker/`) in a local `wrangler dev`: how long a transfer takes through a room,
// how many messages it costs (what Cloudflare counts) and how long a small message on a second connection waits
// meanwhile. `node scripts/meet-measure.ts [MiB] [origin]` – without an origin it starts `wrangler dev` itself
// (needs `build/`, so run `npm run build` once before).

const SIZE = Number(process.argv[2] ?? 1024) * 2 ** 20;
const GIVEN = process.argv[3];
const PORT = 8799;
const WINDOW = 2 << 20;

interface End {
	socket: WebSocket;
	id: number;
	peers: number[];
	onPacket: (from: number, body: Uint8Array) => void;
	sent: number;
}

async function enter(origin: string, secret: string, lane: string): Promise<End> {
	const token = await tokenOf(secret);
	const socket = new WebSocket(entryUrl(origin, { room: await roomOf(token), lane, token }));
	socket.binaryType = 'arraybuffer';
	const end: End = { socket, id: 0, peers: [], onPacket: () => {}, sent: 0 };
	await new Promise<void>((resolve, reject) => {
		socket.onerror = () => reject(new Error(`no connection to ${origin}`));
		socket.onmessage = (event) => {
			if (typeof event.data === 'string') {
				const message = parseRoomMessage(event.data);
				if (message?.t === 'hello') ((end.id = message.id), (end.peers = message.peers), resolve());
				else if (message?.t === 'join') end.peers.push(message.id);
				else if (message?.t === 'paused') reject(new Error('paused'));
				return;
			}
			const data = event.data as ArrayBuffer;
			end.onPacket(packetPeer(data)!, new Uint8Array(data, HEADER));
		};
	});
	return end;
}

function send(end: End, to: number, body: Uint8Array) {
	end.sent++;
	end.socket.send(packet(to, body));
}

async function transfer(origin: string, chunk: number) {
	const secret = `measure ${chunk} ${Date.now()}`;
	const [a, b] = [await enter(origin, secret, 'files'), await enter(origin, secret, 'files')];
	const [la, lb] = [await enter(origin, secret, 'main'), await enter(origin, secret, 'main')];

	// The bulk: `a` sends with a window of 2 MiB, `b` confirms every quarter of it
	let inFlight = 0;
	let wake: (() => void) | undefined;
	a.onPacket = (_, body) => {
		inFlight -= new DataView(body.buffer, body.byteOffset).getUint32(0);
		wake?.();
	};
	let received = 0;
	let unconfirmed = 0;
	const done = new Promise<void>((resolve) => {
		b.onPacket = (from, body) => {
			received += body.length;
			unconfirmed += body.length;
			if (unconfirmed >= WINDOW / 4 || received >= SIZE) {
				const ack = new Uint8Array(4);
				new DataView(ack.buffer).setUint32(0, unconfirmed);
				unconfirmed = 0;
				send(b, from, ack);
			}
			if (received >= SIZE) resolve();
		};
	});

	// The small messages beside it: one every 100 ms, answered at once
	const waits: number[] = [];
	lb.onPacket = (from, body) => send(lb, from, body);
	la.onPacket = (_, body) => waits.push(performance.now() - new DataView(body.buffer, body.byteOffset).getFloat64(0));
	const beat = setInterval(() => {
		const stamp = new Uint8Array(8);
		new DataView(stamp.buffer).setFloat64(0, performance.now());
		send(la, lb.id, stamp);
	}, 100);

	const body = new Uint8Array(chunk);
	const started = performance.now();
	for (let sent = 0; sent < SIZE; sent += chunk) {
		while (inFlight + chunk > WINDOW && inFlight > 0) await new Promise<void>((resolve) => (wake = resolve));
		inFlight += chunk;
		send(a, b.id, body);
	}
	await done;
	const seconds = (performance.now() - started) / 1000;
	clearInterval(beat);
	for (const end of [a, b, la, lb]) end.socket.close();

	waits.sort((x, y) => x - y);
	const messages = a.sent + b.sent;
	return {
		'packet KiB': chunk / 1024,
		MiB: Math.round(SIZE / 2 ** 20),
		seconds: seconds.toFixed(1),
		'MiB/s': Math.round(SIZE / 2 ** 20 / seconds),
		'messages in': messages,
		'requests (20:1)': Math.ceil(messages / 20) + 2,
		'% of a free day': (((messages / 20 + 2) / 100_000) * 100).toFixed(2),
		'wait ms median': waits[Math.floor(waits.length / 2)]?.toFixed(1),
		'wait ms max': waits.at(-1)?.toFixed(1)
	};
}

async function connects(origin: string, count: number) {
	const secret = `connects ${Date.now()}`;
	const started = performance.now();
	const ends = await Promise.all(Array.from({ length: count }, () => enter(origin, secret, 'main')));
	const ms = performance.now() - started;
	for (const end of ends) end.socket.close();
	return { connections: count, 'ms each': (ms / count).toFixed(1) };
}

let server: ReturnType<typeof spawn> | undefined;
const origin = GIVEN ?? `ws://127.0.0.1:${PORT}`;
if (!GIVEN) {
	server = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], { stdio: 'ignore', detached: true });
	for (let tries = 0; ; tries++) {
		const up = await fetch(`http://127.0.0.1:${PORT}/`).then(
			() => true,
			() => false
		);
		if (up) break;
		if (tries > 120) throw new Error('wrangler dev did not start');
		await new Promise((resolve) => setTimeout(resolve, 500));
	}
}
try {
	console.table([await transfer(origin, 64 * 1024), await transfer(origin, 256 * 1024)]);
	console.table([await connects(origin, 60)]);
} finally {
	// Its own process group: `wrangler dev` runs the runtime as a child
	if (server?.pid) process.kill(-server.pid);
}
