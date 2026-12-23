import { JobFailure, type Kind } from './kind.js';

// The weather of a place from Open-Meteo (decided by the user, 2026-12-08): now, the next 24 hours, today and 7 days.
// The place is rounded to two decimals (about 1 km), so widgets near each other share a job and no exact position
// leaves the device. Open-Meteo lets web pages read it, so the browser does it where no hub does.

export interface WeatherRequest {
	lat: number;
	lon: number;
}

export interface Weather {
	/** Seconds the place's clock is ahead of UTC (to show its hours) */
	offset: number;
	/** `wind` in km/h (a day's: its highest), `from`: where it comes from, in degrees (a day's: mostly). `from` and the
	 *  wind of hours and days are missing in results of an older hub or page */
	now: { time: number; temp: number; code: number; wind: number; from?: number; day: boolean };
	hours: { time: number; temp: number; code: number; rain: number; day: boolean; wind?: number; from?: number }[];
	days: { time: number; max: number; min: number; code: number; rain: number; wind?: number; from?: number }[];
}

const MINUTE = 60_000;
export const WEATHER_HOST = 'https://api.open-meteo.com';

const round2 = (n: number) => Math.round(n * 100) / 100;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** A missing value (`null` in a forecast) counts as 0 – only for rain chances */
const orZero = (v: unknown) => (isNum(v) ? v : 0);

export function forecastUrl({ lat, lon }: WeatherRequest): string {
	const query = new URLSearchParams({
		latitude: String(lat),
		longitude: String(lon),
		current: 'temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day',
		hourly: 'temperature_2m,weather_code,precipitation_probability,wind_speed_10m,wind_direction_10m,is_day',
		daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant',
		timezone: 'auto',
		timeformat: 'unixtime',
		forecast_days: '8',
		forecast_hours: '25'
	});
	return `${WEATHER_HOST}/v1/forecast?${query}`;
}

/** Wind as far as it is given */
const windOf = (wind: unknown, from: unknown) => ({ ...(isNum(wind) ? { wind } : {}), ...(isNum(from) ? { from } : {}) });

/** Open-Meteo's answer in our small form; anything broken is refused */
export function readForecast(raw: unknown): Weather {
	const r = raw as {
		utc_offset_seconds?: unknown;
		current?: Record<string, unknown>;
		hourly?: Record<string, unknown[]>;
		daily?: Record<string, unknown[]>;
	};
	const c = r?.current;
	if (!c || !isNum(c.time) || !isNum(c.temperature_2m) || !isNum(c.weather_code)) throw new JobFailure('invalid', 'no current weather');
	const column = (table: Record<string, unknown[]> | undefined, name: string) => (Array.isArray(table?.[name]) ? table[name] : []);
	const hourTimes = column(r.hourly, 'time');
	const dayTimes = column(r.daily, 'time');
	// A chance of rain is given for the hour before its time: that of 13–14 h stands at 14 h (so one hour more is asked)
	const hours = hourTimes.slice(0, 24).flatMap((time, i) => {
		const temp = column(r.hourly, 'temperature_2m')[i];
		const code = column(r.hourly, 'weather_code')[i];
		return isNum(time) && isNum(temp) && isNum(code) ? [{ time, temp, code, rain: orZero(column(r.hourly, 'precipitation_probability')[i + 1]), day: column(r.hourly, 'is_day')[i] !== 0, ...windOf(column(r.hourly, 'wind_speed_10m')[i], column(r.hourly, 'wind_direction_10m')[i]) }] : [];
	});
	const days = dayTimes.slice(0, 8).flatMap((time, i) => {
		const max = column(r.daily, 'temperature_2m_max')[i];
		const min = column(r.daily, 'temperature_2m_min')[i];
		const code = column(r.daily, 'weather_code')[i];
		return isNum(time) && isNum(max) && isNum(min) && isNum(code) ? [{ time, max, min, code, rain: orZero(column(r.daily, 'precipitation_probability_max')[i]), ...windOf(column(r.daily, 'wind_speed_10m_max')[i], column(r.daily, 'wind_direction_10m_dominant')[i]) }] : [];
	});
	return {
		offset: isNum(r.utc_offset_seconds) ? r.utc_offset_seconds : 0,
		now: { time: c.time, temp: c.temperature_2m, code: c.weather_code, wind: orZero(c.wind_speed_10m), ...windOf(undefined, c.wind_direction_10m), day: c.is_day !== 0 },
		hours,
		days
	};
}

export const weatherKind: Kind<WeatherRequest, Weather> = {
	kind: 'weather',
	normalize(request) {
		const r = request as Partial<WeatherRequest> | null;
		if (!isNum(r?.lat) || !isNum(r?.lon) || Math.abs(r.lat) > 90 || Math.abs(r.lon) > 180) return null;
		return { lat: round2(r.lat), lon: round2(r.lon) };
	},
	every: { default: 60 * MINUTE, min: 30 * MINUTE, max: 6 * 60 * MINUTE },
	keep: 30 * 24 * 60 * MINUTE,
	browser: true,
	maxJobs: 20,
	maxResult: 16 * 1024,
	async run(request, net) {
		const answer = await net.get(forecastUrl(request), { maxBytes: 256 * 1024, timeout: 20_000, accept: 'application/json' });
		let raw: unknown;
		try {
			raw = JSON.parse(new TextDecoder().decode(answer.bytes));
		} catch {
			throw new JobFailure('invalid', 'not JSON');
		}
		return readForecast(raw);
	}
};
