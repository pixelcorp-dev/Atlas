import { describe, expect, it } from 'vitest';
import { fetchBusJourney, istClock, parseBusPlan } from './transit';

const plan = {
  options: [
    {
      label: 'Best',
      total_min: 86,
      legs: [
        { walk_min: 6, role: 'access' },
        { bus: '433', towards: 'Badarpur Border' },
        { walk_min: 1, role: 'change' },
        { bus: '465', towards: 'Madanpur Khadar' },
      ],
    },
  ],
};

describe('bus transit', () => {
  it('formats Indian local time as HH:MM', () => {
    expect(istClock(new Date('2026-12-20T03:30:00Z'))).toBe('09:00');
  });

  it('parses the best bus option', () => {
    expect(parseBusPlan(plan, 14)).toMatchObject({
      mode: 'bus',
      durationMin: 86,
      distanceKm: 14,
      summary: 'Bus 433 → 465',
      fareQuote: null,
    });
  });

  it('returns null when no journey or the request fails', async () => {
    expect(parseBusPlan({ options: [] }, 14)).toBeNull();
    const fail = (async () => {
      throw new Error('down');
    }) as unknown as typeof fetch;
    expect(
      await fetchBusJourney(
        'delhi',
        { latitude: 28.63, longitude: 77.21 },
        { latitude: 28.54, longitude: 77.31 },
        new Date('2026-12-20T03:30:00Z'),
        14,
        fail,
      ),
    ).toBeNull();
  });

  it('calls the Reclaim plan endpoint', async () => {
    let seen = '';
    const fakeFetch = (async (input: RequestInfo | URL) => {
      seen = String(input);
      return { ok: true, json: async () => plan } as Response;
    }) as unknown as typeof fetch;
    await fetchBusJourney(
      'mumbai',
      { latitude: 19.11, longitude: 72.86 },
      { latitude: 19.06, longitude: 72.87 },
      new Date('2026-12-20T03:30:00Z'),
      9,
      fakeFetch,
    );
    expect(seen).toContain(
      'https://api.reclaim.city/transit/v1/plan?system=mumbai&from=19.11,72.86&to=19.06,72.87&time=09:00',
    );
  });
});
