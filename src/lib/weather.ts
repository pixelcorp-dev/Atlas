import type { DayWeather, GeoPlace } from './types';

const DEFAULT_TIMEOUT_MS = 7000;

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function weatherInfo(code: number, rainProb: number): { icon: string; label: string } {
  if (code >= 95) return { icon: '⛈️', label: 'Thunderstorm' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86)
    return { icon: '🌨️', label: 'Snow' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82))
    return { icon: '🌧️', label: 'Rain' };
  if (code >= 51 && code <= 57)
    return rainProb >= 60
      ? { icon: '🌧️', label: 'Rain' }
      : { icon: '🌦️', label: 'Light rain' };
  if (code === 45 || code === 48) return { icon: '🌫️', label: 'Fog' };
  if (code === 0 && rainProb < 40) return { icon: '☀️', label: 'Clear' };
  return { icon: '⛅', label: 'Bright spells' };
}

export type AqiTone = 'good' | 'moderate' | 'sensitive' | 'unhealthy' | 'very-unhealthy';

const AQI_BANDS = [
  { max: 50, label: 'Good', tone: 'good', mapColor: '#bae6fd' },
  { max: 100, label: 'Satisfactory', tone: 'moderate', mapColor: '#7dd3fc' },
  { max: 200, label: 'Moderate', tone: 'sensitive', mapColor: '#fde047' },
  { max: 300, label: 'Poor', tone: 'unhealthy', mapColor: '#ef4444' },
  { max: 400, label: 'Very poor', tone: 'very-unhealthy', mapColor: '#b91c1c' },
  { max: Infinity, label: 'Severe', tone: 'very-unhealthy', mapColor: '#7f1d1d' },
] as const satisfies readonly {
  max: number;
  label: string;
  tone: AqiTone;
  mapColor: string;
}[];

export const AQI_MAP_LEGEND: readonly { max: number; label: string; color: string }[] =
  AQI_BANDS.map(({ max, label, mapColor }) => ({ max, label, color: mapColor }));

export function aqiBand(aqi: number | null): { label: string; tone: AqiTone } {
  if (aqi == null) return { label: 'Unavailable', tone: 'moderate' };
  const band = AQI_BANDS.find((item) => aqi <= item.max) ?? AQI_BANDS[AQI_BANDS.length - 1];
  return { label: band.label, tone: band.tone };
}

export function aqiMapColor(aqi: number | null): string | null {
  if (aqi == null || !Number.isFinite(aqi)) return null;
  const band = AQI_BANDS.find((item) => aqi <= item.max) ?? AQI_BANDS[AQI_BANDS.length - 1];
  return band.mapColor;
}

export interface ForecastPayload {
  daily?: {
    time?: string[];
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
    precipitation_probability_max?: (number | null)[];
    weather_code?: (number | null)[];
  };
}

export interface AirPayload {
  current?: {
    time?: string;
    pm2_5?: number | null;
    pm10?: number | null;
    nitrogen_dioxide?: number | null;
    sulphur_dioxide?: number | null;
    carbon_monoxide?: number | null;
    ozone?: number | null;
  };
  hourly?: {
    time?: string[];
    pm2_5?: (number | null)[];
    pm10?: (number | null)[];
    nitrogen_dioxide?: (number | null)[];
    sulphur_dioxide?: (number | null)[];
    carbon_monoxide?: (number | null)[];
    ozone?: (number | null)[];
  };
}

