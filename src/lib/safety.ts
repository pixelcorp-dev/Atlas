import { DEFAULT_THRESHOLDS } from './modes';
import type { DayWeather, WeatherThresholds } from './types';

export function activeBlockReason(
  _mode: 'walk' | 'cycle',
  weather: DayWeather,
  thresholds: WeatherThresholds = DEFAULT_THRESHOLDS,
  distanceKm?: number,
): string | null {
  if (weather.rainProb == null) {
    return 'Rain forecast unavailable — active travel blocked';
  }
  if (weather.rainProb >= thresholds.rainBlockProb) {
    return `Rain ${weather.rainProb}% — unsafe to walk or cycle`;
  }
  const shortTrip = typeof distanceKm === 'number' && distanceKm <= 3;
  if (weather.aqi == null && !shortTrip) {
    return 'Air quality unavailable — active travel blocked';
  }
  if (!shortTrip && weather.aqi != null && weather.aqi >= thresholds.aqiBlock) {
    return `AQI ${weather.aqi} — unhealthy to breathe hard`;
  }
  if (weather.tempMax == null) {
    return 'Temperature unavailable — active travel blocked';
  }
  if (weather.tempMax >= thresholds.heatBlockC) {
    return `Heat ${weather.tempMax}°C — heat risk`;
  }
  if (weather.tempMax <= 5) {
    return `Cold ${weather.tempMax}°C — icy risk`;
  }
  return null;
}
