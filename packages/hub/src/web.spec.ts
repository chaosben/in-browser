import { connect } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { roomOf, tokenOf, entryUrl, CLOSED } from '@in-browser/meet/protocol.js';
import { startWeb, type Friend, type Web } from './web.js';

// The hub as a meeting point: who gets in, and what the pages below `/` answer

let web: Web | null = null;
const friends: Friend[] = [];

afterEach(() => {
	web?.close();
	web = null;
	friends.length = 0;
});

async function start() {
	web = await startWeb({ config: { host: 'hub.test', port: 0, proxy: true }, site: 'https://site.test', device: () => 'DEVICE', friends: () => friends, log: () => {} });
	return web;
}

async function way(secret: string, key?: string) {
	const token = await tokenOf(secret);
	const room = await roomOf(token);
	return { room, url: entryUrl(`ws://127.0.0.1:${web!.port}`, { room, lane: 'main', token, ...(key ? { key } : {}) }) };
}

/** Tries a way in: `in` once the room said hello, else the close code */
function enter(url: string): Promise<{ result: 'in' | number; socket: WebSocket }> {
	return new Promise((resolve) => {
		const socket = new WebSocket(url);
		socket.onmessage = () => resolve({ result: 'in', socket });
		socket.onclose = (event) => resolve({ result: event.code, socket });
	});
}

describe('the hub as a meeting point', () => {
	it('lets nobody into a room that is not open, and everybody into one that is', async () => {
		const { doors } = await start();
		const { room, url } = await way('a room');
		expect((await enter(url)).result).not.toBe('in');
		doors.hold('device', [room]);
		const inside = await enter(url);
		expect(inside.result).toBe('in');
		inside.socket.close();
		doors.release('device');
		expect((await enter(url)).result).not.toBe('in');
	});

	it('takes a friend\'s key, opens the friend\'s rooms for their guests, and pauses at the friend\'s limit', async () => {
		await start();
		const key = 'F'.repeat(26);
		friends.push({ name: 'Anna', key, limit: 1000 });
		expect((await enter((await way('theirs', 'W'.repeat(26))).url)).result).not.toBe('in');
		const friend = await enter((await way('theirs', key)).url);
		expect(friend.result).toBe('in');
		// A guest of the friend needs no key while the friend is in the room
		const guest = await enter((await way('theirs')).url);
		expect(guest.result).toBe('in');

		const paused = new Promise<number>((resolve) => (friend.socket.onclose = (event) => resolve(event.code)));
		const hello = await new Promise<{ id: number }>((resolve) => {
			const again = new WebSocket((guest.socket as WebSocket).url);
			again.onmessage = (event) => typeof event.data === 'string' && resolve(JSON.parse(event.data) as { id: number });
		});
		const packet = new Uint8Array(2000);
		new DataView(packet.buffer).setUint32(0, hello.id);
		guest.socket.send(packet);
		expect(await paused).toBe(CLOSED.paused);
		expect((await enter((await way('theirs', key)).url)).result).not.toBe('in');
		// A key taken back opens nothing any more
		friends.length = 0;
		expect((await enter((await way('other', key)).url)).result).not.toBe('in');
	});

	it('says who it is, and leads four words into Files – with the host, never a key', async () => {
		const { port } = await start();
		const info = await (await fetch(`http://127.0.0.1:${port}/`)).json();
		expect(info).toEqual({ app: 'in-browser-hub', services: ['meet', 'w'], device: 'DEVICE' });
		const words = await fetch(`http://127.0.0.1:${port}/w/apfel-birne-wolke-stein`, { redirect: 'manual' });
		expect(words.status).toBe(302);
		expect(words.headers.get('location')).toBe(`https://site.test/files#words=apfel-birne-wolke-stein&at=127.0.0.1%3A${port}`);
		expect((await fetch(`http://127.0.0.1:${port}/anything`)).status).toBe(404);
	});

	it('turns an address away after many tries for closed rooms', async () => {
		await start();
		const { url } = await way('closed');
		for (let i = 0; i < 31; i++) await enter(url);
		web!.doors.hold('device', [(await way('closed')).room]);
		expect((await enter(url)).result).not.toBe('in');
	});

	// Regression: the socket had no error listener while the token was checked – a reset there ended the hub
	it('survives a visitor that hangs up while its way in is checked', async () => {
		const { port } = await start();
		const { pathname, search } = new URL((await way('gone')).url);
		const request = `GET ${pathname}${search} HTTP/1.1\r\nHost: hub.test\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${'A'.repeat(22)}==\r\nSec-WebSocket-Version: 13\r\n\r\n`;
		for (let i = 0; i < 20; i++) {
			await new Promise<void>((resolve) => {
				const socket = connect(port, '127.0.0.1', () => socket.write(request, () => (socket.resetAndDestroy(), resolve())));
			});
		}
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect((await fetch(`http://127.0.0.1:${port}/`)).status).toBe(200);
	});
});
