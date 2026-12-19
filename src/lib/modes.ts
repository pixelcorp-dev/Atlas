import type { ModeId, WeatherThresholds } from './types';

export const MODE_IDS: readonly ModeId[] = ['cab', 'carpool', 'metro', 'bus', 'active', 'flight', 'ship'];
export const SCHEDULE_COUNT = 16807;
export const CRUNCH_SLACK_MIN = 8;
export const DEFAULT_THRESHOLDS: WeatherThresholds = {
  rainBlockProb: 50,
  aqiBlock: 150,
  heatBlockC: 38,
};
export const PETROL_PRICE_PER_L = 102.12;
export const CAR_EFFICIENCY_KM_PER_L = 15;
export const CARPOOL_OCCUPANTS = 2;

export interface ModeSpec {
  id: ModeId;
  label: string;
  icon: string;
  isActive: boolean;
  isRoad: boolean;
  co2KgPerPassengerKm: number;
  detourFactor: number;
  occupancy: number;
  fareNote: string;
}

export const MODES: readonly ModeSpec[] = [
  {
    id: 'cab',
    label: 'Solo Cab / Car',
    icon: '🚕',
    isActive: false,
    isRoad: true,
    co2KgPerPassengerKm: 0.16152,
    detourFactor: 1.0,
    occupancy: 1,
    fareNote: 'AC taxi slab: ₹40 first km + ₹20/km',
  },
  {
    id: 'carpool',
    label: 'Carpool (2 riders)',
    icon: '🚗',
    isActive: false,
    isRoad: true,
    co2KgPerPassengerKm: 0.16152,
    detourFactor: 1.08,
    occupancy: 2,
    fareNote: 'Fuel only: petrol ₹102.12/L ÷ 15 km/L ÷ 2 riders',
  },
  {
    id: 'metro',
    label: 'Metro / Rail',
    icon: '🚇',
    isActive: false,
    isRoad: false,
    co2KgPerPassengerKm: 0.01549,
    detourFactor: 1.0,
    occupancy: 1,
    fareNote: 'Delhi Metro weekday slabs',
  },
  {
    id: 'bus',
    label: 'City Bus',
    icon: '🚌',
    isActive: false,
    isRoad: true,
    co2KgPerPassengerKm: 0.10151,
    detourFactor: 1.0,
    occupancy: 1,
    fareNote: 'Delhi ordinary bus slabs; per passenger-km factor',
  },
  {
    id: 'active',
    label: 'Walk / Cycle',
    icon: '🚲',
    isActive: true,
    isRoad: false,
    co2KgPerPassengerKm: 0.01,
    detourFactor: 1.0,
    occupancy: 1,
    fareNote: 'No fare; cycling at 15 km/h; small food-energy emissions',
  },
  {
    id: 'flight',
    label: 'Flight',
    icon: '✈️',
    isActive: false,
    isRoad: false,
    co2KgPerPassengerKm: 0.255,
    detourFactor: 1.0,
    occupancy: 1,
    fareNote: 'Short-haul air fare; airport access time included',
  },
  {
    id: 'ship',
    label: 'Ship / Ferry',
    icon: '🚢',
    isActive: false,
    isRoad: false,
    co2KgPerPassengerKm: 0.015,
    detourFactor: 1.0,
    occupancy: 1,
    fareNote: 'Ferry passenger fare; port access time included',
  },
];

export const MODE_BY_ID: Record<ModeId, ModeSpec> = Object.fromEntries(
  MODES.map((mode) => [mode.id, mode]),
) as Record<ModeId, ModeSpec>;

export function delhiMetroFare(oneWayKm: number): number {
  if (oneWayKm <= 2) return 11;
  if (oneWayKm <= 5) return 21;
  if (oneWayKm <= 12) return 32;
  if (oneWayKm <= 21) return 43;
  if (oneWayKm <= 32) return 54;
  return 64;
}

export function delhiBusFare(oneWayKm: number): number {
  if (oneWayKm <= 4) return 5;
  if (oneWayKm <= 10) return 10;
  return 15;
}

export function baseTimeMin(mode: ModeId, oneWayKm: number, roadSpeedKmh: number): number {
  switch (mode) {
    case 'cab':
      return 2 * ((oneWayKm / roadSpeedKmh) * 60) + 10;
    case 'carpool':
      return 2 * (((oneWayKm * 1.08) / roadSpeedKmh) * 60) + 14;
    case 'metro':
      return 2 * ((oneWayKm / 35) * 60 + 14);
    case 'bus':
      return 2 * ((oneWayKm / 18) * 60 + 14);
    case 'active':
      return 2 * ((oneWayKm / 15) * 60);
    case 'flight':
      return 2 * ((oneWayKm / 800) * 60 + 120);
    case 'ship':
      return 2 * ((oneWayKm / 30) * 60 + 30);
  }
}

export function baseCost(mode: ModeId, oneWayKm: number): number {
  switch (mode) {
    case 'cab':
      return 2 * (40 + 20 * Math.max(0, oneWayKm - 1));
    case 'carpool':
      return (2 * (oneWayKm * 1.08) * (PETROL_PRICE_PER_L / CAR_EFFICIENCY_KM_PER_L)) / CARPOOL_OCCUPANTS;
    case 'metro':
      return 2 * delhiMetroFare(oneWayKm);
    case 'bus':
      return 2 * delhiBusFare(oneWayKm);
    case 'active':
      return 0;
    case 'flight':
      return 2 * (800 + 6 * oneWayKm);
    case 'ship':
      return 2 * (50 + 2 * oneWayKm);
  }
}

export function baseCo2Kg(mode: ModeId, oneWayKm: number): number {
  switch (mode) {
    case 'cab':
      return 2 * oneWayKm * 0.16152;
    case 'carpool':
      return (2 * oneWayKm * 0.16152 * 1.08) / CARPOOL_OCCUPANTS;
    case 'metro':
      return 2 * oneWayKm * 0.01549;
    case 'bus':
      return 2 * oneWayKm * 0.10151;
    case 'active':
      return 2 * oneWayKm * 0.01;
    case 'flight':
      return 2 * oneWayKm * 0.255;
    case 'ship':
      return 2 * oneWayKm * 0.015;
  }
}
