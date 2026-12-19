export type ModeId = 'cab' | 'carpool' | 'metro' | 'bus' | 'active';
export type Scenario = 'live' | 'rainstorm' | 'aqi' | 'strike' | 'heat';
export type DataSource = 'live' | 'sample';
export type WeatherStatus = 'loading' | 'live' | 'sample';

export interface DayWeather {
  weekday: number;
  date: string;
  rainProb: number;
  tempMax: number;
  tempMin: number;
  aqi: number;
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
