import { describe, expect, it } from 'vitest';
import { isPublicAddress, nodeNet } from './net.js';

describe('the p2p-node’s fetching for jobs', () => {
	it.each([
		['93.184.215.14', true],
		['2606:4700::6810:84e5', true],
		['127.0.0.1', false],
		['10.1.2.3', false],
		['172.20.0.1', false],
		['192.168.178.1', false],
		['169.254.169.254', false],
		['100.64.0.1', false],
		['::1', false],
		['fe80::1', false],
		['fd00::1', false],
		['::ffff:192.168.0.1', false],
		['not an address', false]
	])('%s is public: %s', (address, expected) => {
		expect(isPublicAddress(address)).toBe(expected);
	});

	it.each([
		['https://127.0.0.1/feed', 'address'],
		['https://[::1]/feed', 'address'],
		// a name resolving to this computer: refused when connecting
		['https://localhost:9/feed', 'address'],
		['http://example.org/feed', 'https']
	])('refuses %s', async (url, detail) => {
		await expect(nodeNet.get(url, { maxBytes: 1000, timeout: 5000 })).rejects.toMatchObject({ code: 'refused', detail });
	});
});
