import { describe, expect, it } from 'vitest';
import { decodeFeed, fitFeed, MAX_FEED_BYTES, NotAFeed, parseFeed } from './parse.js';

const RSS = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE rss [<!ENTITY boom "&boom;&boom;">]>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel><title>Nachrichten &amp; mehr</title><link>https://example.org/</link>
<item><title><![CDATA[Erste <b>Meldung</b>]]></title><link>https://example.org/1</link><guid isPermaLink="false">id-1</guid>
<pubDate>Tue, 08 Dec 2026 10:00:00 +0100</pubDate>
<description>&lt;p&gt;Text mit &lt;a href="javascript:alert(1)"&gt;Link&lt;/a&gt; &amp;amp; &lt;script&gt;bad()&lt;/script&gt;Ende&lt;/p&gt;</description></item>
<item><title>Zweite</title><link>javascript:alert(2)</link><dc:date>2026-12-07T08:00:00Z</dc:date><content:encoded><![CDATA[<img src="x" onerror="y">Nur Text]]></content:encoded></item>
</channel></rss>`;

const ATOM = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title type="html">A &lt;i&gt;blog&lt;/i&gt;</title>
<link rel="self" href="https://blog.example/feed"/><link href="https://blog.example/"/>
<entry><id>tag:blog.example,2026:1</id><title>Post</title><link rel="alternate" href="/posts/1"/><updated>2026-12-01T12:00:00Z</updated><summary>Short</summary></entry>
</feed>`;

const RDF = `<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel rdf:about="https://old.example/"><title>Old</title><link>https://old.example/</link></channel>
<item rdf:about="https://old.example/a"><title>A</title><link>https://old.example/a</link><dc:date>2026-11-30</dc:date></item></rdf:RDF>`;

describe('parseFeed', () => {
	it('reads RSS 2.0 as plain text with only web links', () => {
		const feed = parseFeed(RSS, 'https://example.org/feed');
		expect(feed.title).toBe('Nachrichten & mehr');
		expect(feed.entries).toHaveLength(2);
		const [first, second] = feed.entries;
		expect(first).toMatchObject({ title: 'Erste Meldung', link: 'https://example.org/1', summary: 'Text mit Link & Ende', date: Date.parse('2026-12-08T09:00:00Z') });
		expect(first.id).toMatch(/^[0-9a-f]{12}$/);
		expect(second.link).toBeNull();
		expect(second.summary).toBe('Nur Text');
		expect(second.date).toBe(Date.parse('2026-12-07T08:00:00Z'));
	});

	it('reads Atom and RSS 1.0, links relative to the feed', () => {
		const atom = parseFeed(ATOM, 'https://blog.example/feed');
		expect(atom).toMatchObject({ title: 'A blog', link: 'https://blog.example/', entries: [{ title: 'Post', link: 'https://blog.example/posts/1', summary: 'Short' }] });
		const rdf = parseFeed(RDF, 'https://old.example/rss');
		expect(rdf).toMatchObject({ title: 'Old', entries: [{ title: 'A', link: 'https://old.example/a', date: Date.parse('2026-11-30') }] });
	});

	it.each([
		['a media thumbnail in a group', '<media:group><media:thumbnail url="https://i.example/a.jpg"/></media:group>', 'https://i.example/a.jpg'],
		['a media picture', '<media:content medium="image" url="https://i.example/b.png"/>', 'https://i.example/b.png'],
		['an enclosed picture', '<enclosure type="image/jpeg" url="https://i.example/c.jpg"/>', 'https://i.example/c.jpg'],
		['the first picture of the text', '<description>&lt;img src="https://i.example/d.jpg"&gt;</description>', 'https://i.example/d.jpg'],
		['no picture over http', '<media:thumbnail url="http://i.example/e.jpg"/>', undefined],
		['no picture as a script', '<media:thumbnail url="javascript:alert(1)"/>', undefined]
	])('takes %s as the entry’s picture', (_, xml, image) => {
		const feed = parseFeed(`<rss><channel><title>T</title><item><title>E</title>${xml}</item></channel></rss>`, 'https://f.example/');
		expect(feed.entries[0].image).toBe(image);
	});

	it('keeps ids stable and refuses what is no feed', () => {
		expect(parseFeed(RSS, 'https://example.org/feed').entries[0].id).toBe(parseFeed(RSS.replace('Erste', 'Geänderte'), 'https://example.org/feed').entries[0].id);
		expect(() => parseFeed('<!doctype html><html><body>Hi</body></html>', 'https://x.example/')).toThrow(NotAFeed);
	});

	it('refuses oversized input and reads the declared charset', () => {
		expect(() => decodeFeed(new Uint8Array(MAX_FEED_BYTES + 1))).toThrow(NotAFeed);
		const latin1 = new Uint8Array([...new TextEncoder().encode('<?xml version="1.0" encoding="ISO-8859-1"?><t>'), 0xe4, ...new TextEncoder().encode('</t>')]);
		expect(decodeFeed(latin1)).toContain('<t>ä</t>');
	});

	it('keeps the newest entries that fit instead of refusing a long feed', () => {
		const items = Array.from({ length: 150 }, (_, i) => `<item><title>${i}</title><link>https://a.example/${'x'.repeat(900)}${i}</link></item>`);
		const feed = parseFeed(`<rss><channel><title>Long</title>${items.join('')}</channel></rss>`, 'https://a.example/');
		expect(feed.entries).toHaveLength(100);
		const fitted = fitFeed(feed, 64 * 1024);
		expect(JSON.stringify(fitted).length).toBeLessThanOrEqual(64 * 1024);
		expect(fitted.entries.length).toBeGreaterThan(50);
		expect(fitted.entries[0].title).toBe('0');
		expect(fitFeed(feed, 1024 * 1024)).toBe(feed);
	});
});
