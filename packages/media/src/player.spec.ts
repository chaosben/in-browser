import { describe, expect, it } from 'vitest';
import { Player, REMOTE_SILENT_MS, type PlayerLink } from './player.svelte.js';
import type { ToPlayer } from './protocol.js';

// Who steers: while a remote control on another device is heard it alone does – a key pressed at the player by
// mistake must not move on – and when it leaves or falls silent the player's own keys work again (as the PDF
// Editor's slides).

function link() {
	let handler: (message: ToPlayer) => void = () => {};
	const end: PlayerLink = { send() {}, onMessage: (h) => ((handler = h), () => {}), close() {} };
	return { end, say: (message: ToPlayer) => handler(message) };
}

describe('a player with a remote control', () => {
	it('leaves the steering to the remote control while it is heard, and takes its keys back when it leaves or falls silent', () => {
		let now = 1000;
		const player = new Player(() => now);
		player.load(['a', 'b', 'c', 'd', 'e'].map((n) => ({ path: `/P/${n}.jpg`, name: n, kind: 'image' as const })));
		const remote = link();
		player.attach(remote.end);
		player.local(() => player.next());
		expect(player.index).toBe(1);

		remote.say({ t: 'hello' });
		player.local(() => player.next());
		expect(player.index).toBe(1);
		remote.say({ t: 'go', index: 3 });
		expect(player.index).toBe(3);

		now += REMOTE_SILENT_MS + 1;
		player.local(() => player.next());
		expect(player.index).toBe(4);

		remote.say({ t: 'hello' });
		player.local(() => player.previous());
		expect(player.index).toBe(4);
		remote.say({ t: 'bye' });
		player.local(() => player.previous());
		expect(player.index).toBe(3);
	});
});
