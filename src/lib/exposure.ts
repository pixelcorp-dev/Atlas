import { round1 } from './format';
import { fetchRoadMultipliers } from './routing/overpass';
import type { ExposureResult, LatLng, RouteResult } from './types';

export const VENTILATION_M3_PER_MIN = { walk: 0.015, cycle: 0.035 } as const;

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

export function sampleRoutePoints(
  geometry: RouteResult['geometry'],
  maxPoints = 20,
): LatLng[] {
  const coords = geometry.coordinates;
  if (coords.length === 0) return [];
  const points: LatLng[] = coords.map(([lon, lat]) => ({ latitude: lat, longitude: lon }));
  if (points.length <= 2 || maxPoints <= 2) {
    return points.length <= 1 || maxPoints <= 1
      ? [points[0]]
      : [points[0], points[points.length - 1]];
  }

  const cumulative = [0];
  for (let i = 1; i < points.length; i++) {
    cumulative.push(cumulative[i - 1] + haversineKm(points[i - 1], points[i]));
  }
  const total = cumulative[cumulative.length - 1];
  if (total === 0) return [points[0]];

  const count = Math.min(maxPoints, points.length);
  const out: LatLng[] = [];
  for (let k = 0; k < count; k++) {
    const target = (total * k) / (count - 1);
    let seg = 1;
    while (seg < cumulative.length - 1 && cumulative[seg] < target) seg++;
    const before = cumulative[seg - 1];
    const span = cumulative[seg] - before;
    const t = span > 0 ? (target - before) / span : 0;
    const a = points[seg - 1];
    const b = points[seg];
    out.push({
      latitude: a.latitude + (b.latitude - a.latitude) * t,
      longitude: a.longitude + (b.longitude - a.longitude) * t,
    });
  }
  return out;
}

export function routeDoseUg(
  route: RouteResult,
  pm25: number,
  mode: 'walk' | 'cycle',
  multipliers: number[],
): number {
  if (multipliers.length === 0) return 0;
  const mean = multipliers.reduce((sum, value) => sum + value, 0) / multipliers.length;
  return pm25 * mean * VENTILATION_M3_PER_MIN[mode] * route.durationMin;
}

function fastestOnly(routes: RouteResult[]): ExposureResult {
  return {
    route: routes[0],
    doseUg: null,
    fastestDoseUg: null,
    reductionPct: 0,
    extraMin: 0,
    confidence: 'fastest-only',
  };
}

export function selectCleanRoute(
  mode: 'walk' | 'cycle',
  routes: RouteResult[],
  pm25: number | null,
  multipliersByRoute: number[][],
): ExposureResult {
  if (routes.length === 0) throw new Error('No active route');
  const fastest = routes[0];
  if (pm25 == null || !multipliersByRoute[0] || multipliersByRoute[0].length === 0) {
    return fastestOnly(routes);
  }

  const fastestDose = routeDoseUg(fastest, pm25, mode, multipliersByRoute[0]);
  const candidates = routes
    .map((route, index) => ({
      route,
      dose: routeDoseUg(route, pm25, mode, multipliersByRoute[index] ?? [1]),
      index,
    }))
    .filter(({ route, index }) => {
      if (index === 0) return true;
      return route.durationMin <= fastest.durationMin * 1.25 + 1e-9;
    });

  let best = candidates[0];
  for (const candidate of candidates.slice(1)) {
    if (
      candidate.dose < best.dose - 1e-9 ||
      (Math.abs(candidate.dose - best.dose) <= 1e-9 &&
        candidate.route.durationMin < best.route.durationMin)
    ) {
      best = candidate;
    }
  }

  if (best.index === 0 || fastestDose <= 0) {
    return {
      route: fastest,
      doseUg: round1(fastestDose),
      fastestDoseUg: round1(fastestDose),
      reductionPct: 0,
      extraMin: 0,
      confidence: 'road-type-model',
    };
  }

  const reductionPct = round1((1 - best.dose / fastestDose) * 100);
  if (reductionPct < 10) {
    return {
      route: fastest,
      doseUg: round1(fastestDose),
      fastestDoseUg: round1(fastestDose),
      reductionPct: 0,
      extraMin: 0,
      confidence: 'road-type-model',
    };
  }

  return {
    route: best.route,
    doseUg: round1(best.dose),
    fastestDoseUg: round1(fastestDose),
    reductionPct,
    extraMin: round1(best.route.durationMin - fastest.durationMin),
    confidence: 'road-type-model',
  };
}

export async function computeCleanRoute(
  mode: 'walk' | 'cycle',
  routes: RouteResult[],
  pm25: number | null,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 9000,
): Promise<ExposureResult> {
  if (routes.length === 0) throw new Error('No active route');
  if (pm25 == null || routes.length <= 1) return fastestOnly(routes);

  const sampled = routes.map((route) => sampleRoutePoints(route.geometry));
  const allPoints = sampled.flat();
  const { multipliers, available } = await fetchRoadMultipliers(allPoints, fetchImpl, timeoutMs);
  if (!available) return fastestOnly(routes);

  let offset = 0;
  const byRoute = sampled.map((points) => {
    const slice = multipliers.slice(offset, offset + points.length);
    offset += points.length;
    return slice.length > 0 ? slice : [1];
  });
  return selectCleanRoute(mode, routes, pm25, byRoute);
}
