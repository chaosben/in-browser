// Pictures from the system clipboard (a screenshot taken by the operating system): the start page makes a project of
// one, the editor inserts it at the playhead. Ctrl+V comes as a `paste` event; the ribbon's “Paste” reads the
// clipboard itself (the browser may ask first).

import { inTextField } from '@in-browser/brand/ui/typing.js';
import { formatDateTime, m } from '#lib/i18n/index.js';
import { isImageFile } from '#lib/media/images.js';

const EXTENSIONS: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' };

/** Name of a pasted picture and of the project made of it, e.g. “Screenshot 07.12.26, 14:30” */
export const screenshotName = () => m.common.screenshotName(formatDateTime(Date.now(), 'short'));

/** The clipboard gives a picture a name of its own (“image.png”): it gets the screenshot's */
function named(blob: Blob, type: string): File {
	return new File([blob], `${screenshotName()}.${EXTENSIONS[type] ?? 'png'}`, { type });
}

/** Pictures of a `paste` event (none: text or items of our own were pasted) */
export function pastedImages(data: DataTransfer | null): File[] {
	return Array.from(data?.files ?? [])
		.filter(isImageFile)
		.map((file) => named(file, file.type));
}

/** Pictures in the system clipboard, read on a command; `[]` when there are none or the browser doesn't let us read */
export async function readClipboardImages(): Promise<File[]> {
	if (!navigator.clipboard?.read) return [];
	try {
		const files: File[] = [];
		for (const item of await navigator.clipboard.read()) {
			const type = item.types.find((t) => t in EXTENSIONS);
			if (type) files.push(named(await item.getType(type), type));
		}
		return files;
	} catch (e) {
		// Refused or nothing readable: the clipboard of our own items is pasted instead
		console.info('[screen-capture] clipboard not readable', e);
		return [];
	}
}

/** Puts a PNG into the system clipboard; the promise keeps the click's permission while the picture is drawn */
export async function copyPicture(png: Promise<Blob>): Promise<void> {
	await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
}

/** Whether this browser can put a picture into the clipboard */
export const canCopyPicture = () => typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;

/** Whether a `paste` event is meant for us: not in a text field, not with a modal dialog open */
export function pasteIsOurs(e: ClipboardEvent): boolean {
	return !document.querySelector('dialog[open]:modal') && !inTextField(e.target);
}
