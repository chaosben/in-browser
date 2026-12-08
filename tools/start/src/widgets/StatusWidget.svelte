<script lang="ts">
	// The state of the suite at a glance: devices, synced folder, storage, trash and shares – each a way to where it
	// is changed; compact: symbols with their values only
	import { storageEstimate } from '@in-browser/files/cache.js';
	import { watchSettled } from '@in-browser/files/fs.js';
	import { p2pStatus } from '@in-browser/files/p2p/p2p.svelte.js';
	import { syncStatus } from '@in-browser/files/sync/sync.svelte.js';
	import { listTrash } from '@in-browser/files/trash-browser.js';
	import { formatBytes } from '#lib/format.js';
	import { m } from '#lib/i18n/index.js';
	import { densityOf, ROW_PAD, viewOf, type WidgetProps } from './index.js';

	let { widget }: WidgetProps = $props();
	const compact = $derived(viewOf(widget) === 'compact');
	const density = $derived(densityOf(widget));

	const view = $derived(p2pStatus.view);
	const others = $derived(view.devices.filter((d) => !d.self));
	let storage = $state<{ usage: number; quota: number } | null>(null);
	let trash = $state<number | null>(null);

	async function load() {
		const estimate = await storageEstimate().catch(() => null);
		storage = estimate && estimate.quota ? { usage: estimate.usage ?? 0, quota: estimate.quota } : null;
		trash = (await listTrash().catch(() => null))?.length ?? null;
	}

	$effect(() => {
		void load();
		return watchSettled(() => true, 2000, () => void load());
	});

	/** The synced folder's state as a symbol in a fixed place (a changing text would make the row jump) */
	const SYNC_ICONS: Record<string, string> = {
		idle: 'icon-[material-symbols-light--cloud-done-outline]',
		syncing: 'icon-[material-symbols-light--sync] animate-spin',
		paused: 'icon-[material-symbols-light--sync-problem] text-warning',
		setup: 'icon-[material-symbols-light--pending-outline] text-warning'
	};
	const syncState = $derived(syncStatus.folder ? { icon: SYNC_ICONS[syncStatus.state], text: m.status.folderStates[syncStatus.state] ?? '' } : null);

	const rows = $derived([
		{ label: m.status.devices, value: others.length ? m.status.devicesOnline(others.filter((d) => d.online).length, others.length) : m.status.devicesNone, href: '/files?panel=sync', icon: 'icon-[material-symbols-light--devices-outline]' },
		{ label: m.status.folderSync, value: syncStatus.folder ?? m.status.folderNone, state: syncState, href: '/files?panel=sync', icon: 'icon-[material-symbols-light--folder-copy-outline]' },
		{ label: m.status.storage, value: storage ? m.status.storageUsed(formatBytes(storage.usage), formatBytes(storage.quota)) : '–', href: '/help/storage', icon: 'icon-[material-symbols-light--hard-drive-outline]' },
		{ label: m.status.trash, value: trash === null ? '–' : m.status.trashCount(trash), href: '/files?trash', icon: 'icon-[material-symbols-light--delete-outline]' },
		{ label: m.status.shares, value: m.status.sharesCount(view.shares.length), href: '/files', icon: 'icon-[material-symbols-light--share-outline]' }
	]);
</script>

{#snippet state(s: { icon?: string; text: string } | null | undefined)}
	{#if s?.icon}<span class={[s.icon, 'size-4 shrink-0']} title={s.text} role="img" aria-label={s.text}></span>{/if}
{/snippet}

{#if compact}
	<ul class="flex flex-wrap gap-1">
		{#each rows as row (row.label)}
			<li class="min-w-0">
				<a href={row.href} class={['hover:bg-base-200 rounded-field flex items-center gap-1.5 px-2 text-sm', ROW_PAD[density]]} title={row.label} aria-label="{row.label}: {row.value}{row.state ? ` · ${row.state.text}` : ''}">
					<span class={[row.icon, 'size-5 shrink-0 opacity-70']} aria-hidden="true"></span>
					<span class="truncate">{row.value}</span>
					{@render state(row.state)}
				</a>
			</li>
		{/each}
	</ul>
{:else}
	<ul class="flex flex-col">
		{#each rows as row (row.label)}
			<li>
				<a href={row.href} class={['hover:bg-base-200 rounded-field flex items-center gap-2 px-2 text-sm', ROW_PAD[density]]}>
					<span class={[row.icon, 'size-5 shrink-0 opacity-70']} aria-hidden="true"></span>
					<span class="flex-1">{row.label}</span>
					<span class="truncate text-right opacity-70">{row.value}</span>
					{@render state(row.state)}
				</a>
			</li>
		{/each}
	</ul>
{/if}
