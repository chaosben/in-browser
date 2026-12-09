import { createSocket } from 'node:dgram';
import { randomBytes } from 'node:crypto';
import { RTCPeerConnection } from 'werift';
import { afterEach, describe, expect, it } from 'vitest';
import { fingerprintOf, hubOffer, type MeetingPoint } from '@in-browser/files/p2p/meet.js';
import { meetingPoint } from './direct.js';

/** A STUN connection check as anybody can send it to the open port, with `username` (none: left out) */
function check(username?: string): Buffer {
	const value = Buffer.from(username ?? '');
	const attribute = Buffer.alloc(username === undefined ? 0 : 4 + Math.ceil(value.length / 4) * 4);
	if (username !== undefined) {
		attribute.writeUInt16BE(0x0006, 0);
		attribute.writeUInt16BE(value.length, 2);
		value.copy(attribute, 4);
	}
	const header = Buffer.alloc(20);
	header.writeUInt16BE(0x0001, 0);
	header.writeUInt16BE(attribute.length, 2);
	header.writeUInt32BE(0x2112a442, 4);
	randomBytes(12).copy(header, 8);
	return Buffer.concat([header, attribute]);
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

let point: MeetingPoint | undefined;
let device: RTCPeerConnection | undefined;
afterEach(async () => {
	point?.stop();
	await device?.close();
});

describe('meetingPoint', () => {
	it('keeps waiting for its device whatever strangers send to the port', async () => {
		// The hub gives a connection up 20 s after its device started on it – here at once, to see who counts as that
		point = meetingPoint({ openWait: 200 });
		device = new RTCPeerConnection({ iceServers: [], iceUseDefaultStunServer: false });
		const channel = device.createDataChannel('direct', { negotiated: true, id: 0 });
		const fingerprint = fingerprintOf(`sha-256 ${/^a=fingerprint:sha-256 (\S+)/m.exec((await device.createOffer()).sdp)?.[1]}`)!;
		const ticket = (await point.ticket('device', fingerprint))!;
		const links: string[] = [];
		point.onLink((_link, id) => links.push(id));

		const [address, port] = ticket.hosts.find(([host]) => !host.includes(':'))!;
		const stranger = createSocket('udp4');
		for (const packet of [check(), check('guessed:stranger'), check(`${ticket.ufrag}:a\r\nb`), check(`${ticket.ufrag}:`)]) {
			await new Promise((sent) => stranger.send(packet, port, address, sent));
		}
		await sleep(600);
		stranger.close();

		await device.setRemoteDescription({ type: 'offer', sdp: hubOffer(ticket) });
		await device.setLocalDescription(await device.createAnswer());
		await expect.poll(() => channel.readyState, { timeout: 10_000 }).toBe('open');
		await expect.poll(() => links).toEqual(['device']);
	}, 20_000);
});
