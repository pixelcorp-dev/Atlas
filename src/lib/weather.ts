import type { DayWeather, GeoPlace } from './types';

export const WEEKDAY_LABELS: readonly string[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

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
  // Advance to the next Monday (or today if already Monday).
  while (cursor.getDay() !== 1) {
    cursor.setDate(cursor.getDate() + 1);
  }
  for (let i = 0; i < 7; i++) {
    out.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

export function sampleWeek(today: Date = new Date()): DayWeather[] {
  const dates = pickNextWeekdays(today);
  const rain = [10, 35, 75, 15, 20, 40, 30];
  const aqi = [92, 118, 64, 88, 168, 110, 95];
  const tempMax = [30, 31, 27, 32, 33, 29, 28];
  const tempMin = [21, 22, 20, 23, 24, 19, 18];
  const weatherCode = [1, 51, 63, 2, 1, 3, 0];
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

export function aqiBand(aqi: number | null): { label: string; tone: AqiTone } {
  if (aqi == null) return { label: 'Unavailable', tone: 'moderate' };
  if (aqi <= 50) return { label: 'Good', tone: 'good' };
  if (aqi <= 100) return { label: 'Satisfactory', tone: 'moderate' };
  if (aqi <= 200) return { label: 'Moderate', tone: 'sensitive' };
  if (aqi <= 300) return { label: 'Poor', tone: 'unhealthy' };
  if (aqi <= 400) return { label: 'Very poor', tone: 'very-unhealthy' };
  return { label: 'Severe', tone: 'very-unhealthy' };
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
    pm2_5?: (number | null)[];
    pm10?: (number | null)[];
    nitrogen_dioxide?: (number | null)[];
    sulphur_dioxide?: (number | null)[];
    carbon_monoxide?: (number | null)[];
    ozone?: (number | null)[];
  };
}

// CPCB (Indian) AQI breakpoints: [conc_lo, conc_hi, aqi_lo, aqi_hi].
const CPCB_BREAKPOINTS: Record<string, [number, number, number, number][]> = {
  pm2_5: [
    [0, 30, 0, 50], [31, 60, 51, 100], [61, 90, 101, 200], [91, 120, 201, 300],
    [121, 250, 301, 400], [251, 500, 401, 500],
  ],
  pm10: [
    [0, 50, 0, 50], [51, 100, 51, 100], [101, 250, 101, 200], [251, 350, 201, 300],
    [351, 430, 301, 400], [431, 600, 401, 500],
  ],
  no2: [
    [0, 40, 0, 50], [41, 80, 51, 100], [81, 180, 101, 200], [181, 280, 201, 300],
    [281, 400, 301, 400], [401, 600, 401, 500],
  ],
  so2: [
    [0, 40, 0, 50], [41, 80, 51, 100], [81, 380, 101, 200], [381, 800, 201, 300],
    [801, 1600, 301, 400], [1601, 2000, 401, 500],
  ],
  co: [
    [0, 1.0, 0, 50], [1.1, 2.0, 51, 100], [2.1, 10, 101, 200], [10.1, 17, 201, 300],
    [17.1, 34, 301, 400], [34.1, 50, 401, 500],
  ],
  o3: [
    [0, 50, 0, 50], [51, 100, 51, 100], [101, 168, 101, 200], [169, 208, 201, 300],
    [209, 748, 301, 400], [749, 1000, 401, 500],
  ],
};

function cpcbSubIndex(pollutant: string, conc: number): number | null {
  const bps = CPCB_BREAKPOINTS[pollutant];
  if (!bps) return null;
  for (const [clo, chi, alo, ahi] of bps) {
    if (conc >= clo && conc <= chi) {
      return Math.round(((ahi - alo) / (chi - clo)) * (conc - clo) + alo);
    }
  }
  const last = bps[bps.length - 1];
  if (conc > last[1]) return 500;
  return null;
}

export function cpcbAqiFromPollutants(p: {
  pm2_5?: number | null;
  pm10?: number | null;
  no2?: number | null;
  so2?: number | null;
  co?: number | null; // in mg/m3
  o3?: number | null;
}): number | null {
  const subs: number[] = [];
  if (p.pm2_5 != null) { const s = cpcbSubIndex('pm2_5', p.pm2_5); if (s != null) subs.push(s); }
  if (p.pm10 != null) { const s = cpcbSubIndex('pm10', p.pm10); if (s != null) subs.push(s); }
  if (p.no2 != null) { const s = cpcbSubIndex('no2', p.no2); if (s != null) subs.push(s); }
  if (p.so2 != null) { const s = cpcbSubIndex('so2', p.so2); if (s != null) subs.push(s); }
  if (p.co != null) { const s = cpcbSubIndex('co', p.co); if (s != null) subs.push(s); }
  if (p.o3 != null) { const s = cpcbSubIndex('o3', p.o3); if (s != null) subs.push(s); }
  if (subs.length === 0) return null;
  return Math.max(...subs);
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
  const hourlyPm25 = air.hourly?.pm2_5 ?? [];
  const hourlyPm10 = air.hourly?.pm10 ?? [];
  const hourlyNo2 = air.hourly?.nitrogen_dioxide ?? [];
  const hourlySo2 = air.hourly?.sulphur_dioxide ?? [];
  const hourlyCo = air.hourly?.carbon_monoxide ?? [];
  const hourlyO3 = air.hourly?.ozone ?? [];

  const cpcbForIndex = (i: number): number | null => {
    return cpcbAqiFromPollutants({
      pm2_5: hourlyPm25[i],
      pm10: hourlyPm10[i],
      no2: hourlyNo2[i],
      so2: hourlySo2[i],
      co: hourlyCo[i] != null ? hourlyCo[i]! / 1000 : null,
      o3: hourlyO3[i],
    });
  };

  const aqiForDate = (date: string): number | null => {
    // Prefer CPCB (Indian) AQI computed from pollutant concentrations.
    for (const suffix of ['T09:00', 'T12:00', 'T15:00']) {
      const idx = hourlyTimes.findIndex((t) => t.startsWith(date) && t.endsWith(suffix));
      if (idx >= 0) {
        const cpcb = cpcbForIndex(idx);
        if (cpcb != null) return cpcb;
        if (hourlyAqi[idx] != null) return Math.round(hourlyAqi[idx] as number);
      }
    }
    for (let i = 0; i < hourlyTimes.length; i++) {
      if (hourlyTimes[i].startsWith(date)) {
        const cpcb = cpcbForIndex(i);
        if (cpcb != null) return cpcb;
        if (hourlyAqi[i] != null) return Math.round(hourlyAqi[i] as number);
      }
    }
    // Carry forward the most recent available AQI value instead of fabricating.
    let dateIdx = hourlyTimes.findIndex((t) => t.startsWith(date));
    if (dateIdx < 0) dateIdx = hourlyTimes.length;
    for (let i = dateIdx - 1; i >= 0; i--) {
      const cpcb = cpcbForIndex(i);
      if (cpcb != null) return cpcb;
      if (hourlyAqi[i] != null) return Math.round(hourlyAqi[i] as number);
    }
    return null;
  };

  return pickNextWeekdays(today).map((weekdayDate, i) => {
    const iso = toIsoDate(weekdayDate);
    let idx = daily.time!.indexOf(iso);
    if (idx < 0) idx = Math.min(i, daily.time!.length - 1);
    const rainRaw = daily.precipitation_probability_max?.[idx] ?? 20;
    const rainProb = Math.min(100, Math.max(0, Math.round(rainRaw)));
    const tMaxRaw = daily.temperature_2m_max?.[idx];
    const tMinRaw = daily.temperature_2m_min?.[idx];
    const tempMax = tMaxRaw != null ? Math.round(tMaxRaw) : null;
    const tempMin = tMinRaw != null ? Math.round(tMinRaw) : null;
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
  airUrl.searchParams.set('hourly', 'us_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone');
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
): Promise<{ days: DayWeather[]; status: 'live' | 'error' }> {
  try {
    const days = await fetchLiveWeek(latitude, longitude, fetchImpl, timeoutMs);
    return { days, status: 'live' };
  } catch {
    return { days: [], status: 'error' };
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
