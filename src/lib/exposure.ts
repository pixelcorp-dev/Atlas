import { pm25At, type AqiCell } from './aqiGrid';
import { round1 } from './format';
import { fetchRoadMultipliers } from './routing/overpass';
import type { ExposureResult, LatLng, RouteResult } from './types';

export const VENTILATION_M3_PER_MIN = { walk: 0.015, cycle: 0.035 } as const;

export interface CleanRouteInput {
  pm25: number | null;
  aqiGrid: AqiCell[] | null;
}

export function exposureBadgeText(
  exposure: Pick<ExposureResult, 'confidence' | 'reductionPct' | 'extraMin'>,
): string {
  if (exposure.confidence === 'fastest-only') {
    return 'Fastest active route · area AQI comparison unavailable';
  }
  if (exposure.reductionPct > 0) {
    return `${exposure.extraMin >= 0 ? '+' : '−'}${Math.abs(exposure.extraMin)} min · −${exposure.reductionPct}% inhaled PM2.5`;
  }
  return exposure.confidence === 'area-aqi-model'
    ? 'Fastest low-AQI route · no cleaner alternative'
    : 'Fastest route · no cleaner alternative';
}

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

function routeExposureIndex(
  route: RouteResult,
  pm25Points: number[],
  multipliers: number[],
): number {
  const n = Math.min(pm25Points.length, multipliers.length);
  if (n === 0) return 0;
  let weighted = 0;
  for (let i = 0; i < n; i++) {
    weighted += pm25Points[i] * multipliers[i];
  }
  return route.durationMin * (weighted / n);
}

export function routeDoseUg(
  route: RouteResult,
  pm25Points: number[],
  mode: 'walk' | 'cycle',
  multipliers: number[],
): number {
  return routeExposureIndex(route, pm25Points, multipliers) * VENTILATION_M3_PER_MIN[mode];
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
  pm25ByRoute: number[][],
  multipliersByRoute: number[][],
  confidence: 'area-aqi-model' | 'road-type-model',
): ExposureResult {
  if (routes.length === 0) throw new Error('No active route');
  const fastest = routes[0];
  const fastestPm = pm25ByRoute[0];
  const fastestMultipliers = multipliersByRoute[0];
  if (
    routes.length <= 1 ||
    !fastestPm ||
    fastestPm.length === 0 ||
    !fastestMultipliers ||
    fastestMultipliers.length === 0
  ) {
    return fastestOnly(routes);
  }

  const fastestDose = routeDoseUg(fastest, fastestPm, mode, fastestMultipliers);
  const candidates = routes
    .map((route, index) => ({
      route,
      dose: routeDoseUg(
        route,
        pm25ByRoute[index] ?? fastestPm,
        mode,
        multipliersByRoute[index] ?? fastestMultipliers,
      ),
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
      confidence,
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
      confidence,
    };
  }

  return {
    route: best.route,
    doseUg: round1(best.dose),
    fastestDoseUg: round1(fastestDose),
    reductionPct,
    extraMin: round1(best.route.durationMin - fastest.durationMin),
    confidence,
  };
}

export function selectCleanCabRoute(
  routes: RouteResult[],
  aqiGrid: AqiCell[] | null,
): { route: RouteResult; aqiRoute: boolean } {
  if (routes.length === 0) throw new Error('No route');
  const fastest = routes[0];
  const unchanged = { route: fastest, aqiRoute: false };
  if (routes.length <= 1 || aqiGrid == null || aqiGrid.length === 0) return unchanged;

  const sampled = routes.map((route) => sampleRoutePoints(route.geometry));
  const pm25ByRoute = sampled.map((points) =>
    points.map((point) => pm25At(aqiGrid, point)),
  );
  if (
    pm25ByRoute.some(
      (values) => values.length === 0 || values.some((value) => value == null),
    )
  ) {
    return unchanged;
  }
  const values = pm25ByRoute as number[][];
  const indexFor = (route: RouteResult, routePm25: number[]) => {
    const mean = routePm25.reduce((sum, value) => sum + value, 0) / routePm25.length;
    return route.durationMin * mean;
  };

  const fastestIndex = indexFor(fastest, values[0]);
  const candidates = routes
    .map((route, index) => ({ route, index, indexValue: indexFor(route, values[index]) }))
    .filter(({ route, index }) => {
      if (index === 0) return true;
      return route.durationMin <= fastest.durationMin * 1.25 + 1e-9;
    });

  let best = candidates[0];
  for (const candidate of candidates.slice(1)) {
    if (
      candidate.indexValue < best.indexValue - 1e-9 ||
      (Math.abs(candidate.indexValue - best.indexValue) <= 1e-9 &&
        candidate.route.durationMin < best.route.durationMin)
    ) {
      best = candidate;
    }
  }

  if (best.index === 0 || fastestIndex <= 0) return unchanged;
  const cutPct = (1 - best.indexValue / fastestIndex) * 100;
  if (cutPct < 10) return unchanged;
  return { route: best.route, aqiRoute: true };
}

export async function computeCleanRoute(
  mode: 'walk' | 'cycle',
  routes: RouteResult[],
  input: CleanRouteInput,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 9000,
): Promise<ExposureResult> {
  if (routes.length === 0) throw new Error('No active route');
  if (routes.length <= 1) return fastestOnly(routes);

  const sampled = routes.map((route) => sampleRoutePoints(route.geometry));
  const grid = input.aqiGrid ?? [];
  const gridValues = sampled.map((points) => points.map((point) => pm25At(grid, point)));
  const hasFullGrid =
    grid.length > 0 &&
    gridValues.every(
      (values) => values.length > 0 && values.every((value) => value != null),
    );

  let pm25ByRoute: number[][];
  let confidence: 'area-aqi-model' | 'road-type-model';
  if (hasFullGrid) {
    pm25ByRoute = gridValues as number[][];
    confidence = 'area-aqi-model';
  } else if (input.pm25 != null) {
    pm25ByRoute = sampled.map((points) => points.map(() => input.pm25 as number));
    confidence = 'road-type-model';
  } else {
    return fastestOnly(routes);
  }

  const allPoints = sampled.flat();
  const { multipliers, available } = await fetchRoadMultipliers(allPoints, fetchImpl, timeoutMs);
  if (!available) return fastestOnly(routes);

  let offset = 0;
  const byRoute = sampled.map((points) => {
    const slice = multipliers.slice(offset, offset + points.length);
    offset += points.length;
    return slice.length > 0 ? slice : [1];
  });
  return selectCleanRoute(mode, routes, pm25ByRoute, byRoute, confidence);
}
