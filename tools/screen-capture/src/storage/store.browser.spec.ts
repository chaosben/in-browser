import { describe, expect, it } from 'vitest';
import { mkdir, move } from '@in-browser/files/fs.js';
import { createProject } from '#lib/project/project.js';
import { loadProject, PROJECT_EXT } from './store.js';

describe('loadProject', () => {
	it('names a project after its package, also after it was renamed in Files', async () => {
		const folder = `/test-${crypto.randomUUID()}`;
		const before = `${folder}/Before${PROJECT_EXT}`;
		const after = `${folder}/After${PROJECT_EXT}`;
		await mkdir(`${before}/media`);
		await createProject(before, 'Before', []);
		await move(before, after);
		expect((await loadProject(after)).name).toBe('After');
	});
});
