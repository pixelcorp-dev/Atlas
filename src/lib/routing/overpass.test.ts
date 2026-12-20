import { describe, expect, it } from 'vitest';
import { fetchRoadMultipliers, parseRoadMultipliers } from './overpass';

describe('Overpass road classes', () => {
  it('matches points to the nearest way and returns its multiplier', () => {
    const points = [
      { latitude: 28.63, longitude: 77.21 },
      { latitude: 28.64, longitude: 77.22 },
    ];
    const payload = {
      elements: [
        {
          type: 'way',
          tags: { highway: 'primary' },
          geometry: [{ lat: 28.6301, lon: 77.2101 }],
        },
        {
          type: 'way',
          tags: { highway: 'residential' },
          geometry: [{ lat: 28.6401, lon: 77.2201 }],
        },
      ],
    };
    expect(parseRoadMultipliers(points, payload)).toEqual([1.45, 0.8]);
  });

  it('returns neutral multipliers when Overpass fails', async () => {
    const failing = (async () => ({ ok: false, status: 500 }) as Response) as unknown as typeof fetch;
    const points = [
      { latitude: 28.63, longitude: 77.21 },
      { latitude: 28.64, longitude: 77.22 },
    ];
    const result = await fetchRoadMultipliers(points, failing);
    expect(result).toEqual({ multipliers: [1, 1], available: false });
  });
});
