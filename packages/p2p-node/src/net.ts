import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import { request as httpsRequest } from 'node:https';
import type { IncomingMessage } from 'node:http';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import { JobFailure, type Net } from '@in-browser/jobs/kinds/kind.js';

// The p2p-node's one way to the web for jobs (`@in-browser/jobs`): https GET only, without cookies, size and time
// capped. The address is checked **when connecting** – never a private, local or link-local one, also not after a
// redirect – so a job can't reach the user's router or another computer at home. Node built-ins only.

const blocked = new BlockList();
for (const [net, prefix] of [
	['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
	['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
	['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]
] as const)
	blocked.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [
	['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64], ['2001:db8::', 32], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]
] as const)
	blocked.addSubnet(net, prefix, 'ipv6');

/** Tests only (`e2e/p2p-node.e2e.ts`, a feed served on this computer): local addresses allowed */
const LOCAL_ALLOWED = process.env.IN_BROWSER_JOBS_LOCAL === 'on';

/** An address on the public internet (IPv4 mapped into IPv6 is judged as IPv4) */
export function isPublicAddress(address: string): boolean {
	const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
	if (mapped) return isPublicAddress(mapped);
	const family = isIP(address);
	if (!family) return false;
	return !blocked.check(address, family === 4 ? 'ipv4' : 'ipv6');
}

class Refused extends Error {
	readonly code = 'EREFUSED';
}

/** Resolves like the system, keeping only public addresses */
const publicLookup: LookupFunction = (hostname, options, callback) => {
	dnsLookup(hostname, { ...options, all: true }, (error, addresses: LookupAddress[]) => {
		if (error) return callback(error, '', 0);
		const allowed = addresses.filter((a) => LOCAL_ALLOWED || isPublicAddress(a.address));
		if (!allowed.length) return callback(new Refused(`private address: ${hostname}`), '', 0);
		if (options.all) (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, allowed);
		else callback(null, allowed[0].address, allowed[0].family);
	});
};

const MAX_REDIRECTS = 5;

function fetchOnce(url: URL, accept: string | undefined, timeout: number): Promise<IncomingMessage> {
	return new Promise((resolve, reject) => {
		const req = httpsRequest(url, {
			method: 'GET',
			headers: { 'user-agent': 'in-browser p2p-node', 'accept-encoding': 'gzip, deflate, br', ...(accept && { accept }) },
			lookup: publicLookup,
			timeout
		});
		req.on('response', resolve);
		req.on('timeout', () => req.destroy(new JobFailure('unreachable', 'timeout')));
		req.on('error', (e) => reject(e instanceof Refused ? new JobFailure('refused', 'address') : e instanceof JobFailure ? e : new JobFailure('unreachable', (e as NodeJS.ErrnoException).code ?? e.message)));
		req.end();
	});
}

async function body(response: IncomingMessage, maxBytes: number): Promise<Uint8Array> {
	const encoding = String(response.headers['content-encoding'] ?? '').toLowerCase();
	const stream =
		encoding === 'gzip' || encoding === 'x-gzip' ? response.pipe(createGunzip()) : encoding === 'deflate' ? response.pipe(createInflate()) : encoding === 'br' ? response.pipe(createBrotliDecompress()) : response;
	const parts: Buffer[] = [];
	let size = 0;
	for await (const chunk of stream as AsyncIterable<Buffer>) {
		size += chunk.length;
		if (size > maxBytes) {
			response.destroy();
			throw new JobFailure('invalid', 'too large');
		}
		parts.push(chunk);
	}
	return new Uint8Array(Buffer.concat(parts));
}

export const nodeNet: Net = {
	async get(address, { maxBytes, timeout, accept }) {
		const deadline = Date.now() + timeout;
		let url = new URL(address);
		for (let redirects = 0; ; redirects++) {
			if (url.protocol !== 'https:') throw new JobFailure('refused', 'https');
			// A literal address is connected without a lookup: checked here
			const host = url.hostname.replace(/^\[|\]$/g, '');
			if (isIP(host) && !LOCAL_ALLOWED && !isPublicAddress(host)) throw new JobFailure('refused', 'address');
			const left = deadline - Date.now();
			if (left <= 0) throw new JobFailure('unreachable', 'timeout');
			const response = await fetchOnce(url, accept, left);
			const status = response.statusCode ?? 0;
			const location = response.headers.location;
			if ([301, 302, 303, 307, 308].includes(status) && location) {
				response.resume();
				if (redirects >= MAX_REDIRECTS) throw new JobFailure('unreachable', 'redirects');
				url = new URL(location, url);
				continue;
			}
			if (status < 200 || status >= 300) {
				response.resume();
				throw new JobFailure('unreachable', `HTTP ${status}`);
			}
			return { bytes: await body(response, maxBytes), type: String(response.headers['content-type'] ?? ''), url: url.href };
		}
	}
};
