import { describe, expect, it } from 'vitest';
import { localAddressOf, sameNetwork } from './same-network.js';

const sdp = (...candidates: string[]) => ['v=0', ...candidates.map((c, i) => `a=candidate:${i} 1 udp 2113937151 ${c}`), ''].join('\r\n');

describe('sameNetwork', () => {
	it.each([
		['the same public IPv4 address', sdp('ab12.local 50000 typ host', '203.0.113.7 50000 typ srflx raddr 0.0.0.0 rport 0'), sdp('203.0.113.7 61000 typ srflx raddr 0.0.0.0 rport 0'), true],
		['IPv6 addresses of one /64', sdp('2001:db8:1:2:aaaa::1 50000 typ host'), sdp('2001:db8:1:2::9 50001 typ host'), true],
		['different public addresses', sdp('203.0.113.7 50000 typ srflx'), sdp('198.51.100.3 50000 typ srflx', '2001:db8:9:9::1 5 typ host'), false],
		['private and link-local addresses alone', sdp('192.168.1.5 50000 typ host', 'fe80::1 50000 typ host'), sdp('192.168.1.9 50000 typ host', 'fe80::2 50000 typ host'), false]
	])('%s', (_name, local, remote, expected) => {
		expect(sameNetwork(local, remote)).toBe(expected);
	});

	it('names an address of the other end in the local network', () => {
		const mine = sdp('2001:db8:1:2:aaaa::1 50000 typ host', '203.0.113.7 50000 typ srflx');
		expect(localAddressOf(mine, sdp('203.0.113.7 61000 typ srflx', '2001:db8:1:2::9 50001 typ host', '10.0.0.21 54501 typ host'))).toBe('10.0.0.21:54501');
		expect(localAddressOf(mine, sdp('ab12.local 5 typ host', '2001:db8:1:2::9 50001 typ host'))).toBe('[2001:db8:1:2::9]:50001');
		expect(localAddressOf(mine, sdp('ab12.local 5 typ host', '203.0.113.7 61000 typ srflx'))).toBeUndefined();
	});
});
