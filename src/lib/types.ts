export type ModeId = 'walk' | 'cycle' | 'bus' | 'metro' | 'cab';
export type PrimaryMode = ModeId;
export type FareCity = 'delhi' | 'mumbai';
export type WeatherStatus = 'loading' | 'live' | 'error';

export interface LatLng {
  latitude: number;
  longitude: number;
}

export interface DayWeather {
  date: string;
  rainProb: number | null;
  tempMax: number | null;
  tempMin: number | null;
  aqi: number | null;
  pm25: number | null;
  weatherCode: number | null;
  source: 'live';
}

export interface Corridor {
  id: string;
  city: string;
  name: string;
  latitude: number;
  longitude: number;
  fareCity: FareCity | null;
}

export interface Destination {
  latitude: number;
  longitude: number;
  label: string;
}

export interface WeatherThresholds {
  rainBlockProb: number;
  aqiBlock: number;
  heatBlockC: number;
}

export interface GeoPlace {
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
}

export interface FareQuote {
  amount: number;
  operator: string;
  sourceUrl: string;
  verifiedOn: string;
}

export interface RouteStep {
  distanceKm: number;
  durationMin: number;
  midpoint: LatLng;
  name: string;
}

export interface RouteResult {
  distanceKm: number;
  durationMin: number;
  geometry: { type: 'LineString'; coordinates: [number, number][] };
  steps: RouteStep[];
}

export interface TransitJourney {
  mode: 'bus' | 'metro';
  durationMin: number;
  distanceKm: number;
  summary: string;
  fareQuote: FareQuote | null;
}

export interface ExposureResult {
  route: RouteResult;
  doseUg: number | null;
  fastestDoseUg: number | null;
  reductionPct: number;
  extraMin: number;
  confidence: 'area-aqi-model' | 'road-type-model' | 'fastest-only';
}

export interface ModeOption {
  mode: ModeId;
  distanceKm: number;
  durationMin: number;
  fareQuote: FareQuote | null;
  co2KgRoundTrip: number;
  exposure: ExposureResult | null;
  route: RouteResult | null;
  summary: string;
}

export interface Recommendation {
  best: ModeOption;
  baseline: { co2Kg: number; fare: number | null };
  savedCo2Kg: number;
  savedFare: number | null;
  evaluatedModes: ModeId[];
  blocked: { mode: ModeId; reason: string }[];
}

export interface UserProfile {
  primaryMode: PrimaryMode;
  onboardedAt: string;
}
