import { describe, expect, it } from 'vitest';
import { METRO_MAX_ACCESS_KM, fetchMetroJourney, nearestStation, parseMetroJourney } from './metro';

const stations = [
  { code: 'RCK', name: 'RAJIV CHOWK', latitude: 28.6328, longitude: 77.2197 },
  { code: 'CL', name: 'CIVIL LINES', latitude: 28.6769, longitude: 77.225 },
];
const journey = {
  service_available: true,
  total_time: '10 mins',
  total_distance_km: 5.36,
  fare: { applicable: 22 },
  legs: [{ line_name: 'Yellow Line' }],
};

describe('Delhi Metro', () => {
  it('finds the nearest station and rejects stations over 3 km away', () => {
    expect(METRO_MAX_ACCESS_KM).toBe(3);
    expect(nearestStation(stations, { latitude: 28.6315, longitude: 77.2167 }).station.code).toBe(
      'RCK',
    );
    expect(
      nearestStation(stations, { latitude: 28.9, longitude: 77.5 }).distanceKm,
    ).toBeGreaterThan(3);
  });

  it('parses real time, distance, and fare', () => {
    expect(parseMetroJourney(journey)).toMatchObject({
      mode: 'metro',
      durationMin: 10,
      distanceKm: 5.36,
      summary: 'Yellow Line',
    });
    expect(parseMetroJourney(journey)?.fareQuote).toMatchObject({
      amount: 22,
      operator: 'Delhi Metro (DMRC)',
    });
  });

  it('returns null when service is unavailable', () => {
    expect(parseMetroJourney({ ...journey, service_available: false })).toBeNull();
  });

  it('parses HH:MM:SS journey times', () => {
    expect(parseMetroJourney({ ...journey, total_time: '00:38:26' })?.durationMin).toBe(38.4);
  });

  it('calls the same-origin DMRC proxy from the browser', async () => {
    let seen = '';
    const fakeFetch = (async (input: RequestInfo | URL) => {
      seen = String(input);
      return { ok: true, json: async () => journey } as Response;
    }) as unknown as typeof fetch;
    const result = await fetchMetroJourney(
      { latitude: 28.6315, longitude: 77.2167 },
      { latitude: 28.6769, longitude: 77.225 },
      new Date('2026-12-20T09:00:00Z'),
      fakeFetch,
    );
    expect(seen).toContain('/dmrc-api/v2/journeys/plan?from_station_code=RCK&to_station_code=CL');
    expect(seen).not.toContain('dmrc-rest-api.vercel.app');
    expect(result?.fareQuote?.amount).toBe(22);
  });
});
