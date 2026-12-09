import { exists, FilesError, list, readText, write } from '@in-browser/files/fs.js';
import { chooseFile } from '@in-browser/files/dialog.svelte.js';
import { parent, safeName, uniqueName } from '@in-browser/files/path.js';
import { m } from '#lib/i18n/index.js';

// A note is a text file of My files (decided by the user, 2026-12-09: the Text Editor opens it too): the widget keeps
// only its path. A new one goes to the folder “Notes”; notes of the first form (their text in the widget's file)
// move into such a file once.

const folder = () => `/${m.note.folder}`;

async function namesIn(path: string): Promise<string[]> {
	try {
		return (await list(path)).map((e) => e.name);
	} catch (e) {
		if (e instanceof FilesError && e.code === 'notFound') return [];
		throw e;
	}
}

/** A new, empty note file under a free name; returns its path */
export async function newNoteFile(): Promise<string> {
	const name = uniqueName(`${m.note.name}.md`, await namesIn(folder()));
	const path = `${folder()}/${name}`;
	await write(path, '');
	return path;
}

/** Notes open as Markdown when their name says so */
export const isMarkdown = (path: string) => /\.(md|markdown)$/i.test(path);

/**
 * The file a note of the first form moves to: named after its title (or “Note”); one of that name with other text
 * gets the widget's id added – the same on every device, so two devices moving it at once write one file. The text
 * is written only where no file is, and the widget's text stays until the file holds it.
 */
export async function moveNoteText(id: string, title: string, text: string): Promise<string> {
	const base = safeName(title, m.note.name);
	for (const name of [`${base}.md`, `${base} (${id.slice(0, 6)}).md`]) {
		const path = `${folder()}/${name}`;
		if (!(await exists(path))) {
			await write(path, text);
			return path;
		}
		if ((await readText(path)) === text) return path;
	}
	// Both taken by other texts: a free name (no longer the same on every device, but nothing is lost)
	const path = `${folder()}/${uniqueName(`${base}.md`, await namesIn(folder()))}`;
	await write(path, text);
	return path;
}

/** Another file for a note (Markdown or plain text), starting where its file lies */
export function chooseNoteFile(current: string | null): Promise<string | null> {
	return chooseFile({ mode: 'open', folder: current ? parent(current) : folder(), accept: ['.md', '.markdown', '.txt'], title: m.note.choose });
}

/** The lock the Text Editor holds while it shows the file: a note holds it while its field is open, so the two never
 *  write over each other */
export const noteLock = (path: string) => `text-editor:file:${path}`;
