import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { browserLog } from './vite-browser-log.ts';
import { nodeMeetingPoint } from './packages/meet/src/node.ts';

/** Commit being built (`abc1234`, `-dirty` with uncommitted changes), `dev` without git – shown in the footer */
function commit() {
	try {
		const sha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
		const dirty = execSync('git status --porcelain', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
		return dirty ? `${sha}-dirty` : sha;
	} catch {
		return 'dev';
	}
}

// One static app for the whole suite: the overview and every tool (under /<tool>) are prerendered;
// unknown paths get the shell 404.html (see wrangler.jsonc).
export default defineConfig(({ command }) => ({
	define: { __COMMIT__: JSON.stringify(command === 'build' ? commit() : 'dev') },
	// Workers of tools and packages (`new URL(…, import.meta.url)`) are requested as files via /@fs/
	server: {
		fs: { allow: ['tools', 'packages'] },
		// Browser console and uncaught errors in the terminal of the dev server
		forwardConsole: { unhandledErrors: true, logLevels: ['error', 'warn', 'info', 'log', 'debug'] }
	},
	// Libraries only loaded on demand (dynamic import): pre-bundled at server start, otherwise found only on first use,
	// which makes the dev server re-bundle and fail that import (504 "Outdated Optimize Dep")
	optimizeDeps: { include: ['pdfjs-dist', 'pdfjs-dist/build/pdf.sandbox.min.mjs', 'pdf-lib', '@pdf-lib/fontkit', 'sql.js', 'fflate', '@noble/hashes/scrypt.js'] },
	// Supported browsers: latest two versions, Safari latest two majors (see .claude/rules/browser-support.md)
	build: { target: ['chrome156', 'edge156', 'firefox159', 'safari26'] },
	plugins: [
		// Dev only: browser errors and `debug()` messages in `.debug/browser.log`, labeled per browser
		browserLog(),
		// Dev only: the meeting point of the device sync, which the site's Worker is otherwise (`src/worker/`)
		{
			name: 'in-browser-meet',
			apply: 'serve',
			configureServer(server) {
				const point = nodeMeetingPoint();
				server.httpServer?.on('upgrade', (request, socket, head) => void point.upgrade(request, socket, head));
				server.httpServer?.on('close', () => point.close());
			}
		},
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				// Packages and tools are linked via workspaces outside node_modules and therefore run with runes.
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			adapter: adapter({ fallback: '404.html' }),
			// Registration is handled by pwa.svelte.ts from @in-browser/brand (with update notice)
			serviceWorker: { register: false }
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: true,
				test: {
					name: 'unit',
					// Let Vite handle `icons.json?url` imports of the tools (Node would load the JSON itself)
					server: { deps: { inline: [/@iconify-json/] } },
					environment: 'node',
					include: ['{src,packages/*/src,tools/*/src}/**/*.{test,spec}.{js,ts}'],
					exclude: ['**/*.svelte.{test,spec}.{js,ts}', '**/*.browser.{test,spec}.{js,ts}']
				}
			},
			{
				extends: true,
				test: {
					// Logic that needs real browser APIs (OPFS, Web Locks, WebCrypto, WebRTC) in headless Chromium
					name: 'browser',
					include: ['{src,packages/*/src,tools/*/src}/**/*.browser.{test,spec}.{js,ts}'],
					browser: { enabled: true, provider: playwright(), headless: true, instances: [{ browser: 'chromium' }] }
				}
			}
		]
	}
}));
