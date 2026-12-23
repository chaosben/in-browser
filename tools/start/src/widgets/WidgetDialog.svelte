<script lang="ts">
	// The settings of one widget: its title and what its kind has (links, feeds and how often they are fetched, a
	// folder, how many entries, a note's file) – what it shows; how is chosen in the menu “View” alone. “Done” keeps everything as one change, Esc
	// and “Cancel” keep nothing.
	import Modal from '@in-browser/brand/Modal.svelte';
	import { chooseFiles } from '@in-browser/files/dialog.svelte.js';
	import { filesMessages } from '@in-browser/files/i18n/index.svelte.js';
	import { displayPath } from '@in-browser/files/sources/registry.js';
	import { parent } from '@in-browser/files/path.js';
	import { PLAYABLE_EXTENSIONS } from '@in-browser/media/sources.js';
	import { openMenuBelow, type MenuEntry } from '@in-browser/brand/ui/context-menu.svelte.js';
	import ColorButton from '@in-browser/graphics/ColorButton.svelte';
	import IconPicker from '@in-browser/graphics/IconPicker.svelte';
	import type { IconData } from '@in-browser/graphics/icons/types.js';
	import { jobs } from '@in-browser/jobs/client.svelte.js';
	import type { Feed } from '@in-browser/jobs/feed/parse.js';
	import { feedKind } from '@in-browser/jobs/kinds/feed.js';
	import { board } from '#lib/model/board.svelte.js';
	import { COUNT_CHOICES, countOf, EVERY_CHOICES, everyOf, feedUrls } from '#lib/model/feeds.js';
	import { dropUnused, findPlaces, hiddenParts, placeOf, WEATHER_EVERY_CHOICES, WEATHER_PARTS, weatherEveryOf, type Place } from '#lib/model/weather.js';
	import { iconUrl, LINK_COLORS, linksOf, webUrl, type Link } from '#lib/model/links.js';
	import { PRESETS, searchesOf, storedSearch, templateProblem, type Search } from '#lib/model/search.js';
	import { ALL_TOOLS, toolsOf } from '#lib/model/tools.js';
	import { chooseNoteFile, newNoteFile } from '#lib/model/notes.js';
	import { toolName } from '@in-browser/brand/i18n/index.svelte.js';
	import { TOOL_ICONS } from '@in-browser/brand/tool-icons.js';
	import { locale, m } from '#lib/i18n/index.js';
	import { untrack } from 'svelte';
	import { viewOf, widgetKind } from './index.js';

	let { id, onclose }: { id: string; onclose: () => void } = $props();

	const widget = untrack(() => board.widget(id));
	const type = widget?.type ?? '';
	let title = $state(widget?.title ?? '');
	let links = $state<Link[]>(widget ? linksOf(widget.config) : []);
	let searches = $state<Search[]>(widget ? searchesOf(widget.config, locale) : []);
	let tools = $state(toolsOf(widget));
	let feeds = $state<string[]>(feedUrls(widget));
	let count = $state(widget ? (type === 'feed' ? countOf(widget) : typeof widget.config.count === 'number' ? widget.config.count : 10) : 10);
	let every = $state(widget ? (type === 'weather' ? weatherEveryOf(widget) : everyOf(widget)) : 30);
	let place = $state<Place | null>(placeOf(widget));
	let hide = $state<string[]>(hiddenParts(widget));
	let placeQuery = $state('');
	let places = $state<Place[] | null>(null);
	let placeNote = $state('');
	let folder = $state(typeof widget?.config.path === 'string' ? widget.config.path : '/');
	let mediaPath = $state(widget?.type === 'media' && typeof widget?.config.path === 'string' ? widget.config.path : '');
	let seconds = $state(typeof widget?.config.seconds === 'number' ? widget.config.seconds : 5);
	let notePath = $state(typeof widget?.config.path === 'string' ? widget.config.path : '');
	let iconFor = $state<string | null>(null);
	let newFeed = $state('');
	let checks = $state<Record<string, string>>({});
	let busy = $state(false);

	const kindName = m.types[type] ?? type;
	const kind = widgetKind(type);

	function addLink() {
		links.push({ id: crypto.randomUUID().slice(0, 8), title: '', url: '', color: LINK_COLORS[links.length % LINK_COLORS.length], icon: null });
	}

	function addPreset(key: string) {
		const preset = PRESETS[key];
		searches.push({ id: crypto.randomUUID().slice(0, 8), preset: key, name: preset.name, url: preset.url.replace('{lang}', locale), color: preset.color, glyph: preset.glyph, icon: null });
	}

	function addOwnSearch() {
		searches.push({ id: crypto.randomUUID().slice(0, 8), name: '', url: '', color: LINK_COLORS[searches.length % LINK_COLORS.length], icon: null });
	}

	/** “Add search”: the ready ones (those already there disabled), then an own one */
	function searchMenu(e: MouseEvent) {
		const entries: MenuEntry[] = Object.entries(PRESETS).map(([key, preset]) => ({
			label: preset.name,
			icon: preset.glyph,
			disabled: searches.some((s) => s.preset === key),
			run: () => addPreset(key)
		}));
		openMenuBelow(e, [...entries, { separator: true }, { label: m.search.own, icon: 'icon-[material-symbols-light--edit-outline]', run: addOwnSearch }]);
	}

	/** “Add tool”: every tool of the suite, those already there disabled */
	function toolMenu(e: MouseEvent) {
		openMenuBelow(
			e,
			ALL_TOOLS.map((tool) => ({ label: toolName(tool), icon: TOOL_ICONS[tool].class, disabled: tools.includes(tool), run: () => tools.push(tool) }))
		);
	}

	/** The colors the widget's entries have, offered first in the color field */
	const usedColors = $derived([...new Set([...links, ...searches].filter((entry) => !('preset' in entry && entry.preset)).map((entry) => entry.color))]);

	async function searchPlaces() {
		if (!placeQuery.trim()) return;
		placeNote = m.weather.searching;
		try {
			places = await findPlaces(placeQuery, locale);
			placeNote = places.length ? '' : m.weather.noPlaces;
		} catch (e) {
			console.warn('[start] places', e);
			places = null;
			placeNote = m.weather.searchFailed;
		}
	}

	async function addFeed() {
		const request = feedKind.normalize({ url: newFeed });
		if (!request) {
			checks[newFeed] = m.feed.refused;
			return;
		}
		const url = request.url;
		newFeed = '';
		if (!feeds.includes(url)) feeds.push(url);
		checks[url] = m.feed.checking;
		const outcome = await jobs.ask('feed', request, { fresh: true });
		if ('result' in outcome) {
			const feed = outcome.result as Feed;
			checks[url] = m.feed.found(feed.title || url, feed.entries.length);
		} else if (outcome.error.code === 'invalid') checks[url] = m.feed.notFeed;
		else if (outcome.error.code === 'refused') checks[url] = m.feed.refused;
		else checks[url] = jobs.executors.some((e) => e.kinds.includes('feed')) ? m.feed.viaHub : m.feed.hubOnly;
	}

	async function chooseFolder() {
		const picked = await chooseFiles({ mode: 'folder', folder, accept: [], title: m.folder.path });
		if (picked?.[0]) folder = picked[0];
	}

	async function chooseMediaFolder() {
		const picked = await chooseFiles({ mode: 'folder', folder: mediaPath ? parent(mediaPath) : '/', accept: [], title: m.media.chooseFolder });
		if (picked?.[0]) mediaPath = picked[0];
	}

	async function chooseMediaFile() {
		const picked = await chooseFiles({ mode: 'open', folder: mediaPath ? parent(mediaPath) : '/', accept: [...PLAYABLE_EXTENSIONS], title: m.media.chooseFileTitle });
		if (picked?.[0]) mediaPath = picked[0];
	}

	async function chooseNote() {
		const picked = await chooseNoteFile(notePath || null);
		if (picked) notePath = picked;
	}

	async function newNote() {
		try {
			notePath = await newNoteFile();
		} catch (e) {
			console.error('[start] note', e);
		}
	}

	async function done() {
		if (!widget) return onclose();
		busy = true;
		let config: Record<string, unknown> = {};
		if (type === 'links') config = { links: links.filter((l) => webUrl(l.url)).map((l) => ({ ...$state.snapshot(l), url: webUrl(l.url) })) };
		else if (type === 'tools') {
			// Tools of a newer version stay behind the chosen ones
			const later = Array.isArray(widget.config.tools) ? widget.config.tools.filter((t) => typeof t === 'string' && !(ALL_TOOLS as string[]).includes(t)) : [];
			config = { tools: [...$state.snapshot(tools), ...later] };
		} else if (type === 'search') config = { searches: searches.filter((s) => s.preset || !templateProblem(s.url)).map((s) => storedSearch($state.snapshot(s) as Search)) };
		else if (type === 'feed') config = { feeds: $state.snapshot(feeds), count, every };
		else if (type === 'weather') config = { place: $state.snapshot(place), every, hide: $state.snapshot(hide) };
		else if (type === 'recent') config = { count };
		else if (type === 'folder') config = { path: folder };
		else if (type === 'media') config = { ...(mediaPath ? { path: mediaPath } : {}), seconds };
		else if (type === 'note' && notePath) config = { path: notePath };
		try {
			await board.update(id, { title: title.trim(), config });
			await dropUnused([widget], [...board.files.keys()].map((k) => board.widget(k)));
			onclose();
		} catch (e) {
			console.error('[start] settings', e);
		} finally {
			busy = false;
		}
	}
