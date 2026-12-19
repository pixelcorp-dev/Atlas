import { round1, round2, round3, type ModeDayCell } from './dayTable';
import type { FrontierPoint } from './solver';

export interface BaselineTotals {
  timeMin: number;
  cost: number;
  co2Kg: number;
}

export interface SavingsSummary {
  co2CutPct: number;
  costSaved: number;
  costCutPct: number;
  timeDeltaPerDay: number;
}

export function computeCabBaseline(dayTables: ModeDayCell[][]): BaselineTotals {
  let timeMin = 0;
  let cost = 0;
  let co2Kg = 0;
  for (const cells of dayTables) {
    const cab = cells.find((cell) => cell.mode === 'cab');
    if (!cab) continue;
    timeMin += cab.timeMin;
    cost += cab.cost;
    co2Kg += cab.co2Kg;
  }
  return { timeMin: round1(timeMin), cost: round2(cost), co2Kg: round3(co2Kg) };
}

export function summarizeSavings(plan: FrontierPoint, baseline: BaselineTotals): SavingsSummary {
  return {
    co2CutPct:
      baseline.co2Kg > 0 ? Math.round((1 - plan.co2Kg / baseline.co2Kg) * 100) : 0,
    costSaved: baseline.cost > 0 ? round2(baseline.cost - plan.cost) : 0,
    costCutPct: baseline.cost > 0 ? Math.round((1 - plan.cost / baseline.cost) * 100) : 0,
    timeDeltaPerDay: round1((plan.timeMin - baseline.timeMin) / 5),
  };
}
