import { describe, expect, it } from 'vitest';
import { fareCityFor, oneWayFare, roundTripFare } from './fares';

const monday = new Date(2026, 11, 21);
const sunday = new Date(2026, 11, 20);

describe('oneWayFare', () => {
  it('uses Delhi bus slabs', () => {
    expect(oneWayFare('delhi', 'bus', 4, monday)?.amount).toBe(5);
    expect(oneWayFare('delhi', 'bus', 10, monday)?.amount).toBe(10);
    expect(oneWayFare('delhi', 'bus', 14, monday)?.amount).toBe(15);
  });

  it('uses Delhi metro weekday and Sunday slabs', () => {
    expect(oneWayFare('delhi', 'metro', 14, monday)?.amount).toBe(40);
    expect(oneWayFare('delhi', 'metro', 14, sunday)?.amount).toBe(30);
  });

  it('uses Delhi AC taxi meter', () => {
    expect(oneWayFare('delhi', 'cab', 14, monday)?.amount).toBe(300);
    expect(roundTripFare('delhi', 'cab', 14, monday)?.amount).toBe(600);
  });

  it('uses Mumbai BEST and taxi tables', () => {
    expect(oneWayFare('mumbai', 'bus', 12, monday)?.amount).toBe(20);
    expect(oneWayFare('mumbai', 'bus', 55, monday)?.amount).toBe(65);
    expect(oneWayFare('mumbai', 'cab', 5, monday)?.amount).toBe(110);
    expect(roundTripFare('mumbai', 'bus', 12, monday)?.amount).toBe(40);
  });

  it('returns zero for walk and cycle and null when no table exists', () => {
    expect(oneWayFare('delhi', 'walk', 2, monday)?.amount).toBe(0);
    expect(oneWayFare('delhi', 'cycle', 2, monday)?.amount).toBe(0);
    expect(oneWayFare(null, 'bus', 5, monday)).toBeNull();
    expect(oneWayFare('mumbai', 'metro', 5, monday)).toBeNull();
  });

  it('carries operator and source URL', () => {
    const q = oneWayFare('delhi', 'metro', 14, monday);
    expect(q?.operator).toBe('Delhi Metro (DMRC)');
    expect(q?.sourceUrl).toBe('https://new.delhimetrorail.com/en/fare');
    expect(q?.verifiedOn).toBe('2026-12-20');
  });
});

describe('fareCityFor', () => {
  it('maps Delhi NCR and Mumbai coordinates to their fare tables', () => {
    expect(fareCityFor(28.6315, 77.2167)).toBe('delhi');
    expect(fareCityFor(28.57, 77.32)).toBe('delhi');
    expect(fareCityFor(19.1136, 72.8697)).toBe('mumbai');
  });

  it('returns null outside covered areas and for invalid coordinates', () => {
    expect(fareCityFor(12.9716, 77.5946)).toBeNull();
    expect(fareCityFor(Number.NaN, 77.2)).toBeNull();
  });
});
