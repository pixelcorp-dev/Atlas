export type ModeId = 'cab' | 'carpool' | 'metro' | 'bus' | 'active' | 'flight' | 'ship';
export type Scenario = 'live' | 'rainstorm' | 'aqi' | 'strike' | 'heat';
export type DataSource = 'live' | 'sample';
export type WeatherStatus = 'loading' | 'live' | 'error';

export interface DayWeather {
  weekday: number;
  date: string;
  rainProb: number;
  tempMax: number | null;
  tempMin: number | null;
  aqi: number | null;
  weatherCode: number;
  source: DataSource;
}

export interface DayInput {
  weather: DayWeather;
  crunch: boolean;
  blockedModes: ModeId[];
}

export interface WeatherThresholds {
  rainBlockProb: number;
  aqiBlock: number;
  heatBlockC: number;
}

export interface Corridor {
  id: string;
  city: string;
  name: string;
  oneWayKm: number;
  latitude: number;
  longitude: number;
  roadSpeedKmh: number;
}

export interface GeoPlace {
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
}
