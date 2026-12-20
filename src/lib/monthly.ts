import { round1, round2, round3 } from './format';
import type { ModeId, Recommendation } from './types';

export interface TripLogEntry {
  date: string;
  distanceKm: number;
  mode: ModeId;
  durationMin: number;
  fare: number | null;
  cabFare: number | null;
  co2Kg: number;
  cabCo2Kg: number;
  exposureDoseUg: number | null;
}

export interface MonthlySummary {
  month: string;
  days: TripLogEntry[];
  totalDistanceKm: number;
  co2Kg: number;
  cabCo2Kg: number;
  co2SavedKg: number;
  co2CutPct: number;
  moneySaved: number;
  activeDays: number;
}

export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function entryFromRecommendation(
  dateIso: string,
  recommendation: Recommendation,
): TripLogEntry {
  const { best, baseline } = recommendation;
  return {
    date: dateIso,
    distanceKm: best.distanceKm,
    mode: best.mode,
    durationMin: best.durationMin,
    fare: best.fareQuote?.amount ?? null,
    cabFare: baseline.fare,
    co2Kg: best.co2KgRoundTrip,
    cabCo2Kg: baseline.co2Kg,
    exposureDoseUg: best.exposure?.doseUg ?? null,
  };
}

export function upsertTrip(
  entries: Record<string, TripLogEntry>,
  entry: TripLogEntry,
): Record<string, TripLogEntry> {
  return { ...entries, [entry.date]: entry };
}

export function summarizeMonth(
  entries: Record<string, TripLogEntry>,
  month: string,
): MonthlySummary {
  const days = Object.entries(entries)
    .filter(([key]) => key.startsWith(`${month}-`))
    .map(([, value]) => value)
    .sort((a, b) => a.date.localeCompare(b.date));

  let distance = 0;
  let co2Kg = 0;
  let cabCo2Kg = 0;
  let moneySaved = 0;
  let activeDays = 0;

  for (const day of days) {
    distance += 2 * day.distanceKm;
    co2Kg += day.co2Kg;
    cabCo2Kg += day.cabCo2Kg;
    if (day.fare != null && day.cabFare != null) {
      moneySaved += Math.max(0, day.cabFare - day.fare);
    }
    if (day.mode === 'walk' || day.mode === 'cycle') activeDays++;
  }

  const co2 = round3(co2Kg);
  const cabCo2 = round3(cabCo2Kg);
  const co2Saved = round3(Math.max(0, cabCo2 - co2));
  const co2CutPct = cabCo2 > 0 ? Math.round((co2Saved / cabCo2) * 100) : 0;

  return {
    month,
    days,
    totalDistanceKm: round1(distance),
    co2Kg: co2,
    cabCo2Kg: cabCo2,
    co2SavedKg: co2Saved,
    co2CutPct,
    moneySaved: round2(moneySaved),
    activeDays,
  };
}
