import { describe, expect, it, vi } from 'vitest';
import { planTrip } from './planTrip';
import type { DayWeather, LatLng, RouteResult, TransitJourney } from './types';

const weather: DayWeather = {
  date: '2026-12-21',
  rainProb: 10,
  tempMax: 24,
  tempMin: 12,
  aqi: 80,
  pm25: 40,
  weatherCode: 1,
  source: 'live',
};

const origin: LatLng = { latitude: 28.63, longitude: 77.21 };
const destination: LatLng = { latitude: 28.75, longitude: 77.21 };
const nearOrigin: LatLng = { latitude: 28.63, longitude: 77.21 };
const nearDestination: LatLng = { latitude: 28.655, longitude: 77.21 };

const route = (distanceKm: number, durationMin: number): RouteResult => ({
  distanceKm,
  durationMin,
  geometry: {
    type: 'LineString',
    coordinates: [
      [77.21, 28.63],
      [77.21, 28.65],
    ],
  },
  steps: [],
});

const fastestOnly = (routes: RouteResult[]) => ({
  route: routes[0],
  doseUg: null,
  fastestDoseUg: null,
  reductionPct: 0,
  extraMin: 0,
  confidence: 'fastest-only' as const,
});

const metroJourney: TransitJourney = {
  mode: 'metro',
  durationMin: 40,
  distanceKm: 14,
  summary: 'Yellow Line',
  fareQuote: {
    amount: 40,
    operator: 'Delhi Metro (DMRC)',
    sourceUrl: 'https://dmrc-rest-api.vercel.app/',
    verifiedOn: '2026-12-20',
  },
};

function baseDeps() {
  const fetchOsrmRoutes = vi.fn(async (profile: 'car' | 'bike' | 'foot') => {
    if (profile === 'car') return [route(14, 45)];
    if (profile === 'bike') return [route(16, 55)];
    if (profile === 'foot') return [route(17, 200)];
    return [];
  });
  const fetchBusJourney = vi.fn(async () => ({
    mode: 'bus' as const,
    durationMin: 50,
    distanceKm: 15,
    summary: 'Bus 433',
    fareQuote: null,
  }));
  const fetchMetroJourney = vi.fn(async () => metroJourney);
  const computeCleanRoute = vi.fn(
    async (_mode: 'walk' | 'cycle', routes: RouteResult[]) => fastestOnly(routes),
  );
  return { fetchOsrmRoutes, fetchBusJourney, fetchMetroJourney, computeCleanRoute };
}

describe('planTrip', () => {
  it('returns the best Delhi option with real fares and savings', async () => {
    const deps = baseDeps();
    const rec = await planTrip(
      {
        origin,
        destination,
        fareCity: 'delhi',
        weather,
        now: new Date(2026, 11, 21, 9, 0),
        primaryMode: 'metro',
      },
      deps as never,
    );
    expect(rec?.best.mode).toBe('metro');
    expect(rec?.best.durationMin).toBe(80);
    expect(rec?.best.fareQuote?.amount).toBe(80);
    expect(rec?.savedFare).toBe(520);
  });

  it('picks the bus when metro is unavailable and bus is within the green window', async () => {
    const deps = baseDeps();
    deps.fetchMetroJourney.mockResolvedValue(null as never);
    deps.fetchBusJourney.mockResolvedValue({
      mode: 'bus',
      durationMin: 45,
      distanceKm: 15,
      summary: 'Bus 433',
      fareQuote: null,
    });
    const rec = await planTrip(
      {
        origin,
        destination,
        fareCity: 'delhi',
        weather,
        now: new Date(2026, 11, 21, 9, 0),
        primaryMode: 'cab',
      },
      deps as never,
    );
    expect(rec?.best.mode).toBe('bus');
    expect(rec?.best.durationMin).toBe(90);
  });

  it('offers only active travel in an unsupported city', async () => {
    const deps = baseDeps();
    deps.fetchOsrmRoutes.mockImplementation(async (profile: 'car' | 'bike' | 'foot') => {
      if (profile === 'foot') return [route(1.4, 20)];
      if (profile === 'bike') return [route(1.3, 6)];
      return [route(3.5, 20)];
    });
    const rec = await planTrip(
      {
        origin: nearOrigin,
        destination: nearDestination,
        fareCity: null,
        weather,
        now: new Date(2026, 11, 21, 9, 0),
        primaryMode: 'walk',
      },
      deps as never,
    );
    expect(rec?.best.mode).toBe('cycle');
    expect(deps.fetchOsrmRoutes).not.toHaveBeenCalledWith('car', expect.anything(), expect.anything(), expect.anything());
    expect(deps.fetchBusJourney).not.toHaveBeenCalled();
    expect(deps.fetchMetroJourney).not.toHaveBeenCalled();
  });

  it('returns null when every provider fails', async () => {
    const deps = {
      fetchOsrmRoutes: vi.fn(async () => {
        throw new Error('down');
      }),
      fetchBusJourney: vi.fn(async () => null),
      fetchMetroJourney: vi.fn(async () => null),
      computeCleanRoute: vi.fn(async () => {
        throw new Error('down');
      }),
    };
    const rec = await planTrip(
      {
        origin,
        destination,
        fareCity: 'delhi',
        weather,
        now: new Date(2026, 11, 21, 9, 0),
        primaryMode: 'walk',
      },
      deps as never,
    );
    expect(rec).toBeNull();
  });

  it('blocks active options on high AQI and returns the best transit option', async () => {
    const deps = baseDeps();
    deps.fetchOsrmRoutes.mockImplementation(async (profile: 'car' | 'bike' | 'foot') => {
      if (profile === 'car') return [route(3, 10)];
      if (profile === 'bike') return [route(2.9, 12)];
      if (profile === 'foot') return [route(2.9, 40)];
      return [];
    });
    deps.fetchBusJourney.mockResolvedValue({
      mode: 'bus',
      durationMin: 20,
      distanceKm: 3,
      summary: 'Bus 433',
      fareQuote: null,
    });
    deps.fetchMetroJourney.mockResolvedValue({
      ...metroJourney,
      durationMin: 12,
      distanceKm: 3,
      fareQuote: { ...metroJourney.fareQuote!, amount: 30 },
    });
    const rec = await planTrip(
      {
        origin: nearOrigin,
        destination: nearDestination,
        fareCity: 'delhi',
        weather: { ...weather, aqi: 180 },
        now: new Date(2026, 11, 21, 9, 0),
        primaryMode: 'cycle',
      },
      deps as never,
    );
    expect(rec?.best.mode).toBe('metro');
    expect(rec?.blocked.map((b) => b.mode).sort()).toEqual(['cycle', 'walk']);
  });
});
