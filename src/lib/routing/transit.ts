import type { LatLng, TransitJourney } from '../types';

const DEFAULT_TIMEOUT_MS = 10000;

export function istClock(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
}

interface PlanOption {
  label?: string;
  total_min?: number;
  legs?: { bus?: string; role?: string }[];
}

interface PlanPayload {
  options?: PlanOption[];
}

export function parseBusPlan(payload: unknown, distanceKm: number): TransitJourney | null {
  const options = (payload as PlanPayload)?.options;
  if (!Array.isArray(options) || options.length === 0) return null;
  const option = options.find((item) => item.label === 'Best') ?? options[0];
  if (!option || typeof option.total_min !== 'number' || !Number.isFinite(option.total_min)) {
    return null;
  }
  const busNumbers = (option.legs ?? [])
    .map((leg) => leg.bus)
    .filter((bus): bus is string => typeof bus === 'string' && bus.length > 0);
  return {
    mode: 'bus',
    durationMin: option.total_min,
    distanceKm,
    summary: busNumbers.length > 0 ? `Bus ${busNumbers.join(' → ')}` : 'Bus',
    fareQuote: null,
  };
}

export async function fetchBusJourney(
  system: 'delhi' | 'mumbai',
  origin: LatLng,
  destination: LatLng,
  now: Date,
  distanceKm: number,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<TransitJourney | null> {
  try {
    const url = new URL('https://api.reclaim.city/transit/v1/plan');
    url.searchParams.set('system', system);
    url.searchParams.set('from', `${origin.latitude},${origin.longitude}`);
    url.searchParams.set('to', `${destination.latitude},${destination.longitude}`);
    url.searchParams.set('time', istClock(now));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url.toString(), { signal: controller.signal });
      if (!res.ok) return null;
      const payload = await res.json();
      return parseBusPlan(payload, distanceKm);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}
