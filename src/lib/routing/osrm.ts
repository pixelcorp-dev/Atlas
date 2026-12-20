import { round1, round2 } from '../format';
import type { LatLng, RouteResult, RouteStep } from '../types';

export type TravelProfile = 'car' | 'bike' | 'foot';

const HOSTS: Record<TravelProfile, string> = {
  car: 'routed-car',
  bike: 'routed-bike',
  foot: 'routed-foot',
};

const DEFAULT_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; routes: RouteResult[] }>();

export function clearOsrmCache(): void {
  cache.clear();
}

interface OsrmStep {
  distance?: number;
  duration?: number;
  name?: string;
  geometry?: { coordinates?: [number, number][] };
}

interface OsrmRoute {
  distance?: number;
  duration?: number;
  geometry?: { type?: string; coordinates?: [number, number][] };
  legs?: { steps?: OsrmStep[] }[];
}

interface OsrmPayload {
  code?: string;
  routes?: OsrmRoute[];
}

function midpointOf(coordinates: [number, number][] | undefined): LatLng | null {
  if (!coordinates || coordinates.length === 0) return null;
  const coord = coordinates[Math.floor(coordinates.length / 2)];
  return { latitude: coord[1], longitude: coord[0] };
}

export function parseOsrmRoutes(payload: unknown): RouteResult[] {
  const data = payload as OsrmPayload;
  if (data?.code !== 'Ok' || !Array.isArray(data.routes) || data.routes.length === 0) {
    throw new Error('No route found');
  }

  return data.routes.map((route) => {
    const coords = route.geometry?.coordinates ?? [];
    const geometry = {
      type: 'LineString' as const,
      coordinates: coords,
    };
    const routeMidpoint = midpointOf(coords) ?? { latitude: 0, longitude: 0 };
    const steps: RouteStep[] = [];
    for (const leg of route.legs ?? []) {
      for (const step of leg.steps ?? []) {
        steps.push({
          distanceKm: round2((step.distance ?? 0) / 1000),
          durationMin: round1((step.duration ?? 0) / 60),
          midpoint: midpointOf(step.geometry?.coordinates) ?? routeMidpoint,
          name: step.name ?? '',
        });
      }
    }
    return {
      distanceKm: round2((route.distance ?? 0) / 1000),
      durationMin: round1((route.duration ?? 0) / 60),
      geometry,
      steps,
    };
  });
}

export async function fetchOsrmRoutes(
  profile: TravelProfile,
  origin: LatLng,
  destination: LatLng,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<RouteResult[]> {
  const key = `${profile}:${origin.latitude.toFixed(5)},${origin.longitude.toFixed(5)};${destination.latitude.toFixed(5)},${destination.longitude.toFixed(5)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.routes;

  const url = new URL(
    `https://routing.openstreetmap.de/${HOSTS[profile]}/route/v1/driving/${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`,
  );
  url.searchParams.set('alternatives', profile === 'car' ? '0' : '2');
  url.searchParams.set('steps', 'true');
  url.searchParams.set('overview', 'full');
  url.searchParams.set('geometries', 'geojson');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url.toString(), { signal: controller.signal });
    if (!res.ok) throw new Error('OSRM request failed');
    const payload = await res.json();
    const routes = parseOsrmRoutes(payload);
    cache.set(key, { at: Date.now(), routes });
    return routes;
  } finally {
    clearTimeout(timer);
  }
}