</script>

<!-- The symbol of a link or an own search: “No symbol” above the icon sets, closed after a choice -->
{#snippet iconPanel(icon: IconData | null, pick: (icon: IconData | null) => void)}
	<div class="flex flex-col gap-1">
		{#if icon}
			<button
				type="button"
				class="btn btn-ghost btn-xs self-end"
				onclick={() => {
					pick(null);
					iconFor = null;
				}}>{m.links.noIcon}</button
			>
		{/if}
		<div class="h-80 overflow-hidden">
			<IconPicker
				onpick={(chosen) => {
					pick(chosen);
					iconFor = null;
				}}
			/>
		</div>
	</div>
{/snippet}

<Modal {onclose} {busy} labelledby="widget-settings-title">
	<div class="modal-box flex max-h-[90vh] max-w-2xl flex-col gap-3">
		<h2 id="widget-settings-title" class="flex items-center gap-2 text-lg font-semibold">
			{#if kind}<span class={[kind.icon, 'size-6']} aria-hidden="true"></span>{/if}
			{m.settings.title(kindName)}
		</h2>
		<form
			class="flex min-h-0 flex-col gap-3 overflow-y-auto"
			onsubmit={(e) => {
				e.preventDefault();
				void done();
			}}
		>
			<label class="flex flex-col gap-1">
				<span class="text-sm">{m.settings.name}</span>
				<input class="input w-full" bind:value={title} placeholder={kindName} />
			</label>

			{#if type === 'links'}
				<ul class="flex flex-col gap-2">
					{#each links as link, i (link.id)}
						<li class="border-base-300 flex flex-col gap-2 rounded-box border p-2">
							<div class="flex flex-wrap items-center gap-2">
								<button
									type="button"
									class="flex size-10 shrink-0 items-center justify-center rounded-xl"
									style:background-color={link.color}
									title={m.links.chooseIcon}
									aria-label={m.links.chooseIcon}
									onclick={() => (iconFor = iconFor === link.id ? null : link.id)}
								>
									{#if link.icon}<img src={iconUrl(link.icon, '#ffffff')} alt="" class="size-6" />{:else}<span class="icon-[material-symbols-light--add-link] size-6 text-white" aria-hidden="true"></span>{/if}
								</button>
								<ColorButton value={link.color} label={m.links.color} opaque projectColors={usedColors} onchange={(value) => (link.color = value ?? link.color)} />
								<input class="input input-sm min-w-0 flex-1" bind:value={link.title} placeholder={m.links.label} aria-label={m.links.label} />
								<input class={['input input-sm order-last min-w-0 basis-full sm:order-none sm:flex-[2] sm:basis-0', link.url && !webUrl(link.url) && 'input-warning']} type="url" bind:value={link.url} placeholder="https://" aria-label={m.links.url} />
								<button type="button" class="btn btn-ghost btn-sm btn-square" disabled={i === 0} title={m.links.up} aria-label={m.links.up} onclick={() => links.splice(i - 1, 0, ...links.splice(i, 1))}>
									<span class="icon-[material-symbols-light--arrow-upward] size-5" aria-hidden="true"></span>
								</button>
								<button type="button" class="btn btn-ghost btn-sm btn-square" title={m.links.removeLink} aria-label={m.links.removeLink} onclick={() => links.splice(i, 1)}>
									<span class="icon-[material-symbols-light--delete-outline] size-5" aria-hidden="true"></span>
								</button>
							</div>
							{#if iconFor === link.id}
								{@render iconPanel(link.icon, (icon) => (link.icon = icon))}
							{/if}
						</li>
					{/each}
				</ul>
				<button type="button" class="btn btn-sm self-start" onclick={addLink}>
					<span class="icon-[material-symbols-light--add] size-5" aria-hidden="true"></span>{m.links.addLink}
				</button>
				{#if links.some((l) => l.url && !webUrl(l.url))}<p class="text-warning text-sm">{m.links.invalid}</p>{/if}
			{:else if type === 'tools'}
				<div class="flex flex-col gap-2">
					<span class="text-sm">{m.tools.chosen}</span>
					<ul class="flex flex-col gap-1">
						{#each tools as tool, i (tool)}
							<li class="flex items-center gap-2">
								<span class="flex size-8 shrink-0 items-center justify-center rounded-lg" style:background-color={TOOL_ICONS[tool].color} aria-hidden="true">
									<span class={[TOOL_ICONS[tool].class, 'size-6 text-white']}></span>
								</span>
								<span class="min-w-0 flex-1 truncate">{toolName(tool)}</span>
								<button type="button" class="btn btn-ghost btn-sm btn-square" disabled={i === 0} title={m.tools.up} aria-label={m.tools.up} onclick={() => tools.splice(i - 1, 0, ...tools.splice(i, 1))}>
									<span class="icon-[material-symbols-light--arrow-upward] size-5" aria-hidden="true"></span>
								</button>
								<button type="button" class="btn btn-ghost btn-sm btn-square" title={m.tools.remove} aria-label={m.tools.remove} onclick={() => tools.splice(i, 1)}>
									<span class="icon-[material-symbols-light--delete-outline] size-5" aria-hidden="true"></span>
								</button>
							</li>
						{/each}
					</ul>
					<button type="button" class="btn btn-sm self-start" onclick={toolMenu}>
						<span class="icon-[material-symbols-light--add] size-5" aria-hidden="true"></span>{m.tools.add}<span class="icon-[material-symbols-light--arrow-drop-down] size-5" aria-hidden="true"></span>
					</button>
				</div>
			{:else if type === 'search'}
				<div class="flex flex-col gap-2">
					<span class="text-sm">{m.search.searches}</span>
					<ul class="flex flex-col gap-2">
						{#each searches as search, i (search.id)}
							<li class="border-base-300 flex flex-col gap-2 rounded-box border p-2">
								<div class="flex flex-wrap items-center gap-2">
									{#if search.preset}
										<span class="flex size-8 shrink-0 items-center justify-center rounded-lg" style:background-color={search.color} aria-hidden="true">
											<span class={[search.glyph, 'size-6 text-white']}></span>
										</span>
										<span class="min-w-0 flex-1 truncate">{search.name}</span>
									{:else}
										<button
											type="button"
											class="flex size-8 shrink-0 items-center justify-center rounded-lg"
											style:background-color={search.color}
											title={m.links.chooseIcon}
											aria-label={m.links.chooseIcon}
											onclick={() => (iconFor = iconFor === search.id ? null : search.id)}
										>
											{#if search.icon}<img src={iconUrl(search.icon, '#ffffff')} alt="" class="size-6" />{:else}<span class="icon-[material-symbols-light--search] size-6 text-white" aria-hidden="true"></span>{/if}
										</button>
										<ColorButton value={search.color} label={m.links.color} opaque projectColors={usedColors} onchange={(value) => (search.color = value ?? search.color)} />
										<input class="input input-sm min-w-0 flex-1" bind:value={search.name} placeholder={m.search.name} aria-label={m.search.name} />
										<input
											class={['input input-sm order-last min-w-0 basis-full sm:order-none sm:flex-[2] sm:basis-0', search.url && templateProblem(search.url) && 'input-warning']}
											bind:value={search.url}
											placeholder="https://example.org/search?q=%s"
											aria-label={m.search.url}
										/>
									{/if}
									<button type="button" class="btn btn-ghost btn-sm btn-square" disabled={i === 0} title={m.search.up} aria-label={m.search.up} onclick={() => searches.splice(i - 1, 0, ...searches.splice(i, 1))}>
										<span class="icon-[material-symbols-light--arrow-upward] size-5" aria-hidden="true"></span>
									</button>
									<button type="button" class="btn btn-ghost btn-sm btn-square" title={m.search.removeSearch} aria-label={m.search.removeSearch} onclick={() => searches.splice(i, 1)}>
										<span class="icon-[material-symbols-light--delete-outline] size-5" aria-hidden="true"></span>
									</button>
								</div>
								{#if !search.preset}
									{#if search.url && templateProblem(search.url)}
										<p class="text-warning text-xs">{templateProblem(search.url) === 'placeholder' ? m.search.noPlaceholder : m.search.badAddress}</p>
									{/if}
									{#if iconFor === search.id}
										{@render iconPanel(search.icon, (icon) => (search.icon = icon))}
									{/if}
								{/if}
							</li>
						{/each}
					</ul>
					<button type="button" class="btn btn-sm self-start" onclick={searchMenu}>
						<span class="icon-[material-symbols-light--add] size-5" aria-hidden="true"></span>{m.search.add}<span class="icon-[material-symbols-light--arrow-drop-down] size-5" aria-hidden="true"></span>
					</button>
					{#if searches.some((s) => !s.preset)}<p class="text-xs opacity-70">{m.search.urlHint}</p>{/if}
				</div>
			{:else if type === 'feed'}
				<div class="flex flex-col gap-1">
					<span class="text-sm">{m.feed.feeds}</span>
					<ul class="flex flex-col gap-1">
						{#each feeds as url, i (url)}
							<li class="flex items-center gap-2">
								<span class="min-w-0 flex-1">
									<span class="block truncate text-sm">{url}</span>
									{#if checks[url]}<span class="block text-xs opacity-70">{checks[url]}</span>{/if}
								</span>
								<button type="button" class="btn btn-ghost btn-sm btn-square" title={m.common.remove} aria-label={m.common.remove} onclick={() => feeds.splice(i, 1)}>
									<span class="icon-[material-symbols-light--delete-outline] size-5" aria-hidden="true"></span>
								</button>
							</li>
						{/each}
					</ul>
					<div class="flex gap-2">
						<input
							class="input input-sm min-w-0 flex-1"
							type="url"
							bind:value={newFeed}
							placeholder="https://"
							aria-label={m.feed.url}
							onkeydown={(e) => {
								if (e.key === 'Enter') {
									e.preventDefault();
									void addFeed();
								}
							}}
						/>
						<button type="button" class="btn btn-sm" disabled={!newFeed.trim()} onclick={() => void addFeed()}>{m.common.add}</button>
					</div>
					<span class="text-xs opacity-70">{checks[newFeed] ?? m.feed.urlHint}</span>
				</div>
				<div class="flex flex-wrap gap-3">
					<label class="flex flex-col gap-1">
						<span class="text-sm">{m.feed.count}</span>
						<select class="select select-sm" bind:value={count}>
							{#each COUNT_CHOICES as n (n)}<option value={n}>{n}</option>{/each}
						</select>
					</label>
					<label class="flex flex-col gap-1">
						<span class="text-sm">{m.feed.every}</span>
						<select class="select select-sm" bind:value={every}>
							{#each EVERY_CHOICES as minutes (minutes)}<option value={minutes}>{m.feed.everyOption(minutes)}</option>{/each}
						</select>
					</label>
				</div>
			{:else if type === 'weather'}
				<div class="flex flex-col gap-2">
					<span class="text-sm">{m.weather.place}</span>
					<p class={place ? '' : 'opacity-70'}>{place ? [place.name, place.detail].filter(Boolean).join(', ') : m.weather.noPlace}</p>
					<div class="flex gap-2">
						<input
							class="input input-sm min-w-0 flex-1"
							type="search"
							bind:value={placeQuery}
							placeholder={m.weather.findPlace}
							aria-label={m.weather.findPlace}
							onkeydown={(e) => {
								if (e.key === 'Enter') {
									e.preventDefault();
									void searchPlaces();
								}
							}}
						/>
						<button type="button" class="btn btn-sm" disabled={!placeQuery.trim()} onclick={() => void searchPlaces()}>{m.weather.search}</button>
					</div>
					{#if places?.length}
						<ul class="menu menu-sm bg-base-200 rounded-box w-full">
							{#each places as found, i (i)}
								<li>
									<button
										type="button"
										onclick={() => {
											place = found;
											places = null;
											placeQuery = '';
										}}
									>
										<span class="font-medium">{found.name}</span><span class="opacity-70">{found.detail}</span>
									</button>
								</li>
							{/each}
						</ul>
					{/if}
					<span class="text-xs opacity-70">{placeNote || m.weather.searchHint}</span>
				</div>
				<label class="flex flex-col gap-1">
					<span class="text-sm">{m.feed.every}</span>
					<select class="select select-sm w-fit" bind:value={every}>
						{#each WEATHER_EVERY_CHOICES as minutes (minutes)}<option value={minutes}>{m.feed.everyOption(minutes)}</option>{/each}
					</select>
				</label>
				<!-- The compact view shows none of them -->
				<fieldset class="flex flex-col gap-1" disabled={!!widget && viewOf(widget) === 'compact'}>
					<legend class="mb-1 text-sm">{m.weather.show}</legend>
					{#each WEATHER_PARTS as part (part)}
						<label class="flex w-fit cursor-pointer items-center gap-2 py-1">
							<input
								type="checkbox"
								class="checkbox checkbox-sm"
								checked={!hide.includes(part)}
								onchange={(e) => (hide = e.currentTarget.checked ? hide.filter((p) => p !== part) : [...hide, part])}
							/>
							<span class="text-sm">{m.weather.parts[part]}</span>
						</label>
					{/each}
				</fieldset>
			{:else if type === 'recent'}
				<label class="flex flex-col gap-1">
					<span class="text-sm">{m.recent.count}</span>
					<select class="select select-sm w-fit" bind:value={count}>
						{#each [5, 10, 15, 20, 30] as n (n)}<option value={n}>{n}</option>{/each}
					</select>
				</label>
			{:else if type === 'folder'}
				<div class="flex flex-col gap-1">
					<span class="text-sm">{m.folder.path}</span>
					<div class="flex items-center gap-2">
						<span class="min-w-0 flex-1 truncate">{displayPath(folder, filesMessages().root)}</span>
						<button type="button" class="btn btn-sm" onclick={() => void chooseFolder()}>{m.folder.choose}</button>
					</div>
				</div>
			{:else if type === 'media'}
				<div class="flex flex-col gap-1">
					<span class="text-sm">{m.media.source}</span>
					<div class="flex flex-wrap items-center gap-2">
						<span class="min-w-0 flex-1 truncate">{mediaPath ? displayPath(mediaPath, filesMessages().root) : '–'}</span>
						<button type="button" class="btn btn-sm" onclick={() => void chooseMediaFolder()}>{m.media.chooseFolder}</button>
						<button type="button" class="btn btn-sm" onclick={() => void chooseMediaFile()}>{m.media.chooseFile}</button>
					</div>
				</div>
				<label class="flex flex-col gap-1">
					<span class="text-sm">{m.media.seconds}</span>
					<select class="select select-sm w-fit" bind:value={seconds}>
						{#each [3, 5, 10, 15, 30, 60] as n (n)}<option value={n}>{m.media.secondsOption(n)}</option>{/each}
					</select>
				</label>
			{:else if type === 'note'}
				<div class="flex flex-col gap-1">
					<span class="text-sm">{m.note.file}</span>
					<div class="flex flex-wrap items-center gap-2">
						<span class="min-w-0 flex-1 truncate">{notePath ? displayPath(notePath, filesMessages().root) : '–'}</span>
						<button type="button" class="btn btn-sm" onclick={() => void chooseNote()}>{m.note.choose}</button>
						<button type="button" class="btn btn-sm" onclick={() => void newNote()}>{m.note.newFile}</button>
					</div>
				</div>
			{/if}

			<div class="modal-action mt-1">
				<button type="button" class="btn" onclick={onclose} disabled={busy}>{m.common.cancel}</button>
				<button type="submit" class="btn btn-primary" disabled={busy}>{m.common.done}</button>
			</div>
		</form>
	</div>
</Modal>
