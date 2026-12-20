import { MODE_IDS } from './modes';
import type { TripLogEntry } from './monthly';
import type { ModeId, PrimaryMode, UserProfile } from './types';

export const STORAGE_KEYS = {
  profile: 'vv:profile',
  location: 'vv:location',
  destination: 'vv:destination',
  trips: 'vv:trips',
} as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function readRaw(key: string, storage?: StorageLike): string | null {
  try {
    const target = storage ?? defaultStorage();
    return target ? target.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string, storage?: StorageLike): void {
  try {
    const target = storage ?? defaultStorage();
    target?.setItem(key, value);
  } catch {
    // ignore quota or privacy-mode errors
  }
}

function removeRaw(key: string, storage?: StorageLike): void {
  try {
    const target = storage ?? defaultStorage();
    target?.removeItem(key);
  } catch {
    // ignore
  }
}

export function readProfile(storage?: StorageLike): UserProfile | null {
  const raw = readRaw(STORAGE_KEYS.profile, storage);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { primaryMode?: unknown; onboardedAt?: unknown };
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.primaryMode !== 'string') return null;
    if (!MODE_IDS.includes(parsed.primaryMode as ModeId)) return null;
    if (typeof parsed.onboardedAt !== 'string') return null;
    return {
      primaryMode: parsed.primaryMode as PrimaryMode,
      onboardedAt: parsed.onboardedAt,
    };
  } catch {
    return null;
  }
}

export function saveProfile(profile: UserProfile, storage?: StorageLike): void {
  writeRaw(STORAGE_KEYS.profile, JSON.stringify(profile), storage);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function nullableNumber(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value);
}

function parseEntry(value: unknown): TripLogEntry | null {
  if (!value || typeof value !== 'object') return null;
  const entry = value as Record<string, unknown>;
  if (typeof entry.date !== 'string' || entry.date.length === 0) return null;
  if (typeof entry.mode !== 'string' || !MODE_IDS.includes(entry.mode as ModeId)) return null;
  if (
    !isFiniteNumber(entry.distanceKm) ||
    !isFiniteNumber(entry.durationMin) ||
    !isFiniteNumber(entry.co2Kg) ||
    !isFiniteNumber(entry.cabCo2Kg)
  ) {
    return null;
  }
  if (!nullableNumber(entry.fare) || !nullableNumber(entry.cabFare)) return null;
  if (!nullableNumber(entry.exposureDoseUg)) return null;
  return {
    date: entry.date,
    distanceKm: entry.distanceKm,
    mode: entry.mode as ModeId,
    durationMin: entry.durationMin,
    fare: entry.fare,
    cabFare: entry.cabFare,
    co2Kg: entry.co2Kg,
    cabCo2Kg: entry.cabCo2Kg,
    exposureDoseUg: entry.exposureDoseUg,
  };
}

export function readTrips(storage?: StorageLike): Record<string, TripLogEntry> {
  const raw = readRaw(STORAGE_KEYS.trips, storage);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, TripLogEntry> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const entry = parseEntry(value);
      if (entry) out[key] = entry;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveTrips(trips: Record<string, TripLogEntry>, storage?: StorageLike): void {
  writeRaw(STORAGE_KEYS.trips, JSON.stringify(trips), storage);
}

export function clearAllData(storage?: StorageLike): void {
  for (const key of Object.values(STORAGE_KEYS)) {
    removeRaw(key, storage);
  }
}
