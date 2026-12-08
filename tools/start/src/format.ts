import { intlLocale } from '#lib/i18n/index.js';

const dateTime = new Intl.DateTimeFormat(intlLocale, { dateStyle: 'medium', timeStyle: 'short' });
const short = new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const formatDateTime = (ms: number) => dateTime.format(ms);
/** Short, for lists */
export const formatShort = (ms: number) => short.format(ms);

const time = new Intl.DateTimeFormat(intlLocale, { hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'short' });
const dayOfYear = new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'short', year: 'numeric' });

/** The time for today, else the day (with its year when it isn't this year) */
export function formatWhen(ms: number, now = new Date()): string {
	const at = new Date(ms);
	if (at.toDateString() === now.toDateString()) return time.format(at);
	return at.getFullYear() === now.getFullYear() ? day.format(at) : dayOfYear.format(at);
}

export function formatBytes(bytes: number): string {
	const units = ['B', 'KB', 'MB', 'GB', 'TB'];
	let value = bytes;
	let unit = 0;
	while (value >= 1000 && unit < units.length - 1) {
		value /= 1000;
		unit++;
	}
	return `${new Intl.NumberFormat(intlLocale, { maximumFractionDigits: value < 10 && unit ? 1 : 0 }).format(value)} ${units[unit]}`;
}
