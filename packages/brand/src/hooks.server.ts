import type { Handle } from '@sveltejs/kit/hooks';
import { THEME_KEY } from './theme.svelte.js';
import { iconDir, iconLinks, STATIC_ICON_ATTRIBUTE } from './tool-icons.js';

// Applies the stored theme choice before the first paint (prevents a flash of the wrong theme) and writes the
// page's icon links into the HTML (tools render in the browser only; a phone may read the icon before any script
// runs). Apps include it via `export { handle } from '@in-browser/brand/hooks.server.js'`; app.html contains the
// placeholders `%in-browser.theme%` and `%in-browser.icons%` for it.
const THEME_SCRIPT = `<script>
			try {
				const theme = localStorage.getItem('${THEME_KEY}');
				if (theme === 'light' || theme === 'dark') {
					document.documentElement.setAttribute('data-theme', theme);
					document.documentElement.style.colorScheme = theme;
				}
			} catch {}
		</script>`;

const icons = (pathname: string) =>
	iconLinks(iconDir(pathname))
		.map(({ rel, href, type, sizes }) =>
			[`<link ${STATIC_ICON_ATTRIBUTE} rel="${rel}" href="${href}"`, type && ` type="${type}"`, sizes && ` sizes="${sizes}"`, ' />']
				.filter(Boolean)
				.join('')
		)
		.join('\n\t\t');

export const handle: Handle = ({ event, resolve }) =>
	resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replace('%in-browser.theme%', THEME_SCRIPT).replace('%in-browser.icons%', icons(event.url.pathname))
	});
