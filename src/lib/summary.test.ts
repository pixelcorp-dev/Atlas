import { describe, expect, it } from 'vitest';
import { computeCabBaseline, summarizeSavings } from './summary';
import { buildDayTable } from './dayTable';
import type { DayWeather } from './types';
import type { FrontierPoint } from './solver';

const clear: DayWeather = {
  weekday: 0,
  date: '2026-12-21',
  rainProb: 10,
  tempMax: 28,
  tempMin: 20,
  aqi: 60,
  weatherCode: 1,
  source: 'sample',
};
const plan: FrontierPoint = {
  timeMin: 416,
  cost: 344,
  co2Kg: 1.736,
  modes: ['active', 'metro', 'metro', 'metro', 'metro'],
};

describe('summary', () => {
  it('sums the solo cab baseline from day tables', () => {
    const tables = [0, 1, 2, 3, 4].map((i) => buildDayTable(14, 19, { ...clear, weekday: i }));
    expect(computeCabBaseline(tables)).toEqual({ timeMin: 492, cost: 3000, co2Kg: 22.615 });
    expect(computeCabBaseline([])).toEqual({ timeMin: 0, cost: 0, co2Kg: 0 });
  });

  it('summarises savings against solo cab', () => {
    expect(summarizeSavings(plan, { timeMin: 492, cost: 3000, co2Kg: 22.615 })).toEqual({
      co2CutPct: 92,
      costSaved: 2656,
      costCutPct: 89,
      timeDeltaPerDay: -15.2,
    });
  });

  it('returns zero percentages when the baseline is empty', () => {
    const out = summarizeSavings(plan, { timeMin: 0, cost: 0, co2Kg: 0 });
    expect(out.co2CutPct).toBe(0);
    expect(out.costCutPct).toBe(0);
    expect(out.costSaved).toBe(0);
  });
});
