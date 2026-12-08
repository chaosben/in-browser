import { defineConfig, devices } from '@playwright/test';

// End-to-end tests against the built site, served by Wrangler with the real asset handling and header rules
// (`static/_headers`, so the CSP applies). `npm run test:e2e` builds first.
const PORT = 8788;

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	fullyParallel: true,
	// A laptop runs out of breath with one browser per core (WebRTC tests start several): failures from overload
	// cost more time than the parallelism saves. One retry marks a slip as “flaky” instead of failing the run.
	workers: process.env.CI ? undefined : 3,
	retries: 1,
	reporter: [['list'], ['html', { open: 'never' }]],
	use: {
		baseURL: `http://localhost:${PORT}`,
		locale: 'en-US',
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure'
	},
	projects: [
		{ name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: '**/mobile.e2e.ts' },
		// Phone: small screen, touch as the only pointer (Files and Text Editor are meant to work there)
		{ name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: '**/mobile.e2e.ts' }
	],
	webServer: {
		command: `npx wrangler dev --port ${PORT} --ip 127.0.0.1`,
		url: `http://localhost:${PORT}/`,
		reuseExistingServer: true,
		timeout: 60_000
	}
});
