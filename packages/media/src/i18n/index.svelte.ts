import { lang, type Locale } from '@in-browser/brand/i18n/index.svelte.js';
import de from './de.js';
import en from './en.js';

// Texts of the media components in the language the app/tool reports via `setLocale()`.

export type MediaMessages = typeof en;

const MESSAGES: Record<Locale, MediaMessages> = { de, en };

/** Texts in the active language (reactive via `lang.current`) */
export function mediaMessages(): MediaMessages {
	return MESSAGES[lang.current];
}

/** `m:ss` (or `h:mm:ss`) of seconds */
export function clock(seconds: number): string {
	const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
	const h = Math.floor(s / 3600);
	const mm = Math.floor((s % 3600) / 60);
	const ss = String(s % 60).padStart(2, '0');
	return h ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}
