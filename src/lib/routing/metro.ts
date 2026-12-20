import stationsData from '../../data/dmrc-stations.json';
import { round1, round2 } from '../format';
import type { LatLng, TransitJourney } from '../types';

export interface DmrcStation {
  code: string;
  name: string;
  latitude: number;
  longitude: number;
}

export const METRO_MAX_ACCESS_KM = 3;
const DEFAULT_TIMEOUT_MS = 10000;
const STATIONS = stationsData as DmrcStation[];

function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export function nearestStation(
  stations: DmrcStation[],
  point: LatLng,
): { station: DmrcStation; distanceKm: number } {
  let best = stations[0];
  let bestDistance = haversineKm(point, best);
  for (const station of stations.slice(1)) {
    const distance = haversineKm(point, station);
    if (distance < bestDistance) {
      best = station;
      bestDistance = distance;
    }
  }
  return { station: best, distanceKm: bestDistance };
}

interface MetroPayload {
  service_available?: boolean;
  total_time?: string | number;
  total_distance_km?: number;
  fare?: { applicable?: number };
  legs?: { line_name?: string }[];
}

export function parseMetroJourney(payload: unknown): TransitJourney | null {
  const data = payload as MetroPayload;
  if (!data || data.service_available !== true) return null;
  const match = String(data.total_time ?? '').match(/\d+(\.\d+)?/);
  const minutes = match ? Number(match[0]) : NaN;
  if (!Number.isFinite(minutes)) return null;
  const distanceKm = round2(Number(data.total_distance_km));
  if (!Number.isFinite(distanceKm)) return null;
  const fareAmount = data.fare?.applicable;
  const fareQuote =
    fareAmount != null && Number.isFinite(Number(fareAmount))
      ? {
          amount: Math.round(Number(fareAmount)),
          operator: 'Delhi Metro (DMRC)',
          sourceUrl: 'https://dmrc-rest-api.vercel.app/',
          verifiedOn: '2026-12-20',
        }
      : null;
  const summary = (data.legs ?? [])
    .map((leg) => leg.line_name)
    .filter((name): name is string => typeof name === 'string' && name.length > 0)
    .join(' → ');

  return {
    mode: 'metro',
    durationMin: round1(minutes),
    distanceKm,
    summary,
    fareQuote,
  };
}

export async function fetchMetroJourney(
  origin: LatLng,
  destination: LatLng,
  now: Date,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<TransitJourney | null> {
  try {
    const from = nearestStation(STATIONS, origin);
    const to = nearestStation(STATIONS, destination);
    if (from.distanceKm > METRO_MAX_ACCESS_KM || to.distanceKm > METRO_MAX_ACCESS_KM) return null;
    if (from.station.code === to.station.code) return null;

    const url = new URL('https://dmrc-rest-api.vercel.app/api/v2/journeys/plan');
    url.searchParams.set('from_station_code', from.station.code);
    url.searchParams.set('to_station_code', to.station.code);
    url.searchParams.set('journey_time', now.toISOString());

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url.toString(), { signal: controller.signal });
      if (!res.ok) return null;
      const payload = await res.json();
      return parseMetroJourney(payload);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}
