import { describe, expect, it } from 'vitest';
import {
  CARPOOL_OCCUPANTS,
  CRUNCH_SLACK_MIN,
  DEFAULT_THRESHOLDS,
  MODES,
  MODE_BY_ID,
  MODE_IDS,
  PETROL_PRICE_PER_L,
  SCHEDULE_COUNT,
  baseCo2Kg,
  baseCost,
  baseTimeMin,
  delhiBusFare,
  delhiMetroFare,
} from './modes';
import { CORRIDORS, CUSTOM_ONE_WAY_KM, CUSTOM_ROAD_SPEED_KMH, customCorridor } from './corridors';

describe('modes', () => {
  it('keeps solver digit order and constants', () => {
    expect(MODE_IDS).toEqual(['cab', 'carpool', 'metro', 'bus', 'active', 'flight', 'ship']);
    expect(SCHEDULE_COUNT).toBe(16807);
    expect(CRUNCH_SLACK_MIN).toBe(8);
    expect(DEFAULT_THRESHOLDS).toEqual({ rainBlockProb: 50, aqiBlock: 150, heatBlockC: 38 });
    expect(PETROL_PRICE_PER_L).toBe(102.12);
    expect(CARPOOL_OCCUPANTS).toBe(2);
    expect(MODES).toHaveLength(7);
  });

  it('uses Delhi metro slabs', () => {
    expect(delhiMetroFare(2)).toBe(11);
    expect(delhiMetroFare(2.1)).toBe(21);
    expect(delhiMetroFare(12)).toBe(32);
    expect(delhiMetroFare(14)).toBe(43);
    expect(delhiMetroFare(32)).toBe(54);
    expect(delhiMetroFare(33)).toBe(64);
  });

  it('uses Delhi ordinary bus slabs', () => {
    expect(delhiBusFare(4)).toBe(5);
    expect(delhiBusFare(10)).toBe(10);
    expect(delhiBusFare(14)).toBe(15);
  });

  it('computes Delhi 14 km base time, cost and CO2', () => {
    expect(baseTimeMin('cab', 14, 19)).toBeCloseTo(98.421, 2);
    expect(baseTimeMin('carpool', 14, 19)).toBeCloseTo(109.495, 2);
    expect(baseTimeMin('metro', 14, 19)).toBeCloseTo(76, 6);
    expect(baseTimeMin('bus', 14, 19)).toBeCloseTo(121.333, 2);
    expect(baseTimeMin('active', 14, 19)).toBeCloseTo(112, 6);

    expect(baseCost('cab', 14)).toBeCloseTo(600, 6);
    expect(baseCost('carpool', 14)).toBeCloseTo(102.937, 2);
    expect(baseCost('metro', 14)).toBeCloseTo(86, 6);
    expect(baseCost('bus', 14)).toBeCloseTo(30, 6);
    expect(baseCost('active', 14)).toBe(0);

    expect(baseCo2Kg('cab', 14)).toBeCloseTo(4.52256, 5);
    expect(baseCo2Kg('carpool', 14)).toBeCloseTo(2.4421824, 5);
    expect(baseCo2Kg('metro', 14)).toBeCloseTo(0.43372, 5);
    expect(baseCo2Kg('bus', 14)).toBeCloseTo(2.84228, 5);
    expect(baseCo2Kg('active', 14)).toBeCloseTo(0.28, 5);
  });

  it('exposes mode metadata', () => {
    expect(MODE_BY_ID.cab.co2KgPerPassengerKm).toBe(0.16152);
    expect(MODE_BY_ID.metro.co2KgPerPassengerKm).toBe(0.01549);
    expect(MODE_BY_ID.bus.co2KgPerPassengerKm).toBe(0.10151);
    expect(MODE_BY_ID.carpool.occupancy).toBe(2);
    expect(MODE_BY_ID.active.isActive).toBe(true);
  });

  it('offers preset corridors for major Indian cities', () => {
    expect(CORRIDORS.map((c) => c.id)).toEqual([
      'delhi-cp-noida',
      'mumbai-andheri-bkc',
      'bengaluru-whitefield',
      'chennai-omr-tnagar',
      'kolkata-saltlake-parkst',
      'hyderabad-hitec-secunderabad',
      'ahmedabad-sg-highway',
      'pune-hinjewadi-shivajinagar',
      'jaipur-mansarovar-miroad',
    ]);
    expect(CORRIDORS[0]).toMatchObject({ oneWayKm: 14, roadSpeedKmh: 19, city: 'Delhi NCR' });
    expect(CORRIDORS).toHaveLength(9);
  });

  it('builds a custom corridor with a 12 km default', () => {
    expect(CUSTOM_ONE_WAY_KM).toBe(12);
    expect(CUSTOM_ROAD_SPEED_KMH).toBe(18);
    const withAdmin = customCorridor({
      name: 'Pune',
      latitude: 18.52,
      longitude: 73.85,
      admin1: 'Maharashtra',
    });
    expect(withAdmin).toEqual({
      id: 'custom',
      city: 'Pune',
      name: 'Pune, Maharashtra — 12 km default',
      oneWayKm: 12,
      latitude: 18.52,
      longitude: 73.85,
      roadSpeedKmh: 18,
    });
    const bare = customCorridor({ name: 'Pune', latitude: 18.52, longitude: 73.85 });
    expect(bare.name).toBe('Pune — 12 km default');
  });
});
