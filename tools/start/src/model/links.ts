import { iconSvg, type IconData } from '@in-browser/graphics/icons/types.js';

// Links of a links widget: only http(s), a symbol from the icon sets and a color (pictures from other sites are kept
// out by the site's policy, so no site icons). The symbol is drawn as a picture, never as markup on the page.

export interface Link {
	id: string;
	title: string;
	url: string;
	color: string;
	icon: IconData | null;
}

export const LINK_COLORS = ['#2563eb', '#0d9488', '#16a34a', '#d97706', '#dc2626', '#db2777', '#7c3aed', '#475569'] as const;

export const isIcon = (v: unknown): v is IconData => {
	const i = v as IconData;
	return !!i && typeof i.name === 'string' && typeof i.body === 'string' && typeof i.width === 'number' && typeof i.height === 'number' && i.body.length < 20_000;
};

export function webUrl(value: string): string | null {
	try {
		const url = new URL(value.trim());
		return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
	} catch {
		return null;
	}
}

export function linksOf(config: Record<string, unknown>): Link[] {
	if (!Array.isArray(config.links)) return [];
	return config.links.flatMap((raw): Link[] => {
		const l = raw as Partial<Link>;
		const url = typeof l?.url === 'string' ? webUrl(l.url) : null;
		if (!url) return [];
		return [
			{
				id: typeof l.id === 'string' ? l.id : crypto.randomUUID().slice(0, 8),
				title: typeof l.title === 'string' ? l.title : '',
				url,
				color: typeof l.color === 'string' && /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : LINK_COLORS[0],
				icon: isIcon(l.icon) ? l.icon : null
			}
		];
	});
}

/** The symbol as a picture in the link's color (scripts in an SVG picture never run) */
export const iconUrl = (icon: IconData, color: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg(icon, color))}`;

/** What a link without a name shows: its host */
export function linkLabel(link: Link): string {
	if (link.title.trim()) return link.title.trim();
	try {
		return new URL(link.url).host;
	} catch {
		return link.url;
	}
}
