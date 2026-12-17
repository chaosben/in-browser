import { deviceTraits } from '@in-browser/files/p2p/names.js';
import { m } from '#lib/i18n/index.js';

// Which of the sync dialogs of Files is open (placed once in Home.svelte). What there is to see about syncing –
// devices, the folder on this computer, the log – is the side panel “Sync” (`panels/SyncPanel.svelte`).

/** `scopeSetup`: this device's folder choice after joining; `folderScope`: the synced folder's */
export type DevicesDialog = 'explain' | 'setup' | 'pair' | 'join' | 'scope' | 'scopeSetup' | 'folderScope' | 'place';

export const devicesUi = $state<{
	dialog: DevicesDialog | null;
	/** Key from a pairing link or typed */
	joinCode: string;
	/** The hub a pairing link names as where the devices meet (`place.ts`) */
	joinAt: string | null;
	/** Folder whose exclusion is being asked about */
	exclude: string | null;
}>({ dialog: null, joinCode: '', joinAt: null, exclude: null });

export function openDevicesDialog(dialog: DevicesDialog | null) {
	devicesUi.dialog = dialog;
}

export function closeDevicesDialog() {
	devicesUi.dialog = null;
}

/** Suggested name of this device, e.g. “Chrome on Windows” */
export function suggestedName(): string {
	const { browser, system } = deviceTraits(navigator.userAgent);
	const systemName = system === 'Android phone' ? m.devices.phone : system === 'Android tablet' ? m.devices.tablet : system;
	return m.devices.suggestion(browser, systemName);
}

/** Text with `**bold**` parts, split for rendering */
export function boldParts(text: string): { text: string; bold: boolean }[] {
	return text.split('**').map((part, i) => ({ text: part, bold: i % 2 === 1 }));
}
