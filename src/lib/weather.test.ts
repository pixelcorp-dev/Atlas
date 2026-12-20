import { describe, expect, it } from 'vitest';
import {
  aqiBand,
  cpcbAqiFromPollutants,
  geocodeCity,
  loadToday,
  parseTodayWeather,
  weatherInfo,
} from './weather';

const forecast = {
  daily: {
    time: ['2026-12-20'],
    temperature_2m_max: [29],
    temperature_2m_min: [17],
    precipitation_probability_max: [15],
    weather_code: [1],
  },
};

const air = {
  current: {
    time: '2026-12-20T09:00',
    us_aqi: 88,
    pm2_5: 32,
    pm10: 60,
    nitrogen_dioxide: 20,
    sulphur_dioxide: 5,
    carbon_monoxide: 500,
    ozone: 40,
  },
  hourly: { time: [], us_aqi: [], pm2_5: [] },
};

describe('today weather', () => {
  it('parses only today with live values', () => {
    const day = parseTodayWeather(forecast, air, '2026-12-20');
    expect(day.date).toBe('2026-12-20');
    expect(day.tempMax).toBe(29);
    expect(day.tempMin).toBe(17);
    expect(day.rainProb).toBe(15);
    expect(day.pm25).toBe(32);
    expect(day.aqi).toBe(60);
    expect(day.weatherCode).toBe(1);
    expect(day.source).toBe('live');
  });

  it('uses hourly data for the same date when current data is missing', () => {
    const day = parseTodayWeather(
      forecast,
      {
        hourly: {
          time: ['2026-12-20T09:00'],
          pm2_5: [40],
          pm10: [55],
          nitrogen_dioxide: [10],
          sulphur_dioxide: [2],
          carbon_monoxide: [300],
          ozone: [20],
        },
      },
      '2026-12-20',
    );
    expect(day.pm25).toBe(40);
    expect(day.aqi).toBe(66);
  });

  it('keeps missing fields null and never invents defaults', () => {
    const day = parseTodayWeather(
      {
        daily: {
          time: ['2026-12-20'],
          temperature_2m_max: [null],
          temperature_2m_min: [null],
          precipitation_probability_max: [null],
          weather_code: [null],
        },
      },
      { current: { time: '2026-12-20T09:00' } },
      '2026-12-20',
    );
    expect(day.tempMax).toBeNull();
    expect(day.tempMin).toBeNull();
    expect(day.rainProb).toBeNull();
    expect(day.aqi).toBeNull();
    expect(day.pm25).toBeNull();
    expect(day.weatherCode).toBeNull();
  });

  it('throws when today is missing from the forecast', () => {
    expect(() => parseTodayWeather({ daily: { time: ['2026-12-21'] } }, {}, '2026-12-20')).toThrow(
      'Today forecast missing',
    );
  });

  it('returns an error state and no fake day when the network fails', async () => {
    const fail = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await loadToday(28.6, 77.2, fail)).toEqual({ weather: null, status: 'error' });
  });

  it('loads live today data from Open-Meteo', async () => {
    const fakeFetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      return {
        ok: true,
        json: async () => (url.includes('air-quality-api') ? air : forecast),
      } as Response;
    }) as unknown as typeof fetch;
    const result = await loadToday(28.6, 77.2, fakeFetch);
    expect(result.status).toBe('live');
    expect(result.weather?.date).toBe('2026-12-20');
    expect(result.weather?.aqi).toBe(60);
  });
});

describe('weather helpers', () => {
  it('labels weather codes and AQI bands', () => {
    expect(weatherInfo(0, 10)).toEqual({ icon: '☀️', label: 'Clear' });
    expect(weatherInfo(0, 50)).toEqual({ icon: '⛅', label: 'Bright spells' });
    expect(weatherInfo(63, 80)).toEqual({ icon: '🌧️', label: 'Rain' });
    expect(weatherInfo(95, 90)).toEqual({ icon: '⛈️', label: 'Thunderstorm' });
    expect(weatherInfo(45, 20)).toEqual({ icon: '🌫️', label: 'Fog' });
    expect(aqiBand(null)).toEqual({ label: 'Unavailable', tone: 'moderate' });
    expect(aqiBand(50)).toEqual({ label: 'Good', tone: 'good' });
    expect(aqiBand(100)).toEqual({ label: 'Satisfactory', tone: 'moderate' });
    expect(aqiBand(150)).toEqual({ label: 'Moderate', tone: 'sensitive' });
    expect(aqiBand(200)).toEqual({ label: 'Moderate', tone: 'sensitive' });
    expect(aqiBand(300)).toEqual({ label: 'Poor', tone: 'unhealthy' });
    expect(aqiBand(301)).toEqual({ label: 'Very poor', tone: 'very-unhealthy' });
    expect(aqiBand(401)).toEqual({ label: 'Severe', tone: 'very-unhealthy' });
  });

  it('computes CPCB AQI from pollutants', () => {
    expect(cpcbAqiFromPollutants({ pm2_5: 32, pm10: 60 })).toBe(60);
    expect(cpcbAqiFromPollutants({ pm2_5: 80 })).toBe(166);
    expect(cpcbAqiFromPollutants({})).toBeNull();
  });

  it('interpolates decimal CPCB values across band gaps', () => {
    expect(cpcbAqiFromPollutants({ pm2_5: 30.5 })).toBe(51);
    expect(cpcbAqiFromPollutants({ pm2_5: 60.5 })).toBe(101);
    expect(cpcbAqiFromPollutants({ co: 1.05 })).toBe(51);
    expect(cpcbAqiFromPollutants({ pm2_5: -1 })).toBeNull();
  });

  it('does not label US AQI with CPCB bands', () => {
    const day = parseTodayWeather(
      forecast,
      { current: { time: '2026-12-20T09:00', us_aqi: 150 } as never },
      '2026-12-20',
    );
    expect(day.aqi).toBeNull();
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
