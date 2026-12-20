import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEYS,
  clearAllData,
  readProfile,
  readTrips,
  saveProfile,
  saveTrips,
  type StorageLike,
} from './storage';
import type { TripLogEntry } from './monthly';

function fakeStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

const profile = { primaryMode: 'cycle' as const, onboardedAt: '2026-12-20T09:00:00.000Z' };
const trips: Record<string, TripLogEntry> = {
  '2026-12-20': {
    date: '2026-12-20',
    distanceKm: 5,
    mode: 'cycle',
    durationMin: 40,
    fare: 0,
    cabFare: 200,
    co2Kg: 0,
    cabCo2Kg: 1.615,
    exposureDoseUg: 4.2,
  },
};

describe('storage', () => {
  it('round-trips a profile', () => {
    const storage = fakeStorage();
    saveProfile(profile, storage);
    expect(readProfile(storage)).toEqual(profile);
  });

  it('rejects invalid profile JSON and unknown modes', () => {
    const storage = fakeStorage();
    storage.setItem(STORAGE_KEYS.profile, '{broken');
    expect(readProfile(storage)).toBeNull();
    storage.setItem(
      STORAGE_KEYS.profile,
      JSON.stringify({ primaryMode: 'flight', onboardedAt: '2026-12-20T09:00:00.000Z' }),
    );
    expect(readProfile(storage)).toBeNull();
  });

  it('round-trips trips and drops corrupt entries', () => {
    const storage = fakeStorage();
    saveTrips(trips, storage);
    expect(readTrips(storage)).toEqual(trips);
    storage.setItem(STORAGE_KEYS.trips, '{broken');
    expect(readTrips(storage)).toEqual({});
    storage.setItem(
      STORAGE_KEYS.trips,
      JSON.stringify({ bad: { ...trips['2026-12-20'], co2Kg: 'x' }, ...trips }),
    );
    expect(readTrips(storage)).toEqual(trips);
  });

  it('clears all four app keys', () => {
    const storage = fakeStorage();
    storage.setItem('other', 'keep');
    storage.setItem(STORAGE_KEYS.profile, 'a');
    storage.setItem(STORAGE_KEYS.location, 'b');
    storage.setItem(STORAGE_KEYS.destination, 'c');
    storage.setItem(STORAGE_KEYS.trips, 'd');
    clearAllData(storage);
    for (const key of Object.values(STORAGE_KEYS)) {
      expect(storage.getItem(key)).toBeNull();
    }
    expect(storage.getItem('other')).toBe('keep');
  });
});
