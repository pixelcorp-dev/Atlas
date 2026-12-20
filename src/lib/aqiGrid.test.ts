import { describe, expect, it } from 'vitest';
import { AQI_GRID_SIDE, buildAqiGrid, fetchAqiGrid, parseAqiGrid, pm25At, type AqiCell } from './aqiGrid';
import { AQI_MAP_LEGEND, aqiMapColor } from './weather';

const origin = { latitude: 28.63, longitude: 77.21 };

function baseCell(latitude: number, longitude: number): AqiCell {
  return {
    latitude,
    longitude,
    south: latitude - 0.01,
    west: longitude - 0.01,
    north: latitude + 0.01,
    east: longitude + 0.01,
    aqi: 100,
    pm25: null,
  };
}

describe('AQI grid', () => {
  it('builds a padded 4x4 grid around origin and destination', () => {
    expect(AQI_GRID_SIDE).toBe(4);
    const cells = buildAqiGrid(origin, null);
    expect(cells).toHaveLength(16);
    expect(cells[0].south).toBeCloseTo(28.58, 5);
    expect(cells[0].north).toBeCloseTo(28.605, 5);
    expect(cells[0].latitude).toBeCloseTo(28.5925, 5);
    expect(cells[0].west).toBeCloseTo(77.16, 5);
    expect(cells[0].east).toBeCloseTo(77.185, 5);
  });

  it('parses CPCB AQI and PM2.5 per cell and keeps missing cells null', () => {
    const cells = buildAqiGrid(origin, null, 2);
    const payload = [
      { current: { pm2_5: 30.5, pm10: 60 } },
      { current: { us_aqi: 200 } },
    ];
    const out = parseAqiGrid(cells, payload);
    expect(out[0].pm25).toBe(30.5);
    expect(out[0].aqi).toBe(60);
    expect(out[1]).toMatchObject({ aqi: null, pm25: null });
  });

  it('fetches one batched request and returns null on failure', async () => {
    let seen = '';
    const okFetch = (async (input: RequestInfo | URL) => {
      seen = String(input);
      return {
        ok: true,
        json: async () =>
          Array.from({ length: 16 }, () => ({ current: { pm2_5: 40, pm10: 60 } })),
      } as Response;
    }) as unknown as typeof fetch;
    const cells = await fetchAqiGrid(origin, null, okFetch);
    expect(cells).toHaveLength(16);
    expect(seen).toContain('latitude=28.5925');
    expect(seen).not.toContain('us_aqi');
    const fail = (async () => ({ ok: false, status: 503 }) as Response) as unknown as typeof fetch;
    expect(await fetchAqiGrid(origin, null, fail)).toBeNull();
  });

  it('finds the nearest grid PM2.5 and maps colors from light blue to red', () => {
    const cells = [
      { ...baseCell(28.63, 77.21), pm25: 40 },
      { ...baseCell(28.63, 77.22), pm25: 150 },
    ];
    expect(pm25At(cells, { latitude: 28.63, longitude: 77.219 })).toBe(150);
    expect(pm25At([{ ...cells[0], pm25: null }], origin)).toBeNull();
    expect(aqiMapColor(null)).toBeNull();
    expect(aqiMapColor(30)).toBe('#bae6fd');
    expect(aqiMapColor(297)).toBe('#ef4444');
    expect(aqiMapColor(350)).toBe('#b91c1c');
    expect(aqiMapColor(450)).toBe('#7f1d1d');
    expect(AQI_MAP_LEGEND.map((band) => band.label)).toEqual([
      'Good',
      'Satisfactory',
      'Moderate',
      'Poor',
      'Very poor',
      'Severe',
    ]);
  });
});
