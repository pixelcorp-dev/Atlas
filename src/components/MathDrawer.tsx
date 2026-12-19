import { formatCurrency, formatDuration, formatKg } from '../lib/format';
import { MODES, baseCost, baseTimeMin } from '../lib/modes';
import type { FrontierPoint, SolveResult } from '../lib/solver';
import type { Corridor, WeatherThresholds } from '../lib/types';

interface Props {
  result: SolveResult;
  plan: FrontierPoint | null;
  corridor: Corridor;
  thresholds: WeatherThresholds;
}

export default function MathDrawer({ result, corridor, thresholds }: Props) {
  return (
    <details className="fold math-fold">
      <summary>Inspect the solver math</summary>
      <div className="fold__body">
        <div className="telemetry">
          <div className="tile">
            <strong>{result.evaluated.toLocaleString('en-IN')}</strong>
            <span>schedules evaluated</span>
          </div>
          <div className="tile">
            <strong>{result.feasibleCount.toLocaleString('en-IN')}</strong>
            <span>feasible</span>
          </div>
          <div className="tile">
            <strong>{result.frontier.length}</strong>
            <span>on frontier</span>
          </div>
          <div className="tile">
            <strong>{result.elapsedMs.toFixed(1)} ms</strong>
            <span>solve time</span>
          </div>
        </div>

        {result.fastestFeasible && (
          <p className="math-line">
            Fastest feasible week: {formatDuration(result.fastestFeasible.timeMin)} ·{' '}
            {formatCurrency(result.fastestFeasible.cost)} ·{' '}
            {formatKg(result.fastestFeasible.co2Kg)} — time cap {result.maxAllowedTime} min
          </p>
        )}

        <h3 className="math-subhead">Base day cells · {corridor.oneWayKm} km each way</h3>
        <ul className="factors">
          {MODES.map((mode) => (
            <li key={mode.id}>
              <div className="factors__head">
                <span aria-hidden="true">{mode.icon}</span> <strong>{mode.label}</strong>
              </div>
              <div className="factors__nums mono">
                {(Math.round(baseTimeMin(mode.id, corridor.oneWayKm, corridor.roadSpeedKmh) * 10) /
                  10
                ).toFixed(1)}{' '}
                min · {formatCurrency(baseCost(mode.id, corridor.oneWayKm))} · CO₂{' '}
                {(mode.co2KgPerPassengerKm * 1000).toFixed(1)} g/pass-km
              </div>
              <div className="factors__note">{mode.fareNote}</div>
            </li>
          ))}
        </ul>

        <h3 className="math-subhead">Rules in force</h3>
        <ul className="rules">
          <li>Objective: lowest weekly CO₂, then lowest cost, then lowest time.</li>
          <li>Budget cap: weekly cost stays within the weekly budget slider.</li>
          <li>Time cap: fastest feasible week + extra weekly minutes.</li>
          <li>Flexible day rule: only modes within 8 min of that day's fastest available mode.</li>
          <li>
            Active travel blocks when rain ≥ {thresholds.rainBlockProb}%, AQI ≥{' '}
            {thresholds.aqiBlock}, or heat ≥ {thresholds.heatBlockC}°C.
          </li>
          <li>
            Road rain penalties: 30% rain adds 12% time; 60% rain adds 25% time. Metro is
            unaffected by weather.
          </li>
          <li>Weather rules are design defaults, not official safety limits.</li>
          <li>
            Emission factors are DEFRA 2026 UK proxies (average factors; marginal transit savings
            may be larger).
          </li>
          <li>Data by Open-Meteo, CC BY 4.0.</li>
        </ul>
      </div>
    </details>
  );
}
