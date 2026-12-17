import { expect, it } from 'vitest';
import { atParam, meetOrigin, parseHost, placeOf, webOrigin } from './place.js';

// A place comes from what a user types or a link carries: nothing but a host may come out of it

it.each([
	['hub.example.org', 'hub.example.org'],
	[' https://Hub.Example.org:8443/w/a-b-c-d ', 'hub.example.org:8443'],
	['localhost:29555', 'localhost:29555'],
	['hub.example.org/@evil.example.org', 'hub.example.org'],
	['user@hub.example.org', null],
	['hub example', null],
	['', null]
])('reads the host of %j', (typed, host) => {
	expect(parseHost(typed)).toBe(host);
});

it('carries a place in a link and reads it back; a hub on this computer is reached without TLS', () => {
	expect(placeOf(`https://site.example/files#pair=KEY${atParam('hub.example.org:8443')}`)).toBe('hub.example.org:8443');
	expect(placeOf('https://site.example/files#pair=KEY')).toBeNull();
	expect(placeOf('/files#share=KEY&at=javascript%3Aalert(1)')).toBeNull();
	expect([meetOrigin('hub.example.org'), webOrigin('hub.example.org')]).toEqual(['wss://hub.example.org', 'https://hub.example.org']);
	expect([meetOrigin('localhost:1'), webOrigin('127.0.0.1:1')]).toEqual(['ws://localhost:1', 'http://127.0.0.1:1']);
	expect(meetOrigin('localhost.example.org')).toBe('wss://localhost.example.org');
});
