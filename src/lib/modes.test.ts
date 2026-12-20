import { describe, expect, it } from 'vitest';
import { DEFAULT_THRESHOLDS, MODES, MODE_BY_ID, MODE_IDS, co2RoundTrip } from './modes';

describe('modes', () => {
  it('uses five modes in tie-break order', () => {
    expect(MODE_IDS).toEqual(['walk', 'cycle', 'bus', 'metro', 'cab']);
    expect(MODES).toHaveLength(5);
    expect(DEFAULT_THRESHOLDS).toEqual({ rainBlockProb: 50, aqiBlock: 150, heatBlockC: 38 });
  });

  it('uses exact DEFRA factors and round-trip CO2', () => {
    expect(MODE_BY_ID.walk.co2KgPerPassengerKm).toBe(0);
    expect(MODE_BY_ID.cycle.co2KgPerPassengerKm).toBe(0);
    expect(MODE_BY_ID.bus.co2KgPerPassengerKm).toBe(0.10151);
    expect(MODE_BY_ID.metro.co2KgPerPassengerKm).toBe(0.01549);
    expect(MODE_BY_ID.cab.co2KgPerPassengerKm).toBe(0.16152);
    expect(co2RoundTrip('cab', 14)).toBe(4.523);
    expect(co2RoundTrip('bus', 14)).toBe(2.842);
    expect(co2RoundTrip('metro', 14)).toBe(0.434);
    expect(co2RoundTrip('walk', 14)).toBe(0);
  });
});
