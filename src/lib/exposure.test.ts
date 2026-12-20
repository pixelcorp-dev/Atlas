import { describe, expect, it } from 'vitest';
import type { AqiCell } from './aqiGrid';
import {
  VENTILATION_M3_PER_MIN,
  computeCleanRoute,
  exposureBadgeText,
  routeDoseUg,
  selectCleanCabRoute,
  selectCleanRoute,
} from './exposure';
import { ROAD_MULTIPLIERS, roadMultiplier } from './routing/overpass';
import type { RouteResult } from './types';

const route = (durationMin: number): RouteResult => ({
  distanceKm: 2,
  durationMin,
  geometry: {
    type: 'LineString',
    coordinates: [
      [77.21, 28.63],
      [77.22, 28.63],
    ],
  },
  steps: [],
});

const routeWithGeometry = (
  durationMin: number,
  coordinates: [number, number][],
): RouteResult => ({
  distanceKm: 2,
  durationMin,
  geometry: { type: 'LineString', coordinates },
  steps: [],
});

const aqiCell = (latitude: number, longitude: number, pm25: number): AqiCell => ({
  latitude,
  longitude,
  south: latitude - 0.01,
  west: longitude - 0.01,
  north: latitude + 0.01,
  east: longitude + 0.01,
  aqi: 100,
  pm25,
});

