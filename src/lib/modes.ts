import { round3 } from './format';
import type { ModeId, WeatherThresholds } from './types';

export const MODE_IDS: readonly ModeId[] = ['walk', 'cycle', 'bus', 'metro', 'cab'];
export const DEFAULT_THRESHOLDS: WeatherThresholds = {
  rainBlockProb: 50,
  aqiBlock: 150,
  heatBlockC: 38,
};

export interface ModeSpec {
  id: ModeId;
  label: string;
  icon: string;
  isActive: boolean;
  co2KgPerPassengerKm: number;
}

export const MODES: readonly ModeSpec[] = [
  { id: 'walk', label: 'Walk', icon: '🚶', isActive: true, co2KgPerPassengerKm: 0 },
  { id: 'cycle', label: 'Cycle', icon: '🚲', isActive: true, co2KgPerPassengerKm: 0 },
  { id: 'bus', label: 'Bus', icon: '🚌', isActive: false, co2KgPerPassengerKm: 0.10151 },
  { id: 'metro', label: 'Metro', icon: '🚇', isActive: false, co2KgPerPassengerKm: 0.01549 },
  { id: 'cab', label: 'Car / taxi', icon: '🚕', isActive: false, co2KgPerPassengerKm: 0.16152 },
];

export const MODE_BY_ID: Record<ModeId, ModeSpec> = Object.fromEntries(
  MODES.map((mode) => [mode.id, mode]),
) as Record<ModeId, ModeSpec>;

export function co2RoundTrip(mode: ModeId, oneWayKm: number): number {
  return round3(2 * oneWayKm * MODE_BY_ID[mode].co2KgPerPassengerKm);
}
