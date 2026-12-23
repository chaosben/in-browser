<script lang="ts">
	// Entries of one or more feeds, newest first. Each feed is a job (`@in-browser/jobs`): fetched by the user's
	// hub, or by this browser where the feed's server lets web pages read it. An entry opened is shown read – on
	// every device (`read.svelte.ts`). A line says why a feed has nothing, only where it applies.
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { jobs, type JobView } from '@in-browser/jobs/client.svelte.js';
	import type { Feed } from '@in-browser/jobs/feed/parse.js';
	import { board } from '#lib/model/board.svelte.js';
	import { countOf, everyFor, feedKey, feedUrls } from '#lib/model/feeds.js';
	import { readState } from '#lib/model/read.svelte.js';
	import { formatDateTime, formatShort, formatWhen } from '#lib/format.js';
	import { m } from '#lib/i18n/index.js';
	import { ROW_GAP, ROW_PAD, titleClass, viewOf, type WidgetProps } from './index.js';

	let { widget, density }: WidgetProps = $props();

	const urls = $derived(feedUrls(widget));
	/** Per feed the shortest time of all widgets showing it */
	const intervals = $derived(urls.map((url) => everyFor(url, [...board.files.keys()].map((id) => board.widget(id))) * 60_000));

	// The page keeps the jobs of the feeds it shows
	$effect(() => {
		const shown = urls;
		const times = intervals;
		untrack(() => shown.forEach((url, i) => void jobs.want('feed', { url }, times[i]).catch((e: unknown) => console.warn('[start] feed', e))));
		return () => shown.forEach((url) => jobs.release('feed', { url }));
	});

	interface FeedState {
		url: string;
		key: string;
		view: JobView;
		feed: Feed | null;
	}

	const isFeed = (v: unknown): v is Feed => !!v && typeof v === 'object' && Array.isArray((v as Feed).entries);

	// Two spellings of one address are one feed
	const feeds = $derived.by(() => {
		const keys = new Set<string>();
		return urls.flatMap((url): FeedState[] => {
			const key = feedKey(url);
			if (!key || keys.has(key)) return [];
			keys.add(key);
			const view = jobs.view('feed', { url });
			return [{ url, key, view, feed: isFeed(view.job?.result) ? view.job.result : null }];
		});
	});

	// A result fetched before the reader dropped repeated ids (or by an older hub) may still repeat one
	const entries = $derived.by(() => {
		const seen = new Set<string>();
		return feeds
			.flatMap((f) => (f.feed?.entries ?? []).map((e) => ({ ...e, key: f.key, source: f.feed?.title || hostOf(f.url) })))
			.filter((e) => !seen.has(`${e.key} ${e.id}`) && !!seen.add(`${e.key} ${e.id}`))
			.sort((a, b) => (b.date ?? 0) - (a.date ?? 0))
			.slice(0, countOf(widget));
	});

	// What the feeds no longer have leaves this reader's file
	$effect(() => {
		const current = feeds.filter((f) => f.feed).map((f) => [f.key, f.feed!.entries.map((e) => e.id)] as const);
		untrack(() => current.forEach(([key, ids]) => readState.prune(key, ids)));
	});

	function hostOf(url: string) {
		try {
			return new URL(url).host;
		} catch {
			return url;
		}
	}

	/** Why a feed shows nothing (or no fresh entries), or `null` */
	function noteOf(f: FeedState): { text: string; hub?: boolean } | null {
		const { care, error, job } = f.view;
		if (f.feed && care.state !== 'cared' && !error) return null;
		if (error?.code === 'invalid') return { text: m.feed.notFeed };
		if (error?.code === 'refused') return { text: m.feed.refused };
		let text: string | null = null;
		let hub = false;
		if (care.state === 'cared') text = error ? m.feed.unreachable : f.feed ? null : m.feed.viaHub;
		else if (care.state === 'silent') text = m.feed.silent(formatDateTime(care.seen));
		else if (care.state === 'unknownKind') text = m.feed.update;
		else if (error) {
			text = m.feed.hubOnly;
			hub = true;
		} else if (!f.feed) text = m.feed.loading;
		if (f.feed && job?.changed && care.state !== 'cared') text = `${m.feed.stand(formatDateTime(Math.min(job.changed, Date.now())))}${text ? ' · ' + text : ''}`;
		return text ? { text, hub } : null;
	}

	const open = (key: string, id: string) => readState.markRead(key, [id]);

	const view = $derived(viewOf(widget));
	/** Pictures that didn't load: the entry shows like one without */
	const broken = new SvelteSet<string>();
	type Entry = (typeof entries)[number];
	const pictureOf = (entry: Entry) => (entry.image && !broken.has(entry.image) ? entry.image : null);
	/** “With pictures”: entries without one keep its place free, so all texts line up – unless none has any */
	const pictured = $derived(entries.some(pictureOf));
</script>

