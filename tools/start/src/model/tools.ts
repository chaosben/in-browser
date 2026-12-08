import type { ToolSlug } from '@in-browser/brand/i18n/index.svelte.js';
import { recentTools } from '@in-browser/brand/recent-tools.js';
import { TOOL_ICONS } from '@in-browser/brand/tool-icons.js';
import type { Widget } from './types.js';

// A tools widget: the user's favourite tools of the suite, in their order. Tools this version doesn't know are left
// out when shown and kept when stored.

export const ALL_TOOLS = Object.keys(TOOL_ICONS) as ToolSlug[];

const isTool = (v: unknown): v is ToolSlug => typeof v === 'string' && (ALL_TOOLS as string[]).includes(v);

/** The tools a widget shows, in its order */
export const toolsOf = (widget: Widget | null): ToolSlug[] => (Array.isArray(widget?.config.tools) ? [...new Set(widget.config.tools.filter(isTool))] : []);

/** What a new widget starts with: the tools used last on this device, else three to begin with */
export function firstTools(): ToolSlug[] {
	const used = recentTools()
		.map((url) => url.replace(/^\//, ''))
		.filter((slug): slug is ToolSlug => isTool(slug) && slug !== 'start');
	return used.length ? used : ['files', 'text-editor', 'pdf-editor'];
}
