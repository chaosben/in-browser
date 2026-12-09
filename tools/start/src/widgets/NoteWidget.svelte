<script lang="ts">
	// A note: a text file of My files (`config.path`), shown at once and kept current when it changes elsewhere.
	// Markdown shows formatted; a click into it (not on a link) or Enter opens the field, leaving it or Esc shows the
	// formatting again. Plain text is always the field. Typing is written 800 ms after it stops and when the field is
	// left; while the field is open the file is locked as in the Text Editor – a file open there is only shown here.
	import { tick, untrack } from 'svelte';
	import { toast } from '@in-browser/brand/ui/toast.svelte.js';
	import { flushWhenHidden, lockDocument } from '@in-browser/files/documents.js';
	import { FilesError, readText, watchSettled, write } from '@in-browser/files/fs.js';
	import { filesErrorText, filesMessages } from '@in-browser/files/i18n/index.svelte.js';
	import { safeMarkdown } from '@in-browser/files/markdown.js';
	import { displayPath } from '@in-browser/files/sources/registry.js';
	import { board } from '#lib/model/board.svelte.js';
	import { chooseNoteFile, isMarkdown, moveNoteText, newNoteFile, noteLock } from '#lib/model/notes.js';
	import { m } from '#lib/i18n/index.js';
	import type { WidgetProps } from './index.js';

	let { id, widget, density }: WidgetProps = $props();

	const path = $derived(typeof widget.config.path === 'string' && widget.config.path.startsWith('/') ? widget.config.path : null);
	/** The text of the first form, still in the widget's file */
	const legacy = $derived(!path && typeof widget.config.text === 'string' ? widget.config.text : null);
	const markdown = $derived(!!path && isMarkdown(path));

	let text = $state('');
	let status = $state<'loading' | 'ready' | 'missing' | 'failed'>('loading');
	let problem = $state('');
	let editing = $state(false);
	/** Another tab (the Text Editor) has the file open */
	let elsewhere = $state(false);
	let field = $state<HTMLTextAreaElement | null>(null);
	let release: (() => void) | null = null;
	/** Typed and not written yet */
	let dirty = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let moving = false;

	const html = $derived(markdown ? safeMarkdown(text) : '');
	const textSize = $derived({ compact: 'text-xs', normal: 'text-sm', roomy: 'text-base' }[density]);

	function fail(e: unknown) {
		console.error('[start] note', e);
		status = 'failed';
		problem = filesErrorText(e);
	}

	async function load(p: string) {
		try {
			const read = await readText(p);
			if (p !== path || dirty) return;
			text = read;
			status = 'ready';
		} catch (e) {
			if (p !== path) return;
			if (e instanceof FilesError && e.code === 'notFound') status = 'missing';
			else fail(e);
		}
	}

	// The first form: its text moves into a file once; the widget's text goes only after the file holds it
	$effect(() => {
		if (legacy === null || moving) return;
		const [old, title] = [legacy, widget.title];
		moving = true;
		untrack(() =>
			moveNoteText(id, title, old)
				.then((p) => board.update(id, { config: { path: p, text: undefined } }))
				.catch(fail)
				.finally(() => (moving = false))
		);
	});

	$effect(() => {
		const p = path;
		if (!p) {
			if (legacy === null) status = 'missing';
			return;
		}
		untrack(() => {
			status = 'loading';
			void load(p);
		});
		return watchSettled(
			(paths) => paths.some((q) => q === p || p.startsWith(q + '/')),
			300,
			() => !dirty && !editing && void load(p)
		);
	});

	/** Opens the field: the file's lock first, then what was written last */
	async function edit() {
		if (!path || editing || status !== 'ready') return;
		const held = await lockDocument(noteLock(path));
		elsewhere = !held;
		if (!held) return;
		release = held;
		await load(path);
		editing = true;
		await tick();
		field?.focus();
	}

	function save(): Promise<void> {
		clearTimeout(timer);
		timer = undefined;
		if (!dirty || !path) return Promise.resolve();
		dirty = false;
		return write(path, text).catch((e: unknown) => {
			dirty = true;
			console.error('[start] note', e);
			toast(m.note.failed(filesErrorText(e)), 'error', 8000);
		});
	}

	/** Leaves the field: the last typing written, then the lock given up */
	async function leave() {
		if (!editing) return;
		editing = false;
		await save();
		release?.();
		release = null;
	}

	$effect(() => (editing ? flushWhenHidden(() => void save()) : undefined));
	$effect(() => () => {
		const held = release;
		void save().finally(() => held?.());
	});

	async function choose() {
		const picked = await chooseNoteFile(path);
		if (picked) await board.update(id, { config: { path: picked } }).catch(fail);
	}

	async function create() {
		try {
			await board.update(id, { config: { path: await newNoteFile() } });
		} catch (e) {
			fail(e);
		}
	}
