import { round2, round3 } from './format';
import { MODE_IDS, co2RoundTrip } from './modes';
import { activeBlockReason } from './safety';
import type {
  DayWeather,
  ModeId,
  ModeOption,
  PrimaryMode,
  Recommendation,
  WeatherThresholds,
} from './types';

export const WALK_MAX_KM = 3;
export const CYCLE_MAX_KM = 15;
export const GREEN_WINDOW_MIN = 15;

export function isModeEligible(mode: ModeId, oneWayKm: number): boolean {
  if (!Number.isFinite(oneWayKm) || oneWayKm <= 0) return false;
  if (mode === 'walk') return oneWayKm <= WALK_MAX_KM;
  if (mode === 'cycle') return oneWayKm <= CYCLE_MAX_KM;
  return true;
}

export function pickBestOption(options: ModeOption[], primaryMode: PrimaryMode): ModeOption | null {
  if (options.length === 0) return null;
  const fastest = Math.min(...options.map((option) => option.durationMin));
  const window = options.filter(
    (option) => option.durationMin <= fastest + GREEN_WINDOW_MIN + 1e-9,
  );
  const sorted = [...window].sort((a, b) => {
    if (a.co2KgRoundTrip !== b.co2KgRoundTrip) return a.co2KgRoundTrip - b.co2KgRoundTrip;
    const fareA = a.fareQuote?.amount ?? Infinity;
    const fareB = b.fareQuote?.amount ?? Infinity;
    if (fareA !== fareB) return fareA - fareB;
    if (a.durationMin !== b.durationMin) return a.durationMin - b.durationMin;
    const primaryA = a.mode === primaryMode ? 0 : 1;
    const primaryB = b.mode === primaryMode ? 0 : 1;
    if (primaryA !== primaryB) return primaryA - primaryB;
    return MODE_IDS.indexOf(a.mode) - MODE_IDS.indexOf(b.mode);
  });
  return sorted[0];
}

export function recommend(
  options: ModeOption[],
  input: {
    weather: DayWeather | null;
    thresholds?: WeatherThresholds;
    primaryMode: PrimaryMode;
  },
): Recommendation | null {
  const usable: ModeOption[] = [];
  const blocked: Recommendation['blocked'] = [];

  for (const option of options) {
    const activeMode =
      option.mode === 'walk' || option.mode === 'cycle' ? option.mode : null;
    if (!isModeEligible(option.mode, option.distanceKm)) continue;
    if (activeMode) {
      if (input.weather == null) {
        blocked.push({ mode: option.mode, reason: 'Weather unavailable — active travel blocked' });
        continue;
      }
      const reason = activeBlockReason(activeMode, input.weather, input.thresholds, option.distanceKm);
      if (reason) {
        blocked.push({ mode: option.mode, reason });
        continue;
      }
    } else if (option.mode !== 'cab' && option.fareQuote == null) {
      continue;
    }
    usable.push(option);
  }

  if (usable.length === 0) return null;
  const best = pickBestOption(usable, input.primaryMode);
  if (!best) return null;

  const cabOption = usable.find((option) => option.mode === 'cab');
  const baselineCo2 = cabOption
    ? cabOption.co2KgRoundTrip
    : co2RoundTrip('cab', best.distanceKm);
  const baselineFare = cabOption?.fareQuote?.amount ?? null;
  const savedCo2Kg = round3(Math.max(0, baselineCo2 - best.co2KgRoundTrip));
  const savedFare =
    baselineFare == null
      ? null
      : round2(Math.max(0, baselineFare - (best.fareQuote?.amount ?? 0)));

  return {
    best,
    options: usable,
    baseline: { co2Kg: baselineCo2, fare: baselineFare },
    savedCo2Kg,
    savedFare,
    evaluatedModes: usable.map((option) => option.mode),
    blocked,
  };
}