<!-- Of a read entry as pale as its text -->
{#snippet picture(entry: Entry, read: boolean, cls: string)}
	{@const src = pictureOf(entry)}
	{#if src}
		<img {src} alt="" loading="lazy" referrerpolicy="no-referrer" class={['bg-base-200 shrink-0 object-cover', read && 'opacity-60', cls]} onerror={() => broken.add(src)} />
	{/if}
{/snippet}

{#snippet meta(entry: Entry, read: boolean)}
	<span class="block truncate text-xs opacity-60">
		{#if read}<span class="sr-only">{m.feed.read} · </span>{/if}{entry.source}{entry.date ? ` · ${formatShort(entry.date)}` : ''}
	</span>
{/snippet}

<!-- The title in one line with its time (today) or day behind it -->
{#snippet titled(entry: Entry, read: boolean, title: string)}
	<span class="flex items-baseline gap-2">
		<span class={['min-w-0 flex-1 text-sm', titleClass(widget, 'truncate'), !read && 'font-medium']}>{title}</span>
		{#if entry.date}<span class="shrink-0 text-xs opacity-60" title={formatDateTime(entry.date)}>{formatWhen(entry.date)}</span>{/if}
	</span>
{/snippet}

{#snippet body(entry: Entry, read: boolean)}
	{@const title = entry.title || entry.summary}
	{#if view === 'tiles'}
		{@render picture(entry, read, 'mb-1 aspect-video w-full rounded-field')}
		<span class={['text-sm', titleClass(widget, 'line-clamp-3'), !read && 'font-medium']}>{title}</span>
		{#if density !== 'compact'}{@render meta(entry, read)}{/if}
	{:else if view === 'images'}
		<span class="flex gap-2">
			{#if pictureOf(entry)}
				{@render picture(entry, read, { compact: 'h-10 w-14 rounded-field', normal: 'h-14 w-20 rounded-field', roomy: 'h-20 w-28 rounded-field' }[density])}
			{:else if pictured}
				<span class={['shrink-0', { compact: 'w-14', normal: 'w-20', roomy: 'w-28' }[density]]} aria-hidden="true"></span>
			{/if}
			<span class="min-w-0 flex-1">
				<span class={['text-sm', titleClass(widget, 'line-clamp-2'), !read && 'font-medium']}>{title}</span>
				{@render meta(entry, read)}
				{#if density === 'roomy' && entry.summary && entry.title}<span class="line-clamp-2 text-xs opacity-80">{entry.summary}</span>{/if}
			</span>
		</span>
	{:else if view === 'titles'}
		{@render titled(entry, read, title)}
		{#if density === 'roomy'}<span class="block truncate text-xs opacity-60">{entry.source}</span>{/if}
	{:else}
		<!-- With text: the density shortens the text, it never drops it -->
		{#if density === 'compact'}
			{@render titled(entry, read, title)}
		{:else}
			<span class={['text-sm', titleClass(widget, 'line-clamp-2'), !read && 'font-medium']}>{title}</span>
			{@render meta(entry, read)}
		{/if}
		{#if entry.summary && entry.title}<span class={['text-xs opacity-80', { compact: 'line-clamp-1', normal: 'line-clamp-2', roomy: 'line-clamp-4' }[density]]}>{entry.summary}</span>{/if}
	{/if}
{/snippet}

{#if !urls.length}
	<p class="text-sm opacity-70">{m.feed.empty}</p>
{:else}
	{#if entries.length}
		<ul class={view === 'tiles' ? 'grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2' : ['flex flex-col', ROW_GAP[density]]}>
			{#each entries as entry (`${entry.key} ${entry.id}`)}
				{@const read = readState.isRead(entry.key, entry.id)}
				<li class="min-w-0">
					{#if entry.link}
						<a
							href={entry.link}
							target="_blank"
							rel="noopener noreferrer"
							class={['hover:bg-base-200 rounded-field block', view === 'tiles' ? 'p-1' : ['px-2', ROW_PAD[density]], read && 'text-base-content/60']}
							title={view === 'text' ? undefined : entry.summary || undefined}
							onclick={() => open(entry.key, entry.id)}
							onauxclick={(e) => e.button === 1 && open(entry.key, entry.id)}
						>
							{@render body(entry, read)}
						</a>
					{:else}
						<span class={['block', view === 'tiles' ? 'p-1' : ['px-2', ROW_PAD[density]]]}>{@render body(entry, false)}</span>
					{/if}
				</li>
			{/each}
		</ul>
	{:else if feeds.every((f) => f.feed)}
		<p class="text-sm opacity-70">{m.feed.noEntries}</p>
	{/if}
	{#each feeds as f (f.key)}
		{@const note = noteOf(f)}
		{#if note}
			<p class="mt-1 text-xs opacity-70">
				{#if feeds.length > 1}<span class="font-medium">{f.feed?.title || hostOf(f.url)}:</span>{/if}
				{note.text}
				{#if note.hub}<a href="/help/hub" target="_blank" rel="noopener" class="link">{m.feed.learnMore}</a>{/if}
			</p>
		{/if}
	{/each}
{/if}
