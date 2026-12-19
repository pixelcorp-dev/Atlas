import type { DayWeather, GeoPlace } from './types';

export const WEEKDAY_LABELS: readonly string[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

const DEFAULT_TIMEOUT_MS = 7000;

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function pickNextWeekdays(today: Date): Date[] {
  const out: Date[] = [];
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  for (let i = 0; i < 7 && out.length < 5; i++) {
    const dow = cursor.getDay();
    if (dow >= 1 && dow <= 5) out.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

export function sampleWeek(today: Date = new Date()): DayWeather[] {
  const dates = pickNextWeekdays(today);
  const rain = [10, 35, 75, 15, 20];
  const aqi = [92, 118, 64, 88, 168];
  const tempMax = [30, 31, 27, 32, 33];
  const tempMin = [21, 22, 20, 23, 24];
  const weatherCode = [1, 51, 63, 2, 1];
  return dates.map((date, i) => ({
    weekday: i,
    date: toIsoDate(date),
    rainProb: rain[i],
    tempMax: tempMax[i],
    tempMin: tempMin[i],
    aqi: aqi[i],
    weatherCode: weatherCode[i],
    source: 'sample',
  }));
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

export function aqiBand(aqi: number): { label: string; tone: AqiTone } {
  if (aqi <= 50) return { label: 'Good', tone: 'good' };
  if (aqi <= 100) return { label: 'Moderate', tone: 'moderate' };
  if (aqi <= 150) return { label: 'Unhealthy for sensitive groups', tone: 'sensitive' };
  if (aqi <= 200) return { label: 'Unhealthy', tone: 'unhealthy' };
  if (aqi <= 300) return { label: 'Very unhealthy', tone: 'very-unhealthy' };
  return { label: 'Hazardous', tone: 'very-unhealthy' };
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
  hourly?: {
    time?: string[];
    us_aqi?: (number | null)[];
  };
}

export function parseOpenMeteo(
  forecast: ForecastPayload,
  air: AirPayload,
  today: Date,
): DayWeather[] {
  const daily = forecast.daily;
  if (!daily?.time || daily.time.length === 0) {
    throw new Error('Forecast data missing');
  }

  const hourlyTimes = air.hourly?.time ?? [];
  const hourlyAqi = air.hourly?.us_aqi ?? [];

  const aqiForDate = (date: string): number => {
    for (const suffix of ['T09:00', 'T12:00', 'T15:00']) {
      const idx = hourlyTimes.findIndex((t) => t.startsWith(date) && t.endsWith(suffix));
      if (idx >= 0 && hourlyAqi[idx] != null) return Math.round(hourlyAqi[idx] as number);
    }
    for (let i = 0; i < hourlyTimes.length; i++) {
      if (hourlyTimes[i].startsWith(date) && hourlyAqi[i] != null) {
        return Math.round(hourlyAqi[i] as number);
      }
    }
    return 60;
  };

  return pickNextWeekdays(today).map((weekdayDate, i) => {
    const iso = toIsoDate(weekdayDate);
    let idx = daily.time!.indexOf(iso);
    if (idx < 0) idx = Math.min(i, daily.time!.length - 1);
    const rainRaw = daily.precipitation_probability_max?.[idx] ?? 20;
    const rainProb = Math.min(100, Math.max(0, Math.round(rainRaw)));
    const tempMax = Math.round(daily.temperature_2m_max?.[idx] ?? 28);
    const tempMin = Math.round(daily.temperature_2m_min?.[idx] ?? 20);
    const weatherCode = daily.weather_code?.[idx] ?? 0;
    return {
      weekday: i,
      date: iso,
      rainProb,
      tempMax,
      tempMin,
      aqi: aqiForDate(iso),
      weatherCode,
      source: 'live' as const,
    };
  });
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

export async function fetchLiveWeek(
  latitude: number,
  longitude: number,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<DayWeather[]> {
  const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast');
  forecastUrl.searchParams.set('latitude', String(latitude));
  forecastUrl.searchParams.set('longitude', String(longitude));
  forecastUrl.searchParams.set(
    'daily',
    'temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code',
  );
  forecastUrl.searchParams.set('forecast_days', '7');
  forecastUrl.searchParams.set('timezone', 'auto');

  const airUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  airUrl.searchParams.set('latitude', String(latitude));
  airUrl.searchParams.set('longitude', String(longitude));
  airUrl.searchParams.set('hourly', 'us_aqi');
  airUrl.searchParams.set('forecast_days', '7');
  airUrl.searchParams.set('timezone', 'auto');

  const [forecast, air] = await Promise.all([
    fetchJson<ForecastPayload>(forecastUrl, fetchImpl, timeoutMs),
    fetchJson<AirPayload>(airUrl, fetchImpl, timeoutMs),
  ]);

  const firstDate = forecast.daily?.time?.[0];
  const today = firstDate ? new Date(firstDate + 'T00:00:00') : new Date();
  return parseOpenMeteo(forecast, air, today);
}

export async function loadWeek(
  latitude: number,
  longitude: number,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<{ days: DayWeather[]; status: 'live' | 'sample' }> {
  try {
    const days = await fetchLiveWeek(latitude, longitude, fetchImpl, timeoutMs);
    return { days, status: 'live' };
  } catch {
    return { days: sampleWeek(), status: 'sample' };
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
