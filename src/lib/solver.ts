import { CRUNCH_SLACK_MIN, DEFAULT_THRESHOLDS, MODE_IDS } from './modes';
import { buildDayTable, round1, round2, round3, type ModeDayCell } from './dayTable';
import type { Corridor, DayInput, ModeId, WeatherThresholds } from './types';

export interface FrontierPoint {
  timeMin: number;
  cost: number;
  co2Kg: number;
  modes: ModeId[];
}

export interface SolveOptions {
  corridor: Pick<Corridor, 'oneWayKm' | 'roadSpeedKmh'>;
  days: DayInput[];
  budget: number;
  extraMinutes: number;
  thresholds?: WeatherThresholds;
  crunchSlackMin?: number;
  now?: () => number;
}

export interface SolveResult {
  evaluated: number;
  feasibleCount: number;
  frontier: FrontierPoint[];
  best: FrontierPoint | null;
  fastestFeasible: FrontierPoint | null;
  maxAllowedTime: number | null;
  infeasibleReason: string | null;
  elapsedMs: number;
  dayTables: ModeDayCell[][];
  dayFastestMin: number[];
}

export function paretoFrontier(points: FrontierPoint[]): FrontierPoint[] {
  const seen = new Set<string>();
  const unique: FrontierPoint[] = [];
  for (const point of points) {
    const key = `${point.cost.toFixed(2)}|${point.co2Kg.toFixed(3)}|${point.timeMin.toFixed(1)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(point);
  }
  const keep = unique.filter(
    (point) =>
      !unique.some(
        (other) =>
          other !== point &&
          other.cost <= point.cost &&
          other.co2Kg <= point.co2Kg &&
          other.timeMin <= point.timeMin &&
          (other.cost < point.cost || other.co2Kg < point.co2Kg || other.timeMin < point.timeMin),
      ),
  );
  return keep.sort((a, b) => a.co2Kg - b.co2Kg || a.cost - b.cost || a.timeMin - b.timeMin);
}

function isFaster(a: FrontierPoint, b: FrontierPoint): boolean {
  if (a.timeMin !== b.timeMin) return a.timeMin < b.timeMin;
  if (a.cost !== b.cost) return a.cost < b.cost;
  return a.co2Kg < b.co2Kg;
}

export function solveWeek(options: SolveOptions): SolveResult {
  const now = options.now ?? (() => performance.now());
  const start = now();
  const thresholds = options.thresholds ?? DEFAULT_THRESHOLDS;
  const crunchSlack = options.crunchSlackMin ?? CRUNCH_SLACK_MIN;

  const dayTables = options.days.map((day) =>
    buildDayTable(
      options.corridor.oneWayKm,
      options.corridor.roadSpeedKmh,
      day.weather,
      day.blockedModes,
      thresholds,
    ),
  );

  const dayFastestMin = dayTables.map((cells) =>
    cells.reduce((fast, cell) => (!cell.blocked && cell.timeMin < fast ? cell.timeMin : fast), Infinity),
  );

  const allowed = dayTables.map((cells, d) =>
    cells.map((cell) => {
      if (cell.blocked) return false;
      if (options.days[d].crunch) {
        return cell.timeMin <= dayFastestMin[d] + crunchSlack + 1e-9;
      }
      return true;
    }),
  );

  const N = MODE_IDS.length;
  const D = options.days.length;
  const total = N ** D;
  const candidates: FrontierPoint[] = [];
  let evaluated = 0;

  for (let code = 0; code < total; code++) {
    evaluated++;
    const modes: ModeId[] = [];
    let timeSum = 0;
    let costSum = 0;
    let co2Sum = 0;
    let ok = true;

    for (let d = 0; d < D; d++) {
      const idx = Math.floor(code / N ** d) % N;
      if (!allowed[d]?.[idx]) {
        ok = false;
        break;
      }
      const cell = dayTables[d][idx];
      modes.push(MODE_IDS[idx]);
      timeSum += cell.timeMin;
      costSum += cell.cost;
      co2Sum += cell.co2Kg;
    }

    if (!ok) continue;
    const cost = round2(costSum);
    if (cost > options.budget + 1e-6) continue;
    candidates.push({
      timeMin: round1(timeSum),
      cost,
      co2Kg: round3(co2Sum),
      modes,
    });
  }

  const elapsedMs = round2(now() - start);

  if (candidates.length === 0) {
    return {
      evaluated,
      feasibleCount: 0,
      frontier: [],
      best: null,
      fastestFeasible: null,
      maxAllowedTime: null,
      infeasibleReason: `No weekly plan fits a budget of ₹${Math.round(options.budget)}. Raise the budget to unlock a schedule.`,
      elapsedMs,
      dayTables,
      dayFastestMin,
    };
  }

  const fastestFeasible = candidates.reduce((fast, candidate) =>
    isFaster(candidate, fast) ? candidate : fast,
  );
  const maxAllowedTime = round1(fastestFeasible.timeMin + Math.max(0, options.extraMinutes));
  const feasible = candidates.filter((candidate) => candidate.timeMin <= maxAllowedTime + 1e-9);

  if (feasible.length === 0) {
    return {
      evaluated,
      feasibleCount: 0,
      frontier: [],
      best: null,
      fastestFeasible,
      maxAllowedTime,
      infeasibleReason: 'No weekly plan fits the time limit. Raise the extra weekly time.',
      elapsedMs,
      dayTables,
      dayFastestMin,
    };
  }

  const frontier = paretoFrontier(feasible);

  return {
    evaluated,
    feasibleCount: feasible.length,
    frontier,
    best: frontier[0] ?? null,
    fastestFeasible,
    maxAllowedTime,
    infeasibleReason: null,
    elapsedMs,
    dayTables,
    dayFastestMin,
  };
}
