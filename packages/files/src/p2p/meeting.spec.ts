import { describe, expect, it } from 'vitest';
import { memoryMeetingPoint } from '@in-browser/meet/memory.js';
import type { Link } from './link.js';
import { meetingNetwork } from './meeting.js';
import type { NetworkState } from './network.js';
import { PASS_WINDOW } from './pass.js';

const text = (value: string) => new TextEncoder().encode(value);

async function until(check: () => boolean, what: string, timeout = 5000) {
	const end = Date.now() + timeout;
	while (!check()) {
		if (Date.now() > end) throw new Error(`timeout: ${what}`);
		await new Promise((resolve) => setTimeout(resolve, 5));
	}
}

/** A device in the room: its links as they come, and what arrived on each */
function device(point: ReturnType<typeof memoryMeetingPoint>, lane?: string) {
	const states: NetworkState[] = [];
	const network = meetingNetwork({ origin: () => 'ws://meet.test', connect: point.connect, retry: 20 });
	network.onState!((state) => states.push(state));
	const links: Link[] = [];
	const got: string[] = [];
	const room = network.join('room', 'secret', lane);
	room.onLink((link) => {
		links.push(link);
		link.onFrame((frame) => got.push(new TextDecoder().decode(frame)));
	});
	return { room, links, got, states, link: () => links.at(-1)! };
}

describe('devices at a meeting point', () => {
	it('reach each other in a lane, and only there', async () => {
		const point = memoryMeetingPoint();
		const [a, b, other] = [device(point), device(point), device(point, 'files')];
		await until(() => a.links.length === 1 && b.links.length === 1, 'the two meet');
		expect(a.link().fingerprints()).toBe(b.link().fingerprints());
		await a.link().send(text('to b'));
		await b.link().send(text('to a'));
		await until(() => a.got.length === 1 && b.got.length === 1, 'frames arrive');
		expect([a.got, b.got, other.links]).toEqual([['to a'], ['to b'], []]);
		for (const each of [a, b, other]) each.room.leave();
		await until(() => point.connections() === 0, 'all left');
	});

	it('never has more on the way than the window when the other device does not keep up', async () => {
		const point = memoryMeetingPoint();
		const [a, b] = [device(point), device(point)];
		await until(() => a.links.length === 1 && b.links.length === 1, 'the two meet');
		point.stalled = true;
		const frame = new Uint8Array(64 * 1024);
		const count = 100; // more than three windows
		const sent = Promise.all(Array.from({ length: count }, (_, i) => a.link().send(new Uint8Array(frame).fill(i))));
		await new Promise((resolve) => setTimeout(resolve, 200));
		expect(point.held()).toBeGreaterThan(PASS_WINDOW / 2);
		expect(point.held()).toBeLessThanOrEqual(PASS_WINDOW + frame.length + 1024);

		const order: number[] = [];
		b.link().onFrame((received) => order.push(received[0]));
		point.stalled = false;
		point.release();
		await sent;
		await until(() => order.length === count, 'everything arrives');
		expect(order).toEqual(Array.from({ length: count }, (_, i) => i));
		a.room.leave();
		b.room.leave();
	});

	it('meet again after the connection to the meeting point was lost, and after one of them closed the link', async () => {
		const point = memoryMeetingPoint();
		const [a, b] = [device(point), device(point)];
		await until(() => a.links.length === 1 && b.links.length === 1, 'the two meet');
		let closed = 0;
		a.link().onClose(() => closed++);
		point.drop();
		await until(() => a.links.length === 2 && b.links.length === 2, 'they meet again');
		expect(closed).toBe(1);
		expect(a.states).toContainEqual({ state: 'unreachable' });
		expect(a.states.at(-1)).toEqual({ state: 'connected' });

		a.link().close();
		await until(() => a.links.length === 3 && b.links.length === 3, 'called again after a close');
		await a.link().send(text('still there'));
		await until(() => b.got.includes('still there'), 'the new link works');

		// Left idle, a device is not called again
		a.link().idle!();
		b.link().idle!();
		await new Promise((resolve) => setTimeout(resolve, 150));
		expect([a.links.length, b.links.length]).toEqual([3, 3]);
		a.room.leave();
		b.room.leave();
	});

	it('says so when the meeting point passes nothing more on today', async () => {
		const point = memoryMeetingPoint({ connections: 8, bytesPerDay: 2000, packetsPerDay: Infinity });
		const [a, b] = [device(point), device(point)];
		await until(() => a.links.length === 1 && b.links.length === 1, 'the two meet');
		for (let i = 0; i < 4; i++) void a.link().send(new Uint8Array(1000)).catch(() => {});
		await until(() => a.states.some((state) => state.state === 'paused'), 'paused');
		const paused = a.states.find((state) => state.state === 'paused') as { until: number };
		expect(paused.until).toBeGreaterThan(Date.now());
		a.room.leave();
		b.room.leave();
	});
});
