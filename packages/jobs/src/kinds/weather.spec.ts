import { describe, expect, it } from 'vitest';
import { readForecast, weatherKind } from './weather.js';

describe('weather', () => {
	it('asks for a place rounded to about 1 km, and nothing that isn’t one', () => {
		expect(weatherKind.normalize({ lat: 52.520008, lon: 13.404954, extra: 1 })).toEqual({ lat: 52.52, lon: 13.4 });
		expect([{ lat: 91, lon: 0 }, { lat: '52', lon: 13 }, null].map((r) => weatherKind.normalize(r))).toEqual([null, null, null]);
	});

	it('keeps a forecast in its small form and refuses a broken one', () => {
		const answer = {
			utc_offset_seconds: 3600,
			current: { time: 1000, temperature_2m: 4.2, weather_code: 3, wind_speed_10m: 12, wind_direction_10m: 225, is_day: 0 },
			hourly: { time: [1000, 4600, 8200], temperature_2m: [4.2, 'x', 5], weather_code: [3, 61, 3], precipitation_probability: [10, 80, null], is_day: [0, 1, 1], wind_speed_10m: [20, 30], wind_direction_10m: [180, 190] },
			daily: { time: [0], temperature_2m_max: [6], temperature_2m_min: [1], weather_code: [61], precipitation_probability_max: [90] }
		};
		expect(readForecast(answer)).toEqual({
			offset: 3600,
			now: { time: 1000, temp: 4.2, code: 3, wind: 12, from: 225, day: false },
			// The chance of rain in an hour is given at its end
			hours: [
				{ time: 1000, temp: 4.2, code: 3, rain: 80, day: false, wind: 20, from: 180 },
				{ time: 8200, temp: 5, code: 3, rain: 0, day: true }
			],
			days: [{ time: 0, max: 6, min: 1, code: 61, rain: 90 }]
		});
		expect(() => readForecast({ current: { time: 1 } })).toThrow('no current weather');
	});
});
