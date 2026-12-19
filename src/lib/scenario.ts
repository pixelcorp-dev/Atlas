import type { DayWeather, ModeId, Scenario } from './types';

export function applyScenario(days: DayWeather[], scenario: Scenario): DayWeather[] {
  switch (scenario) {
    case 'rainstorm':
      return days.map((d) => ({ ...d, rainProb: 85, weatherCode: 63 }));
    case 'aqi':
      return days.map((d) => ({ ...d, aqi: 185 }));
    case 'heat':
      return days.map((d) => ({ ...d, tempMax: 41 }));
    case 'live':
    case 'strike':
      return days;
  }
}

export function scenarioBlockedModes(scenario: Scenario, weekday: number): ModeId[] {
  return scenario === 'strike' && weekday === 2 ? ['metro'] : [];
}
