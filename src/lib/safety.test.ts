import { describe, expect, it } from 'vitest';
import { activeBlockReason } from './safety';

const day = {
  date: '2026-12-20',
  rainProb: 10,
  tempMax: 28,
  tempMin: 20,
  aqi: 60,
  pm25: 30,
  weatherCode: 1,
  source: 'live' as const,
};

describe('activeBlockReason', () => {
  it('allows active travel in clean weather', () => {
    expect(activeBlockReason('walk', day)).toBeNull();
    expect(activeBlockReason('cycle', day)).toBeNull();
  });

  it('blocks unsafe rain, AQI, heat, and cold', () => {
    expect(activeBlockReason('cycle', { ...day, rainProb: 50 })).toBe(
      'Rain 50% — unsafe to walk or cycle',
    );
    expect(activeBlockReason('cycle', { ...day, aqi: 150 })).toBe(
      'AQI 150 — unhealthy to breathe hard',
    );
    expect(activeBlockReason('walk', { ...day, tempMax: 38 })).toBe('Heat 38°C — heat risk');
    expect(activeBlockReason('walk', { ...day, tempMax: 5 })).toBe('Cold 5°C — icy risk');
  });

  it('blocks active travel when weather data is missing', () => {
    expect(activeBlockReason('walk', { ...day, rainProb: null })).toBe(
      'Rain forecast unavailable — active travel blocked',
    );
    expect(activeBlockReason('walk', { ...day, aqi: null })).toBe(
      'Air quality unavailable — active travel blocked',
    );
    expect(activeBlockReason('walk', { ...day, tempMax: null })).toBe(
      'Temperature unavailable — active travel blocked',
    );
  });
});
