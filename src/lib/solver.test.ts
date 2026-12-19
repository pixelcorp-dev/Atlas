import { describe, expect, it } from 'vitest';
import { paretoFrontier, solveWeek, type FrontierPoint } from './solver';
import type { DayInput, DayWeather } from './types';

const clearWeather: DayWeather = {
  weekday: 0,
  date: '2026-12-21',
  rainProb: 10,
  tempMax: 28,
  tempMin: 20,
  aqi: 60,
  weatherCode: 1,
  source: 'sample',
};
const corridor = { oneWayKm: 14, roadSpeedKmh: 19 };

function day(i: number, crunch = false): DayInput {
  return {
    weather: { ...clearWeather, weekday: i, date: `2026-12-${21 + i}` },
    crunch,
    blockedModes: [],
  };
}

describe('solveWeek', () => {
  it('evaluates all 3,125 schedules and finds the Delhi best week', () => {
    const result = solveWeek({
      corridor,
      days: [day(0), day(1), day(2), day(3), day(4)],
      budget: 1200,
      extraMinutes: 40,
    });
    expect(result.evaluated).toBe(16807);
    expect(result.elapsedMs).toBeGreaterThanOrEqual(0);
    expect(result.feasibleCount).toBeGreaterThan(0);
    expect(result.dayTables).toHaveLength(5);
    expect(result.dayFastestMin).toEqual([76, 76, 76, 76, 76]);
    expect(result.fastestFeasible).toMatchObject({ timeMin: 380, cost: 430, co2Kg: 2.17 });
    expect(result.maxAllowedTime).toBe(420);
    expect(result.best).toEqual({
      timeMin: 416,
      cost: 344,
      co2Kg: 2.016,
      modes: ['active', 'metro', 'metro', 'metro', 'metro'],
    });
  });

  it('returns the best plan for sample-like weather with a Thursday crunch', () => {
    const sample = [
      { rainProb: 10, aqi: 92, tempMax: 30 },
      { rainProb: 35, aqi: 118, tempMax: 31 },
      { rainProb: 75, aqi: 64, tempMax: 27 },
      { rainProb: 15, aqi: 88, tempMax: 32 },
      { rainProb: 20, aqi: 168, tempMax: 33 },
    ];
    const crunch = [false, false, false, true, false];
    const days: DayInput[] = sample.map((w, i) => ({
      weather: { ...clearWeather, ...w, weekday: i, date: `2026-12-${21 + i}` },
      crunch: crunch[i],
      blockedModes: [],
    }));
    const result = solveWeek({ corridor, days, budget: 1200, extraMinutes: 40 });
    expect(result.best).toEqual({
      timeMin: 416,
      cost: 344,
      co2Kg: 2.016,
      modes: ['active', 'metro', 'metro', 'metro', 'metro'],
    });
  });

  it('protects speed on crunch days', () => {
    const result = solveWeek({
      corridor,
      days: [day(0, true), day(1), day(2), day(3), day(4)],
      budget: 1200,
      extraMinutes: 40,
    });
    expect(result.best?.modes).toEqual(['metro', 'active', 'metro', 'metro', 'metro']);
  });

  it('blocks active travel in a rainstorm', () => {
    const storm: DayWeather = { ...clearWeather, rainProb: 85, weatherCode: 63 };
    const days: DayInput[] = [0, 1, 2, 3, 4].map((i) => ({
      weather: { ...storm, weekday: i },
      crunch: false,
      blockedModes: [],
    }));
    const result = solveWeek({ corridor, days, budget: 1200, extraMinutes: 40 });
    expect(result.dayTables.flat().filter((c) => c.mode === 'active').every((c) => c.blocked)).toBe(
      true,
    );
    expect(result.best?.modes).toEqual(['metro', 'metro', 'metro', 'metro', 'metro']);
  });

  it('respects the budget and reports when nothing fits', () => {
    const tight = solveWeek({
      corridor,
      days: [day(0), day(1), day(2), day(3), day(4)],
      budget: 100,
      extraMinutes: 40,
    });
    expect(tight.best?.cost).toBeLessThanOrEqual(100);
    expect(tight.best?.modes).toEqual(['active', 'active', 'active', 'active', 'active']);

    const storm: DayWeather = { ...clearWeather, rainProb: 85 };
    const days: DayInput[] = [0, 1, 2, 3, 4].map((i) => ({
      weather: { ...storm, weekday: i },
      crunch: false,
      blockedModes: [],
    }));
    const none = solveWeek({ corridor, days, budget: 20, extraMinutes: 40 });
    expect(none.best).toBeNull();
    expect(none.feasibleCount).toBe(0);
    expect(none.infeasibleReason).toBe(
      'No weekly plan fits a budget of ₹20. Raise the budget to unlock a schedule.',
    );
  });

  it('lets a larger time allowance lower CO2', () => {
    const days = [day(0), day(1), day(2), day(3), day(4)];
    const strict = solveWeek({ corridor, days, budget: 1200, extraMinutes: 0 });
    const loose = solveWeek({ corridor, days, budget: 1200, extraMinutes: 40 });
    expect(strict.best?.modes).toEqual(['metro', 'metro', 'metro', 'metro', 'metro']);
    expect(strict.best?.co2Kg).toBe(2.17);
    expect(loose.best?.co2Kg).toBe(2.016);
  });

  it('returns a non-dominated sorted frontier of feasible weeks', () => {
    const result = solveWeek({
      corridor,
      days: [day(0), day(1), day(2), day(3), day(4)],
      budget: 1200,
      extraMinutes: 40,
    });
    const frontier = result.frontier;
    expect(frontier.length).toBeGreaterThan(1);
    expect(frontier[0]).toEqual(result.best);
    for (const p of frontier) {
      expect(p.cost).toBeLessThanOrEqual(1200 + 1e-6);
      expect(p.timeMin).toBeLessThanOrEqual((result.maxAllowedTime ?? 0) + 1e-9);
    }
    for (const p of frontier) {
      for (const q of frontier) {
        if (p === q) continue;
        const le = q.cost <= p.cost && q.co2Kg <= p.co2Kg && q.timeMin <= p.timeMin;
        const strict = q.cost < p.cost || q.co2Kg < p.co2Kg || q.timeMin < p.timeMin;
        expect(le && strict).toBe(false);
      }
    }
    for (let i = 1; i < frontier.length; i++) {
      const a = frontier[i - 1];
      const b = frontier[i];
      const ordered =
        a.co2Kg < b.co2Kg ||
        (a.co2Kg === b.co2Kg &&
          (a.cost < b.cost || (a.cost === b.cost && a.timeMin <= b.timeMin)));
      expect(ordered).toBe(true);
    }
  });

  it('filters dominated and duplicate points directly', () => {
    const p = (timeMin: number, cost: number, co2Kg: number): FrontierPoint => ({
      timeMin,
      cost,
      co2Kg,
      modes: ['metro', 'metro', 'metro', 'metro', 'metro'],
    });
    const out = paretoFrontier([p(10, 5, 5), p(20, 5, 5), p(20, 1, 5), p(10, 5, 5)]);
    expect(out.map((x) => [x.timeMin, x.cost, x.co2Kg])).toEqual([
      [20, 1, 5],
      [10, 5, 5],
    ]);
  });
});
