import { readdir, rm } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';

// `remove` deletes the data folder, but a synced folder the user keeps may lie inside it (the default place of an
// instance's files). Node builtins only: the starter uses it.

/** Deletes `dir` but for the folders in `keep` (absolute) and the folders leading to them */
export async function removeExcept(dir: string, keep: string[]): Promise<void> {
	dir = resolve(dir);
	const kept = keep.map((k) => resolve(k));
	if (kept.includes(dir)) return;
	if (!kept.some((k) => k.startsWith(dir + sep))) return rm(dir, { recursive: true, force: true });
	for (const entry of await readdir(dir)) await removeExcept(join(dir, entry), kept);
}
