import { describe, expect, it } from 'vitest';
import { fetchOsrmRoutes, parseOsrmRoutes } from './osrm';

const payload = {
  code: 'Ok',
  routes: [
    {
      distance: 17480,
      duration: 13992,
      geometry: {
        type: 'LineString',
        coordinates: [
          [77.21, 28.63],
          [77.31, 28.54],
        ],
      },
      legs: [
        {
          steps: [
            {
              distance: 8700,
              duration: 5400,
              name: 'Outer Circle',
              geometry: {
                coordinates: [
                  [77.21, 28.63],
                  [77.25, 28.58],
                ],
              },
            },
            {
              distance: 8780,
              duration: 8592,
              name: 'Noida Link Road',
              geometry: {
                coordinates: [
                  [77.25, 28.58],
                  [77.31, 28.54],
                ],
              },
            },
          ],
        },
      ],
    },
  ],
};

describe('OSRM', () => {
  it('parses distance, duration, geometry, and step midpoints', () => {
    const routes = parseOsrmRoutes(payload);
    expect(routes).toHaveLength(1);
    expect(routes[0].distanceKm).toBe(17.48);
    expect(routes[0].durationMin).toBe(233.2);
    expect(routes[0].steps).toHaveLength(2);
    expect(routes[0].steps[0]).toMatchObject({
      distanceKm: 8.7,
      durationMin: 90,
      name: 'Outer Circle',
    });
    expect(routes[0].steps[0].midpoint).toEqual({ latitude: 28.58, longitude: 77.25 });
  });

  it('throws on an empty route', () => {
    expect(() => parseOsrmRoutes({ code: 'NoRoute', routes: [] })).toThrow('No route found');
  });

  it('requests foot and bike alternatives from the FOSSGIS hosts', async () => {
    let seen = '';
    const fakeFetch = (async (input: RequestInfo | URL) => {
      seen = String(input);
      return { ok: true, json: async () => payload } as Response;
    }) as unknown as typeof fetch;
    await fetchOsrmRoutes(
      'foot',
      { latitude: 28.63, longitude: 77.21 },
      { latitude: 28.54, longitude: 77.31 },
      fakeFetch,
    );
    expect(seen).toContain(
      'https://routing.openstreetmap.de/routed-foot/route/v1/driving/77.21,28.63;77.31,28.54',
    );
    expect(seen).toContain('alternatives=2');
    expect(seen).toContain('steps=true');
    expect(seen).toContain('overview=full');
    expect(seen).toContain('geometries=geojson');
  });

  it('requests car routes without alternatives', async () => {
    let seen = '';
    const fakeFetch = (async (input: RequestInfo | URL) => {
      seen = String(input);
      return { ok: true, json: async () => payload } as Response;
    }) as unknown as typeof fetch;
    await fetchOsrmRoutes(
      'car',
      { latitude: 28.64, longitude: 77.22 },
      { latitude: 28.55, longitude: 77.32 },
      fakeFetch,
    );
    expect(seen).toContain('/routed-car/route/v1/driving/');
    expect(seen).toContain('alternatives=0');
  });

  it('rejects when OSRM returns a non-OK HTTP status', async () => {
    const failing = (async () => ({ ok: false, status: 503 }) as Response) as unknown as typeof fetch;
    await expect(
      fetchOsrmRoutes(
        'car',
        { latitude: 1, longitude: 1 },
        { latitude: 2, longitude: 2 },
        failing,
      ),
    ).rejects.toThrow('OSRM request failed');
  });
});
