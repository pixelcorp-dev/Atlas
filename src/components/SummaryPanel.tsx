import { useEffect, useRef, useState } from 'react';
import LaserFlow from './LaserFlow';
import CountUp from './CountUp';
import SplitFlapText from './SplitFlapText';
import { formatCurrency, formatDuration, formatKg, formatSignedMinutes } from '../lib/format';
import { summarizeSavings, type BaselineTotals } from '../lib/summary';
import type { FrontierPoint, SolveResult } from '../lib/solver';
import type { Scenario, WeatherThresholds } from '../lib/types';

interface Props {
  plan: FrontierPoint | null;
  result: SolveResult;
  baseline: BaselineTotals;
  adopted: boolean;
  onResetAdopted(): void;
  budget: number;
  extraMinutes: number;
  thresholds: WeatherThresholds;
  scenario: Scenario;
  onBudgetChange(value: number): void;
  onExtraChange(value: number): void;
  onThresholdsChange(value: WeatherThresholds): void;
  onScenarioChange(value: Scenario): void;
}

const SCENARIOS: { value: Scenario; label: string }[] = [
  { value: 'rainstorm', label: '🌧 Rainstorm' },
  { value: 'aqi', label: '🌫 AQI spike' },
  { value: 'strike', label: '🚇 Metro strike' },
  { value: 'heat', label: '🔥 Heatwave' },
];

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(REDUCED_MOTION).matches,
  );
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function boardTime(min: number): string {
  const total = Math.max(0, Math.round(min));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}H${String(m).padStart(2, '0')}M`;
}

export default function SummaryPanel({
  plan,
  result,
  baseline,
  adopted,
  onResetAdopted,
  budget,
  extraMinutes,
  thresholds,
  scenario,
  onBudgetChange,
  onExtraChange,
  onThresholdsChange,
  onScenarioChange,
}: Props) {
  const savings = plan ? summarizeSavings(plan, baseline) : null;
  const reducedMotion = usePrefersReducedMotion();
  const countDuration = reducedMotion ? 0 : 0.7;
  const boardRef = useRef<HTMLDivElement>(null);

  return (
    <section className="summary" aria-labelledby="summary-heading">
      <div className="section-head">
        <span className="section-head__num">02</span>
        <h2 id="summary-heading">Your week</h2>
      </div>

      {plan && savings ? (
        <>
          <div style={{ position: 'relative', height: 200, overflow: 'visible' }}>
            <LaserFlow
              surfaceRef={boardRef}
              beamPosition={0.5}
              color="#ffd23f"
              intensity={1.6}
              flare={1.4}
              spread={1.3}
              spill={1}
              fog={0.25}
              dust={1.4}
              theme="dark"
              style={{ position: 'absolute', inset: 0 }}
            />
            <div ref={boardRef} className="summary__board" style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
            <span className="summary__board-label">Weekly travel time</span>
            <SplitFlapText
              text={boardTime(plan.timeMin)}
              charset="alphanumeric"
              tileColor="#111111"
              textColor="#ffd23f"
              fontSize="clamp(26px, 5vw, 44px)"
              gap="0.09em"
              tileRadius={2}
              glare={0.12}
              depth={0.4}
              flipDuration={0.11}
              stagger={0.045}
              intro={false}
              align="center"
              className="summary__flap"
            />
            </div>
          </div>

          <p className="summary__totals">
            Your week: {formatDuration(plan.timeMin)} · {formatCurrency(plan.cost)} ·{' '}
            {formatKg(plan.co2Kg)}
          </p>

          {adopted && (
            <div className="adopted" role="status">
              <span>Adopted from frontier</span>
              <button type="button" className="link-button" onClick={onResetAdopted}>
                Back to best
              </button>
            </div>
          )}

          <div className="savings" aria-label="Savings against solo cab every day">
            <div className="saving saving--lead" aria-label={`CO2 cut ${savings.co2CutPct}%`}>
              <span className="saving__label">CO2 cut</span>
              <strong className="saving__value">
                <CountUp
                  to={savings.co2CutPct}
                  suffix="%"
                  duration={countDuration}
                  trigger="load"
                />
              </strong>
            </div>
            <div
              className="saving"
              aria-label={`Money saved ${formatCurrency(savings.costSaved)} per week`}
            >
              <span className="saving__label">Money saved</span>
              <strong className="saving__value">
                <CountUp
                  to={Math.round(savings.costSaved)}
                  prefix="₹"
                  separator=","
                  suffix="/wk"
                  duration={countDuration}
                  trigger="load"
                />
              </strong>
            </div>
            <div
              className="saving"
              aria-label={`Time vs cab ${formatSignedMinutes(savings.timeDeltaPerDay)} per day`}
            >
              <span className="saving__label">Time vs cab</span>
              <strong className="saving__value">
                <CountUp
                  to={Math.abs(Math.round(savings.timeDeltaPerDay))}
                  prefix={savings.timeDeltaPerDay >= 0 ? '+' : '−'}
                  suffix=" min/day"
                  duration={countDuration}
                  trigger="load"
                />
              </strong>
            </div>
          </div>

        </>
      ) : (
        <div className="warning-box" role="alert">
          <p>{result.infeasibleReason}</p>
          <p>Try a higher budget or press Live weather.</p>
        </div>
      )}

      <div className="control-block">
        <span className="eyebrow">Your limits</span>
        <div className="slider-row">
          <div className="slider-row__head">
            <label htmlFor="budget-slider">Weekly budget</label>
            <output htmlFor="budget-slider" className="mono">
              {formatCurrency(budget)}
            </output>
          </div>
          <input
            id="budget-slider"
            type="range"
            min={300}
            max={6000}
            step={50}
            value={budget}
            onChange={(event) => onBudgetChange(Number(event.target.value))}
          />
        </div>
        <div className="slider-row">
          <div className="slider-row__head">
            <label htmlFor="extra-slider">Extra weekly time</label>
            <output htmlFor="extra-slider" className="mono">
              +{extraMinutes} min
            </output>
          </div>
          <input
            id="extra-slider"
            type="range"
            min={0}
            max={240}
            step={5}
            value={extraMinutes}
            onChange={(event) => onExtraChange(Number(event.target.value))}
          />
        </div>
      </div>

      <details className="fold">
        <summary>Advanced options</summary>
        <div className="fold__body">
          <div className="control-block">
            <span className="eyebrow">Stress-test the week</span>
            <div className="scenarios">
          {SCENARIOS.map((item) => (
            <button
              key={item.value}
              type="button"
              className="scenario-btn"
              aria-pressed={scenario === item.value}
              onClick={() => onScenarioChange(item.value)}
            >
              {item.label}
            </button>
          ))}
          {scenario !== 'live' && (
            <button
              type="button"
              className="scenario-btn scenario-btn--live"
              onClick={() => onScenarioChange('live')}
            >
              ↺ Live weather
            </button>
          )}
        </div>
      </div>

      <details className="fold">
        <summary>Weather rules (design defaults)</summary>
        <div className="fold__body">
          <div className="slider-row">
            <div className="slider-row__head">
              <label htmlFor="rain-block">Rain block</label>
              <output htmlFor="rain-block" className="mono">
                {thresholds.rainBlockProb}%
              </output>
            </div>
            <input
              id="rain-block"
              type="range"
              min={20}
              max={80}
              step={5}
              value={thresholds.rainBlockProb}
              onChange={(event) =>
                onThresholdsChange({ ...thresholds, rainBlockProb: Number(event.target.value) })
              }
            />
          </div>
          <div className="slider-row">
            <div className="slider-row__head">
              <label htmlFor="aqi-block">AQI block</label>
              <output htmlFor="aqi-block" className="mono">
                {thresholds.aqiBlock}
              </output>
            </div>
            <input
              id="aqi-block"
              type="range"
              min={100}
              max={250}
              step={10}
              value={thresholds.aqiBlock}
              onChange={(event) =>
                onThresholdsChange({ ...thresholds, aqiBlock: Number(event.target.value) })
              }
            />
          </div>
          <div className="slider-row">
            <div className="slider-row__head">
              <label htmlFor="heat-block">Heat block</label>
              <output htmlFor="heat-block" className="mono">
                {thresholds.heatBlockC}°C
              </output>
            </div>
            <input
              id="heat-block"
              type="range"
              min={30}
              max={45}
              step={1}
              value={thresholds.heatBlockC}
              onChange={(event) =>
                onThresholdsChange({ ...thresholds, heatBlockC: Number(event.target.value) })
              }
            />
          </div>
          <p className="fold__footnote">
            Defaults follow EPA AQI and NWS heat guidance. These are design rules, not official
            safety limits.
          </p>
        </div>
      </details>
        </div>
      </details>
    </section>
  );
}
