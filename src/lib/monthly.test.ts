import { describe, expect, it } from 'vitest';
import {
  entryFromRecommendation,
  monthKey,
  summarizeMonth,
  upsertTrip,
  type TripLogEntry,
} from './monthly';
import type { Recommendation } from './types';

const entry = (overrides: Partial<TripLogEntry> & Pick<TripLogEntry, 'date'>): TripLogEntry => ({
  distanceKm: 5,
  mode: 'cycle',
  durationMin: 40,
  fare: 0,
  cabFare: 200,
  co2Kg: 0,
  cabCo2Kg: 1.615,
  exposureDoseUg: null,
  ...overrides,
});

const entries: Record<string, TripLogEntry> = {
  '2026-12-01': entry({ date: '2026-12-01', exposureDoseUg: 4.2 }),
  '2026-12-15': entry({
    date: '2026-12-15',
    distanceKm: 10,
    mode: 'bus',
    durationMin: 60,
    fare: 30,
    cabFare: 500,
    co2Kg: 2.03,
    cabCo2Kg: 3.23,
  }),
  '2026-11-30': entry({ date: '2026-11-30', co2Kg: 9, cabCo2Kg: 9, fare: 100, cabFare: 100 }),
  '2027-01-02': entry({ date: '2027-01-02' }),
};

describe('monthly summary', () => {
  it('builds local month keys', () => {
    expect(monthKey(new Date(2026, 11, 20))).toBe('2026-12');
  });

  it('replaces an entry with the same date without mutating input', () => {
    const replacement = entry({ date: '2026-12-01', mode: 'walk' });
    const next = upsertTrip(entries, replacement);
    expect(next['2026-12-01']).toBe(replacement);
    expect(entries['2026-12-01'].mode).toBe('cycle');
  });

  it('summarizes one month', () => {
    const dec = summarizeMonth(entries, '2026-12');
    expect(dec.days.map((d) => d.date)).toEqual(['2026-12-01', '2026-12-15']);
    expect(dec.totalDistanceKm).toBe(30);
    expect(dec.cabCo2Kg).toBe(4.845);
    expect(dec.co2Kg).toBe(2.03);
    expect(dec.co2SavedKg).toBe(2.815);
    expect(dec.co2CutPct).toBe(58);
    expect(dec.moneySaved).toBe(670);
    expect(dec.activeDays).toBe(1);
  });

  it('returns zeros for an empty month', () => {
    expect(summarizeMonth(entries, '2027-02')).toMatchObject({
      days: [],
      co2SavedKg: 0,
      co2CutPct: 0,
      moneySaved: 0,
    });
  });

  it('creates a trip entry from a recommendation', () => {
    const rec: Recommendation = {
      best: {
        mode: 'cycle',
        distanceKm: 5,
        durationMin: 40,
        fareQuote: { amount: 0, operator: 'No fare', sourceUrl: '', verifiedOn: '' },
        co2KgRoundTrip: 0,
        exposure: {
          route: {
            distanceKm: 5,
            durationMin: 20,
            geometry: { type: 'LineString', coordinates: [] },
            steps: [],
          },
          doseUg: 4.2,
          fastestDoseUg: 6.1,
          reductionPct: 31,
          extraMin: 2,
          confidence: 'road-type-model',
        },
        route: null,
        summary: 'Low-pollution route',
      },
      baseline: { co2Kg: 1.615, fare: 200 },
      savedCo2Kg: 1.615,
      savedFare: 200,
      options: [],
      evaluatedModes: ['cycle', 'cab'],
      blocked: [],
    };
    expect(entryFromRecommendation('2026-12-01', rec)).toEqual({
      date: '2026-12-01',
      distanceKm: 5,
      mode: 'cycle',
      durationMin: 40,
      fare: 0,
      cabFare: 200,
      co2Kg: 0,
      cabCo2Kg: 1.615,
      exposureDoseUg: 4.2,
    });
  });
});