</script>

{#if status === 'missing' || status === 'failed'}
	<div class="flex flex-col items-start gap-2 text-sm">
		<p class="opacity-80">{status === 'failed' ? m.note.failed(problem) : path ? m.note.missing(displayPath(path, filesMessages().root)) : m.note.empty}</p>
		<div class="flex flex-wrap gap-2">
			<button type="button" class="btn btn-sm" onclick={() => void choose()}>{m.note.choose}</button>
			<button type="button" class="btn btn-sm" onclick={() => void create()}>{m.note.newFile}</button>
		</div>
	</div>
{:else if status === 'loading'}
	<span class="loading loading-spinner loading-sm opacity-60"></span>
{:else}
	{#if elsewhere}<p class="text-xs opacity-70">{m.note.locked}</p>{/if}
	{#if markdown && !editing}
		<!-- A click into the text (not on a link) opens the field -->
		<div
			class={['note-markdown min-h-12 flex-1 cursor-text break-words', textSize]}
			role="button"
			tabindex="0"
			aria-label={m.note.edit}
			onclick={(e) => {
				if (!(e.target as HTMLElement).closest('a')) void edit();
			}}
			onkeydown={(e) => {
				if (e.key === 'Enter' && e.target === e.currentTarget) {
					e.preventDefault();
					void edit();
				}
			}}
		>
			{#if text.trim()}
				<!-- safeMarkdown: HTML of the text shows as text, links only http(s)/mailto, no pictures -->
				{@html html}
			{:else}
				<p class="opacity-60">{m.note.empty}</p>
			{/if}
		</div>
	{:else}
		<textarea
			bind:this={field}
			class={['textarea min-h-24 w-full flex-1 resize-none', textSize]}
			bind:value={text}
			readonly={!editing}
			placeholder={m.note.placeholder}
			aria-label={widget.title || m.types.note}
			onfocus={() => void edit()}
			oninput={() => {
				dirty = true;
				clearTimeout(timer);
				timer = setTimeout(() => void save(), 800);
			}}
			onkeydown={(e) => {
				if (e.key === 'Escape' && markdown) {
					e.stopPropagation();
					void leave();
				}
			}}
			onblur={() => void leave()}
		></textarea>
	{/if}
{/if}

<style>
	/* Markdown in the theme's colors: headings, lists, quotes and code kept small, so a note stays a note */
	.note-markdown :global(:where(h1, h2, h3, h4, h5, h6)) {
		font-weight: 600;
		line-height: 1.25;
		margin: 0.6em 0 0.3em;
	}
	.note-markdown :global(h1) {
		font-size: 1.3em;
	}
	.note-markdown :global(h2) {
		font-size: 1.15em;
	}
	.note-markdown :global(:where(p, ul, ol, blockquote, pre, table)) {
		margin: 0.4em 0;
	}
	.note-markdown :global(> :first-child) {
		margin-top: 0;
	}
	.note-markdown :global(ul) {
		list-style: disc;
		padding-left: 1.25em;
	}
	.note-markdown :global(ol) {
		list-style: decimal;
		padding-left: 1.25em;
	}
	.note-markdown :global(a) {
		text-decoration: underline;
	}
	.note-markdown :global(blockquote) {
		border-left: 3px solid var(--color-base-300);
		padding-left: 0.75em;
		opacity: 0.8;
	}
	.note-markdown :global(code) {
		font-family: ui-monospace, monospace;
		font-size: 0.9em;
		background: var(--color-base-200);
		border-radius: 0.25em;
		padding: 0.05em 0.3em;
	}
	.note-markdown :global(pre) {
		background: var(--color-base-200);
		border-radius: 0.375em;
		padding: 0.5em 0.75em;
		overflow-x: auto;
	}
	.note-markdown :global(pre code) {
		background: none;
		padding: 0;
	}
	.note-markdown :global(:where(th, td)) {
		border: 1px solid var(--color-base-300);
		padding: 0.2em 0.5em;
	}
	.note-markdown :global(hr) {
		border-color: var(--color-base-300);
		margin: 0.6em 0;
	}
</style>
