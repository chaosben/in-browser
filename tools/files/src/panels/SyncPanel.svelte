<script lang="ts">
	// The panel “Sync” of Files: your other devices and where they meet, the folder on this computer and the log
	// for finding errors
	import type { PanelProps } from '@in-browser/brand/panels.js';
	import DevicesPanel from '#lib/components/DevicesPanel.svelte';
	import FolderSync from '#lib/components/FolderSync.svelte';
	import MeetingPlace from '#lib/components/MeetingPlace.svelte';
	import LogSection from '#lib/components/LogSection.svelte';
	import type { FilesPanelContext } from './context.js';

	// The parts keep their own state; nothing of the page is needed
	let _: PanelProps<FilesPanelContext> = $props();
</script>

<div class="flex min-w-0 flex-col gap-4 p-3">
	<DevicesPanel />
	<MeetingPlace />
	<div class="divider my-0"></div>
	<FolderSync />
	<div class="divider my-0"></div>
	<LogSection />
</div>