const CPCB_BREAKPOINTS: Record<string, [number, number, number, number][]> = {
  pm2_5: [
    [0, 30, 0, 50],
    [31, 60, 51, 100],
    [61, 90, 101, 200],
    [91, 120, 201, 300],
    [121, 250, 301, 400],
    [251, 500, 401, 500],
  ],
  pm10: [
    [0, 50, 0, 50],
    [51, 100, 51, 100],
    [101, 250, 101, 200],
    [251, 350, 201, 300],
    [351, 430, 301, 400],
    [431, 600, 401, 500],
  ],
  no2: [
    [0, 40, 0, 50],
    [41, 80, 51, 100],
    [81, 180, 101, 200],
    [181, 280, 201, 300],
    [281, 400, 301, 400],
    [401, 600, 401, 500],
  ],
  so2: [
    [0, 40, 0, 50],
    [41, 80, 51, 100],
    [81, 380, 101, 200],
    [381, 800, 201, 300],
    [801, 1600, 301, 400],
    [1601, 2000, 401, 500],
  ],
  co: [
    [0, 1.0, 0, 50],
    [1.1, 2.0, 51, 100],
    [2.1, 10, 101, 200],
    [10.1, 17, 201, 300],
    [17.1, 34, 301, 400],
    [34.1, 50, 401, 500],
  ],
  o3: [
    [0, 50, 0, 50],
    [51, 100, 51, 100],
    [101, 168, 101, 200],
    [169, 208, 201, 300],
    [209, 748, 301, 400],
    [749, 1000, 401, 500],
  ],
};

function cpcbSubIndex(pollutant: string, conc: number): number | null {
  const bps = CPCB_BREAKPOINTS[pollutant];
  if (!bps) return null;
  if (!Number.isFinite(conc) || conc < 0) return null;
  for (const [clo, chi, alo, ahi] of bps) {
    if (conc <= chi) {
      const value = Math.max(conc, clo);
      return Math.round(((ahi - alo) / (chi - clo)) * (value - clo) + alo);
    }
  }
  return 500;
}

export function cpcbAqiFromPollutants(p: {
  pm2_5?: number | null;
  pm10?: number | null;
  no2?: number | null;
  so2?: number | null;
  co?: number | null;
  o3?: number | null;
}): number | null {
  const subs: number[] = [];
  const push = (key: string, value: number | null | undefined) => {
    if (value == null) return;
    const sub = cpcbSubIndex(key, value);
    if (sub != null) subs.push(sub);
  };
  push('pm2_5', p.pm2_5);
  push('pm10', p.pm10);
  push('no2', p.no2);
  push('so2', p.so2);
  push('co', p.co);
  push('o3', p.o3);
  if (subs.length === 0) return null;
  return Math.max(...subs);
}

export function parseTodayWeather(
  forecast: ForecastPayload,
  air: AirPayload,
  dateIso: string,
): DayWeather {
  const daily = forecast.daily;
  if (!daily?.time || daily.time.length === 0) {
    throw new Error('Forecast data missing');
  }
  const idx = daily.time.indexOf(dateIso);
  if (idx < 0) {
    throw new Error('Today forecast missing');
  }

  const rainRaw = daily.precipitation_probability_max?.[idx];
  const rainProb =
    rainRaw == null ? null : Math.min(100, Math.max(0, Math.round(rainRaw)));
  const tempMaxRaw = daily.temperature_2m_max?.[idx];
  const tempMinRaw = daily.temperature_2m_min?.[idx];
  const tempMax = tempMaxRaw != null ? Math.round(tempMaxRaw) : null;
  const tempMin = tempMinRaw != null ? Math.round(tempMinRaw) : null;
  const weatherCodeRaw = daily.weather_code?.[idx];
  const weatherCode = weatherCodeRaw != null ? weatherCodeRaw : null;

  const current = air.current;
  let pm25 = current?.pm2_5 != null ? current.pm2_5 : null;
  let aqi: number | null = null;

  if (current) {
    aqi = cpcbAqiFromPollutants({
      pm2_5: current.pm2_5,
      pm10: current.pm10,
      no2: current.nitrogen_dioxide,
      so2: current.sulphur_dioxide,
      co: current.carbon_monoxide != null ? current.carbon_monoxide / 1000 : null,
      o3: current.ozone,
    });
  }

  const hourly = air.hourly;
  if (hourly?.time) {
    const dateIndices = hourly.time
      .map((time, i) => ({ time, i }))
      .filter(({ time }) => time.startsWith(dateIso));
    const preferred = ['T09:00', 'T12:00', 'T15:00']
      .map((suffix) => dateIndices.find(({ time }) => time.endsWith(suffix)))
      .filter((hit): hit is { time: string; i: number } => Boolean(hit));
    const candidates = [...preferred, ...dateIndices].filter(
      (hit, i, all) => all.findIndex((other) => other.i === hit.i) === i,
    );

    if (pm25 == null) {
      for (const { i } of candidates) {
        if (hourly.pm2_5?.[i] != null) {
          pm25 = hourly.pm2_5[i];
          break;
        }
      }
    }
    if (aqi == null) {
      for (const { i } of candidates) {
        const cpcb = cpcbAqiFromPollutants({
          pm2_5: hourly.pm2_5?.[i],
          pm10: hourly.pm10?.[i],
          no2: hourly.nitrogen_dioxide?.[i],
          so2: hourly.sulphur_dioxide?.[i],
          co: hourly.carbon_monoxide?.[i] != null ? hourly.carbon_monoxide[i]! / 1000 : null,
          o3: hourly.ozone?.[i],
        });
        if (cpcb != null) {
          aqi = cpcb;
          break;
        }
      }
    }
  }

  return {
    date: dateIso,
    rainProb,
    tempMax,
    tempMin,
    aqi,
    pm25,
    weatherCode,
    source: 'live',
  };
}

