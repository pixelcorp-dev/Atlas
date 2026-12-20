import { describe, expect, it } from 'vitest';
import { VENTILATION_M3_PER_MIN, routeDoseUg, selectCleanRoute } from './exposure';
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
    expect(routeDoseUg(route(20), 100, 'walk', [1.45, 1.45])).toBeCloseTo(43.5, 5);
    expect(routeDoseUg(route(20), 100, 'cycle', [1.45, 1.45])).toBeCloseTo(101.5, 5);
  });

  it('picks a cleaner alternative within 25 percent extra time and 10 percent dose cut', () => {
    const fastest = route(20);
    const alt = route(23);
    const clean = selectCleanRoute('cycle', [fastest, alt], 100, [
      [1.45, 1.45],
      [0.8, 0.8],
    ]);
    expect(clean.route).toEqual(alt);
    expect(clean.extraMin).toBe(3);
    expect(clean.reductionPct).toBe(36.6);
    expect(clean.confidence).toBe('road-type-model');
  });

  it('rejects detours over 1.25 times fastest time', () => {
    const out = selectCleanRoute('cycle', [route(20), route(27)], 100, [
      [1.45, 1.45],
      [0.65, 0.65],
    ]);
    expect(out.route.durationMin).toBe(20);
  });

  it('keeps the fastest route when dose savings are under 10 percent', () => {
    const out = selectCleanRoute('cycle', [route(20), route(21)], 100, [
      [1.0, 1.0],
      [0.9, 0.9],
    ]);
    expect(out.route.durationMin).toBe(20);
    expect(out.reductionPct).toBe(0);
  });

  it('falls back to fastest-only without PM2.5', () => {
    const out = selectCleanRoute('walk', [route(20)], null, []);
    expect(out).toMatchObject({ route: route(20), doseUg: null, confidence: 'fastest-only' });
  });
});
