import type { IconData } from '@in-browser/graphics/icons/types.js';
import { isIcon, LINK_COLORS } from './links.js';

// The searches of a search widget: ready ones (a name the search needs, a symbol of our own – no site logos) and the
// user's own, an http(s) address with `%s` where the term goes. The term is put in encoded and opens in a new tab;
// nothing leaves the browser before that (no suggestions while typing).

export const PLACEHOLDER = '%s';

export interface Search {
	id: string;
	/** A ready search: its key in `PRESETS` */
	preset?: string;
	name: string;
	url: string;
	color: string;
	/** A ready search's symbol (a class, written out in full) */
	glyph?: string;
	/** An own search's symbol from the icon sets */
	icon: IconData | null;
}

interface Preset {
	name: string;
	/** `{lang}`: the browser's language */
	url: string;
	color: string;
	glyph: string;
}

export const PRESETS: Record<string, Preset> = {
	google: { name: 'Google', url: 'https://www.google.com/search?q=%s', color: '#4285f4', glyph: 'icon-[material-symbols-light--search]' },
	duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s', color: '#de5833', glyph: 'icon-[material-symbols-light--search]' },
	bing: { name: 'Bing', url: 'https://www.bing.com/search?q=%s', color: '#0f766e', glyph: 'icon-[material-symbols-light--search]' },
	ecosia: { name: 'Ecosia', url: 'https://www.ecosia.org/search?q=%s', color: '#16a34a', glyph: 'icon-[material-symbols-light--forest-outline]' },
	wikipedia: { name: 'Wikipedia', url: 'https://{lang}.wikipedia.org/w/index.php?search=%s', color: '#475569', glyph: 'icon-[material-symbols-light--menu-book-outline]' },
	youtube: { name: 'YouTube', url: 'https://www.youtube.com/results?search_query=%s', color: '#dc2626', glyph: 'icon-[material-symbols-light--play-circle-outline]' },
	openstreetmap: { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/search?query=%s', color: '#65a30d', glyph: 'icon-[material-symbols-light--map-outline]' },
	github: { name: 'GitHub', url: 'https://github.com/search?q=%s', color: '#1f2937', glyph: 'icon-[material-symbols-light--code]' }
};

/** What is wrong with an own search's address: not http(s), or no place for the term */
export function templateProblem(template: string): 'address' | 'placeholder' | null {
	const value = template.trim();
	if (!value.includes(PLACEHOLDER)) return 'placeholder';
	try {
		const url = new URL(value.replaceAll(PLACEHOLDER, 'x'));
		return url.protocol === 'https:' || url.protocol === 'http:' ? null : 'address';
	} catch {
		return 'address';
	}
}

/** The address of a search for `term`, `null` without a term or with a broken address */
export function searchUrl(template: string, term: string): string | null {
	const text = term.trim();
	if (!text || templateProblem(template)) return null;
	return template.trim().replaceAll(PLACEHOLDER, encodeURIComponent(text));
}

/** The searches of a widget, ready ones filled in for `lang`; unknown ready ones and broken own ones are left out */
export function searchesOf(config: Record<string, unknown>, lang: string): Search[] {
	if (!Array.isArray(config.searches)) return [];
	return config.searches.flatMap((raw, n): Search[] => {
		const s = raw as Partial<Search>;
		const id = typeof s?.id === 'string' ? s.id : `s${n}`;
		if (typeof s?.preset === 'string') {
			const preset = PRESETS[s.preset];
			return preset ? [{ id, preset: s.preset, name: preset.name, url: preset.url.replace('{lang}', lang), color: preset.color, glyph: preset.glyph, icon: null }] : [];
		}
		if (typeof s?.url !== 'string' || templateProblem(s.url)) return [];
		return [
			{
				id,
				name: typeof s.name === 'string' && s.name.trim() ? s.name.trim() : hostOf(s.url),
				url: s.url.trim(),
				color: typeof s.color === 'string' && /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : LINK_COLORS[0],
				icon: isIcon(s.icon) ? s.icon : null
			}
		];
	});
}

function hostOf(template: string): string {
	try {
		return new URL(template.trim().replaceAll(PLACEHOLDER, 'x')).host;
	} catch {
		return template;
	}
}

/** What is stored of a search (ready ones by their key only, so a corrected address reaches them) */
export const storedSearch = (s: Search) => (s.preset ? { id: s.id, preset: s.preset } : { id: s.id, name: s.name, url: s.url.trim(), color: s.color, icon: s.icon });
