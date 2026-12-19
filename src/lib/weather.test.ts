import { describe, expect, it } from 'vitest';
import {
  aqiBand,
  geocodeCity,
  loadWeek,
  parseOpenMeteo,
  pickNextWeekdays,
  sampleWeek,
  toIsoDate,
  weatherInfo,
} from './weather';

const today = new Date(2026, 11, 19); // Saturday

const forecast = {
  daily: {
    time: ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'],
    temperature_2m_max: [30, 31, null, 33, 34],
    temperature_2m_min: [20, 21, 22, 23, 24],
    precipitation_probability_max: [10, null, 70, 20, 30],
    weather_code: [1, 2, 3, 61, 0],
  },
};
const air = {
  hourly: {
    time: [
      '2026-12-21T09:00',
      '2026-12-22T09:00',
      '2026-12-22T12:00',
      '2026-12-23T00:00',
      '2026-12-23T03:00',
    ],
    us_aqi: [90, null, 110, null, 60],
  },
};

describe('weather helpers', () => {
  it('picks the next seven days', () => {
    expect(pickNextWeekdays(today).map(toIsoDate)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(pickNextWeekdays(new Date(2026, 11, 21)).map(toIsoDate)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
  });

  it('builds the fixed sample week', () => {
    const week = sampleWeek(today);
    expect(week.map((d) => d.date)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(week.map((d) => d.rainProb)).toEqual([10, 35, 75, 15, 20, 40, 30]);
    expect(week.map((d) => d.aqi)).toEqual([92, 118, 64, 88, 168, 110, 95]);
    expect(week.map((d) => d.tempMax)).toEqual([30, 31, 27, 32, 33, 29, 28]);
    expect(week.map((d) => d.tempMin)).toEqual([21, 22, 20, 23, 24, 19, 18]);
    expect(week.map((d) => d.weatherCode)).toEqual([1, 51, 63, 2, 1, 3, 0]);
    expect(week.every((d) => d.source === 'sample' && d.weekday === week.indexOf(d))).toBe(true);
  });

  it('labels weather codes and AQI bands', () => {
    expect(weatherInfo(0, 10)).toEqual({ icon: '☀️', label: 'Clear' });
    expect(weatherInfo(0, 50)).toEqual({ icon: '⛅', label: 'Bright spells' });
    expect(weatherInfo(63, 80)).toEqual({ icon: '🌧️', label: 'Rain' });
    expect(weatherInfo(95, 90)).toEqual({ icon: '⛈️', label: 'Thunderstorm' });
    expect(weatherInfo(45, 20)).toEqual({ icon: '🌫️', label: 'Fog' });
    expect(aqiBand(50)).toEqual({ label: 'Good', tone: 'good' });
    expect(aqiBand(100)).toEqual({ label: 'Satisfactory', tone: 'moderate' });
    expect(aqiBand(150)).toEqual({ label: 'Moderate', tone: 'sensitive' });
    expect(aqiBand(200)).toEqual({ label: 'Moderate', tone: 'sensitive' });
    expect(aqiBand(300)).toEqual({ label: 'Poor', tone: 'unhealthy' });
    expect(aqiBand(301)).toEqual({ label: 'Very poor', tone: 'very-unhealthy' });
    expect(aqiBand(401)).toEqual({ label: 'Severe', tone: 'very-unhealthy' });
  });

  it('parses Open-Meteo payloads with fallbacks', () => {
    const week = parseOpenMeteo(forecast, air, today);
    expect(week.map((d) => d.date)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(week.map((d) => d.aqi)).toEqual([90, 110, 60, 60, 60, 60, 60]);
    expect(week.map((d) => d.rainProb)).toEqual([10, 20, 70, 20, 30, 30, 30]);
    expect(week.map((d) => d.tempMax)).toEqual([30, 31, null, 33, 34, 34, 34]);
    expect(week.every((d) => d.source === 'live')).toBe(true);
    expect(() => parseOpenMeteo({}, {}, today)).toThrow('Forecast data missing');
  });

  it('loads live data or reports an error when unavailable', async () => {
    const fakeFetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      return { ok: true, json: async () => (url.includes('air-quality-api') ? air : forecast) } as Response;
    }) as unknown as typeof fetch;
    const live = await loadWeek(28.6, 77.2, fakeFetch);
    expect(live.status).toBe('live');
    expect(live.days[0].source).toBe('live');
    expect(live.days[0].aqi).toBe(90);

    const failing = (async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch;
    const offline = await loadWeek(28.6, 77.2, failing);
    expect(offline.status).toBe('error');
    expect(offline.days).toHaveLength(0);
  });

  it('geocodes a city and handles missing or failed results', async () => {
    const geoFetch = (payload: unknown) =>
      (async () => ({ ok: true, json: async () => payload })) as unknown as typeof fetch;
    const place = await geocodeCity(
      'Pune',
      geoFetch({
        results: [{ name: 'Pune', latitude: 18.52, longitude: 73.85, admin1: 'Maharashtra' }],
      }),
    );
    expect(place).toEqual({
      name: 'Pune',
      latitude: 18.52,
      longitude: 73.85,
      admin1: 'Maharashtra',
    });
    expect(await geocodeCity('Nowhere', geoFetch({ results: [] }))).toBeNull();
    const failing = (async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch;
    await expect(geocodeCity('Pune', failing)).rejects.toThrow('network down');
  });
});