describe('exposure math', () => {
  it('uses the concept road multipliers', () => {
    expect(ROAD_MULTIPLIERS.primary).toBe(1.45);
    expect(ROAD_MULTIPLIERS.trunk).toBe(1.45);
    expect(roadMultiplier('secondary')).toBe(1.2);
    expect(roadMultiplier('residential')).toBe(0.8);
    expect(roadMultiplier('cycleway')).toBe(0.65);
    expect(roadMultiplier('footway')).toBe(0.65);
    expect(roadMultiplier('service')).toBe(1);
    expect(roadMultiplier(null)).toBe(1);
  });

  it('computes inhaled dose with ventilation and duration', () => {
    expect(VENTILATION_M3_PER_MIN).toEqual({ walk: 0.015, cycle: 0.035 });
    expect(routeDoseUg(route(20), [100, 100], 'walk', [1.45, 1.45])).toBeCloseTo(43.5, 5);
    expect(routeDoseUg(route(20), [100, 100], 'cycle', [1.45, 1.45])).toBeCloseTo(101.5, 5);
    expect(routeDoseUg(route(20), [50, 150], 'walk', [1, 1])).toBeCloseTo(30, 5);
  });

  it('picks a cleaner alternative within 25 percent extra time and 10 percent dose cut', () => {
    const fastest = route(20);
    const alt = route(23);
    const clean = selectCleanRoute(
      'cycle',
      [fastest, alt],
      [[100, 100], [100, 100]],
      [[1.45, 1.45], [0.8, 0.8]],
      'road-type-model',
    );
    expect(clean.route).toEqual(alt);
    expect(clean.extraMin).toBe(3);
    expect(clean.reductionPct).toBe(36.6);
    expect(clean.confidence).toBe('road-type-model');
  });

  it('picks a low-AQI alternative and marks area-aqi-model', () => {
    const clean = selectCleanRoute(
      'walk',
      [route(20), route(22)],
      [[140, 150], [40, 40]],
      [[1, 1], [1, 1]],
      'area-aqi-model',
    );
    expect(clean.route.durationMin).toBe(22);
    expect(clean.reductionPct).toBe(69.7);
    expect(clean.confidence).toBe('area-aqi-model');
  });

  it('rejects detours over 1.25 times fastest time', () => {
    const out = selectCleanRoute(
      'cycle',
      [route(20), route(27)],
      [[100, 100], [100, 100]],
      [[1.45, 1.45], [0.65, 0.65]],
      'road-type-model',
    );
    expect(out.route.durationMin).toBe(20);
  });

  it('keeps the fastest route when dose savings are under 10 percent', () => {
    const out = selectCleanRoute(
      'cycle',
      [route(20), route(21)],
      [[100, 100], [100, 100]],
      [[1.0, 1.0], [0.9, 0.9]],
      'road-type-model',
    );
    expect(out.route.durationMin).toBe(20);
    expect(out.reductionPct).toBe(0);
  });

  it('falls back to fastest-only without PM2.5', () => {
    const out = selectCleanRoute('walk', [route(20)], [], [], 'area-aqi-model');
    expect(out).toMatchObject({ route: route(20), doseUg: null, confidence: 'fastest-only' });
  });

  it('picks a cleaner cab alternative within the detour cap', () => {
    const fast = routeWithGeometry(20, [
      [77.21, 28.63],
      [77.2101, 28.63],
    ]);
    const alt = routeWithGeometry(23, [
      [77.21, 28.63],
      [77.22, 28.63],
    ]);
    const grid = [aqiCell(28.63, 77.21, 150), aqiCell(28.63, 77.22, 50)];
    expect(selectCleanCabRoute([fast, alt], grid)).toMatchObject({
      route: alt,
      aqiRoute: true,
    });
    const tooSlow = routeWithGeometry(27, [
      [77.21, 28.63],
      [77.22, 28.63],
    ]);
    expect(selectCleanCabRoute([fast, tooSlow], grid).route).toBe(fast);
    expect(selectCleanCabRoute([fast, alt], null).route).toBe(fast);
  });

  it('uses grid PM2.5 when complete and falls back honestly', async () => {
    const overpass = (async () => ({
      ok: true,
      json: async () => ({
        elements: [
          {
            tags: { highway: 'primary' },
            geometry: [
              { lat: 28.63, lon: 77.21 },
              { lat: 28.63, lon: 77.22 },
            ],
          },
        ],
      }),
    })) as unknown as typeof fetch;
    const fast = routeWithGeometry(20, [
      [77.21, 28.63],
      [77.2101, 28.63],
    ]);
    const alt = routeWithGeometry(23, [
      [77.21, 28.63],
      [77.22, 28.63],
    ]);
    const grid = [aqiCell(28.63, 77.21, 150), aqiCell(28.63, 77.22, 50)];
    const withGrid = await computeCleanRoute(
      'walk',
      [fast, alt],
      { pm25: 40, aqiGrid: grid },
      overpass,
    );
    expect(withGrid.confidence).toBe('area-aqi-model');
    expect(withGrid.route).toBe(alt);
    const regional = await computeCleanRoute(
      'walk',
      [fast, alt],
      { pm25: 40, aqiGrid: null },
      overpass,
    );
    expect(regional.confidence).toBe('road-type-model');
    const noNetwork = (async () => {
      throw new Error('should not fetch');
    }) as unknown as typeof fetch;
    const none = await computeCleanRoute(
      'walk',
      [fast, alt],
      { pm25: null, aqiGrid: null },
      noNetwork,
    );
    expect(none.confidence).toBe('fastest-only');
  });

  it('describes the exposure confidence honestly', () => {
    expect(
      exposureBadgeText({ confidence: 'fastest-only', reductionPct: 0, extraMin: 0 }),
    ).toBe('Fastest active route · area AQI comparison unavailable');
    expect(
      exposureBadgeText({ confidence: 'area-aqi-model', reductionPct: 0, extraMin: 0 }),
    ).toBe('Fastest low-AQI route · no cleaner alternative');
    expect(
      exposureBadgeText({ confidence: 'road-type-model', reductionPct: 0, extraMin: 0 }),
    ).toBe('Fastest route · no cleaner alternative');
    expect(
      exposureBadgeText({ confidence: 'area-aqi-model', reductionPct: 36.6, extraMin: 3 }),
    ).toBe('+3 min · −36.6% inhaled PM2.5');
  });
});