async function fetchJson<T>(
  url: URL,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url.toString(), { signal: controller.signal });
    if (!res.ok) throw new Error('Request failed: ' + res.status);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTodayWeather(
  latitude: number,
  longitude: number,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
  now: Date = new Date(),
): Promise<DayWeather> {
  const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast');
  forecastUrl.searchParams.set('latitude', String(latitude));
  forecastUrl.searchParams.set('longitude', String(longitude));
  forecastUrl.searchParams.set(
    'daily',
    'temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code',
  );
  forecastUrl.searchParams.set('forecast_days', '1');
  forecastUrl.searchParams.set('timezone', 'auto');

  const airUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  airUrl.searchParams.set('latitude', String(latitude));
  airUrl.searchParams.set('longitude', String(longitude));
  airUrl.searchParams.set(
    'current',
    'pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone',
  );
  airUrl.searchParams.set(
    'hourly',
    'pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone',
  );
  airUrl.searchParams.set('forecast_days', '1');
  airUrl.searchParams.set('timezone', 'auto');

  const [forecast, air] = await Promise.all([
    fetchJson<ForecastPayload>(forecastUrl, fetchImpl, timeoutMs),
    fetchJson<AirPayload>(airUrl, fetchImpl, timeoutMs),
  ]);

  const dateIso = forecast.daily?.time?.[0] ?? toIsoDate(now);
  return parseTodayWeather(forecast, air, dateIso);
}

export async function loadToday(
  latitude: number,
  longitude: number,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
  now: Date = new Date(),
): Promise<{ weather: DayWeather | null; status: 'live' | 'error' }> {
  try {
    const weather = await fetchTodayWeather(latitude, longitude, fetchImpl, timeoutMs, now);
    return { weather, status: 'live' };
  } catch {
    return { weather: null, status: 'error' };
  }
}

export async function geocodeCity(
  name: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<GeoPlace | null> {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', name);
  url.searchParams.set('count', '1');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const payload = await fetchJson<{
    results?: { name: string; latitude: number; longitude: number; admin1?: string }[];
  }>(url, fetchImpl, timeoutMs);
  const hit = payload.results?.[0];
  if (!hit) return null;
  return hit.admin1
    ? { name: hit.name, latitude: hit.latitude, longitude: hit.longitude, admin1: hit.admin1 }
    : { name: hit.name, latitude: hit.latitude, longitude: hit.longitude };
}
