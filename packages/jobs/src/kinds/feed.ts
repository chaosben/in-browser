import { decodeFeed, fitFeed, MAX_FEED_BYTES, NotAFeed, parseFeed, webLink, type Feed } from '../feed/parse.js';
import { JobFailure, type Kind } from './kind.js';

// A news feed (RSS, Atom): most servers keep web pages from reading theirs (measured 2026-12-08: 49 of 62), so the
// user's hub fetches it – or the browser, where the server allows it. The result is text only: up to 100 entries,
// as many as fit into `MAX_RESULT` (it goes to every device whenever the feed changes).

export interface FeedRequest {
	url: string;
}

const MINUTE = 60_000;
const MAX_RESULT = 64 * 1024;

export const feedKind: Kind<FeedRequest, Feed> = {
	kind: 'feed',
	normalize(request) {
		const url = webLink((request as FeedRequest | null)?.url);
		if (!url || !url.startsWith('https:') || url.length > 2000) return null;
		return { url: url.replace(/#.*$/, '') };
	},
	every: { default: 30 * MINUTE, min: 15 * MINUTE, max: 24 * 60 * MINUTE },
	keep: 30 * 24 * 60 * MINUTE,
	browser: true,
	maxJobs: 200,
	maxResult: MAX_RESULT,
	async run(request, net) {
		const answer = await net.get(request.url, {
			maxBytes: MAX_FEED_BYTES,
			timeout: 20_000,
			mayBlock: true,
			accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9, */*;q=0.5'
		});
		try {
			return fitFeed(parseFeed(decodeFeed(answer.bytes, answer.type), answer.url), MAX_RESULT);
		} catch (e) {
			if (e instanceof NotAFeed) throw new JobFailure('invalid', e.message);
			throw e;
		}
	}
};
