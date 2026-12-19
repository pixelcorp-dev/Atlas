import { describe, expect, it } from 'vitest';
import { applyScenario, scenarioBlockedModes } from './scenario';
import { sampleWeek } from './weather';

describe('scenarios', () => {
  const base = sampleWeek(new Date(2026, 11, 19));
  it('applies weather overrides', () => {
    expect(applyScenario(base, 'rainstorm').every((d) => d.rainProb === 85 && d.weatherCode === 63)).toBe(
      true,
    );
    expect(applyScenario(base, 'aqi').every((d) => d.aqi === 185)).toBe(true);
    expect(applyScenario(base, 'heat').every((d) => d.tempMax === 41)).toBe(true);
    expect(applyScenario(base, 'live')).toEqual(base);
    expect(applyScenario(base, 'strike')).toEqual(base);
  });
  it('blocks metro only on Wednesday during a strike', () => {
    expect(scenarioBlockedModes('strike', 2)).toEqual(['metro']);
    expect(scenarioBlockedModes('strike', 1)).toEqual([]);
    expect(scenarioBlockedModes('rainstorm', 2)).toEqual([]);
  });
});
