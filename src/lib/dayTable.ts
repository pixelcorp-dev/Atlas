import { DEFAULT_THRESHOLDS, MODES, baseCo2Kg, baseCost, baseTimeMin } from './modes';
import type { DayWeather, ModeId, WeatherThresholds } from './types';

export interface ModeDayCell {
  mode: ModeId;
  timeMin: number;
  cost: number;
  co2Kg: number;
  blocked: boolean;
  notes: string[];
}

export const round1 = (n: number): number => Math.round(n * 10) / 10;
export const round2 = (n: number): number => Math.round(n * 100) / 100;
export const round3 = (n: number): number => Math.round(n * 1000) / 1000;

export function buildDayTable(
  oneWayKm: number,
  roadSpeedKmh: number,
  weather: DayWeather,
  blockedModes: ModeId[] = [],
  thresholds: WeatherThresholds = DEFAULT_THRESHOLDS,
): ModeDayCell[] {
  const rows = MODES.map((spec) => {
    let time = baseTimeMin(spec.id, oneWayKm, roadSpeedKmh);
    const cost = baseCost(spec.id, oneWayKm);
    const co2 = baseCo2Kg(spec.id, oneWayKm);
    const notes: string[] = [];
    let blocked = false;

    if (blockedModes.includes(spec.id)) {
      const note =
        spec.id === 'metro' ? 'Metro strike — service unavailable' : `${spec.label} unavailable today`;
      return {
        mode: spec.id,
        timeMin: round1(time),
        cost: round2(cost),
        co2Kg: round3(co2),
        blocked: true,
        notes: [note],
      };
    }

    // Flight and ship only make sense for long distances.
    if ((spec.id === 'flight' || spec.id === 'ship') && oneWayKm < 80) {
      const note =
        spec.id === 'flight'
          ? 'Flight not practical for this distance'
          : 'Ship not practical for this distance';
      return {
        mode: spec.id,
        timeMin: round1(time),
        cost: round2(cost),
        co2Kg: round3(co2),
        blocked: true,
        notes: [note],
      };
    }

    if (spec.isActive) {
      if (weather.rainProb >= thresholds.rainBlockProb) {
        blocked = true;
        notes.push(`Rain ${weather.rainProb}% — unsafe to walk or cycle`);
      }
      if (weather.aqi != null && weather.aqi >= thresholds.aqiBlock) {
        blocked = true;
        notes.push(`AQI ${weather.aqi} — unhealthy to breathe hard`);
      }
      if (weather.tempMax != null && weather.tempMax >= thresholds.heatBlockC) {
        blocked = true;
        notes.push(`Heat ${weather.tempMax}°C — heat risk`);
      }
      if (weather.tempMax != null && weather.tempMax <= 5) {
        blocked = true;
        notes.push(`Cold ${weather.tempMax}°C — icy risk`);
      }
      if (!blocked) {
        if (weather.rainProb >= 25) {
          time *= 1.15;
          notes.push('Damp roads +15% time');
        }
        if (weather.aqi != null && weather.aqi >= 100) {
          time *= 1.08;
          notes.push('Poor air +8% time');
        }
      }
    } else if (spec.isRoad) {
      if (weather.rainProb >= 60) {
        time *= 1.25;
        notes.push('Heavy rain +25% road time');
      } else if (weather.rainProb >= 30) {
        time *= 1.12;
        notes.push('Rain +12% road time');
      }
    }

    return {
      mode: spec.id,
      timeMin: round1(time),
      cost: round2(cost),
      co2Kg: round3(co2),
      blocked,
      notes,
    };
  });

  // Vehicles must never take longer than walking or cycling.
  const activeRow = rows.find((r) => r.mode === 'active');
  if (activeRow) {
    const limit = activeRow.timeMin;
    for (const row of rows) {
      if (row.mode === 'active' || row.blocked) continue;
      if (row.timeMin >= limit) {
        row.timeMin = round1(Math.max(1, limit - 1));
      }
    }
  }

  return rows;
}
