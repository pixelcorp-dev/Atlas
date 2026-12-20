import { describe, expect, it } from 'vitest';
import { isModeEligible, pickBestOption, recommend } from './recommend';
import type { DayWeather, ModeOption } from './types';

const clear: DayWeather = {
  date: '2026-12-20',
  rainProb: 10,
  tempMax: 28,
  tempMin: 20,
  aqi: 60,
  pm25: 30,
  weatherCode: 1,
  source: 'live',
};
const quote = (amount: number) => ({
  amount,
  operator: 'test',
  sourceUrl: 'https://example.test',
  verifiedOn: '2026-12-20',
});
const option = (
  mode: ModeOption['mode'],
  durationMin: number,
  fare: number,
  co2: number,
  distanceKm = 14,
): ModeOption => ({
  mode,
  distanceKm,
  durationMin,
  fareQuote: quote(fare),
  co2KgRoundTrip: co2,
  exposure: null,
  route: null,
  summary: '',
});

describe('recommend', () => {
  it('applies distance limits to walk and cycle', () => {
    expect(isModeEligible('walk', 3)).toBe(true);
    expect(isModeEligible('walk', 3.1)).toBe(false);
    expect(isModeEligible('cycle', 15)).toBe(true);
    expect(isModeEligible('cycle', 15.1)).toBe(false);
    expect(isModeEligible('cab', 200)).toBe(true);
  });

  it('picks the lowest-CO2 option within 15 minutes of the fastest', () => {
    const options = [
      option('cab', 60, 600, 4.523),
      option('metro', 75, 80, 0.434),
      option('bus', 95, 30, 2.842),
    ];
    expect(pickBestOption(options, 'walk')?.mode).toBe('metro');
  });

  it('blocks active modes on bad air and falls back to transit', () => {
    const options = [option('cycle', 40, 0, 0), option('metro', 75, 80, 0.434)];
    const rec = recommend(options, { weather: { ...clear, aqi: 180 }, primaryMode: 'cycle' });
    expect(rec?.best.mode).toBe('metro');
    expect(rec?.blocked).toEqual([{ mode: 'cycle', reason: 'AQI 180 — unhealthy to breathe hard' }]);
  });

  it('returns null when no option is usable', () => {
    expect(recommend([option('walk', 30, 0, 0)], { weather: null, primaryMode: 'walk' })).toBeNull();
  });

  it('uses primary mode only as a final tie-break', () => {
    const a = option('walk', 30, 0, 0);
    const b = option('cycle', 30, 0, 0);
    expect(pickBestOption([a, b], 'cycle')?.mode).toBe('cycle');
    expect(pickBestOption([a, b], 'bus')?.mode).toBe('walk');
  });

  it('computes savings against the usable cab option', () => {
    const rec = recommend(
      [option('cab', 60, 600, 4.523), option('metro', 75, 80, 0.434)],
      { weather: clear, primaryMode: 'metro' },
    );
    expect(rec?.savedCo2Kg).toBe(4.089);
    expect(rec?.savedFare).toBe(520);
    expect(rec?.baseline).toEqual({ co2Kg: 4.523, fare: 600 });
  });

  it('uses the real cab option CO2 when cab and best distances differ', () => {
    const rec = recommend(
      [option('cab', 60, 700, 6.46, 20), option('metro', 75, 80, 0.434, 14)],
      { weather: clear, primaryMode: 'metro' },
    );
    expect(rec?.baseline.co2Kg).toBe(6.46);
    expect(rec?.savedCo2Kg).toBe(6.026);
    expect(rec?.savedFare).toBe(620);
  });

  it('falls back to best-option distance when no cab option exists', () => {
    const rec = recommend(
      [option('bus', 30, 30, 1.2, 10)],
      { weather: clear, primaryMode: 'bus' },
    );
    expect(rec?.baseline).toEqual({ co2Kg: 3.23, fare: null });
    expect(rec?.savedCo2Kg).toBe(2.03);
  });
});
