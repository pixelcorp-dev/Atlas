import { useEffect, useState } from 'react';
import { formatCurrency, formatDuration, formatKg } from '../lib/format';
import { MODE_BY_ID } from '../lib/modes';
import type { FrontierPoint } from '../lib/solver';

interface Props {
  frontier: FrontierPoint[];
  best: FrontierPoint | null;
  plan: FrontierPoint | null;
  onAdopt(point: FrontierPoint): void;
}

const COMPACT_QUERY = '(max-width: 600px)';
const LOW_COST = [14, 107, 69];
const HIGH_COST = [217, 119, 6];

function costColor(t: number): string {
  const c = LOW_COST.map((low, i) => Math.round(low + (HIGH_COST[i] - low) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function samePoint(a: FrontierPoint, b: FrontierPoint): boolean {
  return (
    a.timeMin === b.timeMin &&
    a.cost === b.cost &&
    a.co2Kg === b.co2Kg &&
    a.modes.join(',') === b.modes.join(',')
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function useCompactChart(): boolean {
  const [compact, setCompact] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(COMPACT_QUERY).matches,
  );
  useEffect(() => {
    const query = window.matchMedia(COMPACT_QUERY);
    const onChange = () => setCompact(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return compact;
}

export default function ParetoChart({ frontier, best, plan, onAdopt }: Props) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const compact = useCompactChart();
  const VIEW_W = compact ? 380 : 640;
  const VIEW_H = compact ? 300 : 320;
  const PAD = compact
    ? { left: 42, right: 14, top: 22, bottom: 46 }
    : { left: 56, right: 20, top: 20, bottom: 48 };
  const INNER_W = VIEW_W - PAD.left - PAD.right;
  const INNER_H = VIEW_H - PAD.top - PAD.bottom;
  const INSET = 10;

  const times = frontier.map((p) => p.timeMin);
  const co2s = frontier.map((p) => p.co2Kg);
  const costs = frontier.map((p) => p.cost);
  const minT = frontier.length ? Math.min(...times) : 0;
  const maxT = frontier.length ? Math.max(...times) : 1;
  const minC = frontier.length ? Math.min(...co2s) : 0;
  const maxC = frontier.length ? Math.max(...co2s) : 1;
  const minCost = frontier.length ? Math.min(...costs) : 0;
  const maxCost = frontier.length ? Math.max(...costs) : 1;
  const spanT = maxT - minT || 1;
  const spanC = maxC - minC || 1;

  const xOf = (t: number) =>
    maxT === minT
      ? PAD.left + INNER_W / 2
      : PAD.left + INSET + ((t - minT) / spanT) * (INNER_W - INSET * 2);
  const yOf = (c: number) =>
    maxC === minC
      ? PAD.top + INNER_H / 2
      : PAD.top + INNER_H - INSET - ((c - minC) / spanC) * (INNER_H - INSET * 2);
  const colorOf = (cost: number) =>
    costColor(maxCost === minCost ? 0 : (cost - minCost) / (maxCost - minCost));

  const xTicks = [0, 1, 2, 3].map((k) => {
    const value = maxT === minT ? minT : minT + (spanT * k) / 3;
    return { value, x: xOf(value) };
  });
  const yTicks = [0, 1, 2, 3].map((k) => {
    const value = maxC === minC ? minC : minC + (spanC * k) / 3;
    return { value, y: yOf(value) };
  });

  const bestPoint = best ? frontier.find((p) => samePoint(p, best)) : undefined;
  const hoverPoint = hoverIndex != null ? frontier[hoverIndex] : undefined;

  return (
    <section className="chart" aria-labelledby="chart-heading">
      <div className="section-head">
        <span className="section-head__num">03</span>
        <h2 id="chart-heading">Time vs CO2 frontier</h2>
      </div>
      <p className="chart__caption">
        Each dot is a non-dominated week. Colour shows weekly cost (green = low, amber = high).
        Click a dot to adopt it.
      </p>

      {frontier.length === 0 ? (
        <div className="chart-empty">
          No feasible week to plot. Raise the budget or clear the scenario.
        </div>
      ) : (
        <>
          <div className="chart__frame">
            <svg
              className="chart__svg"
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              role="group"
              aria-label="Pareto frontier chart of weekly time and carbon"
            >
              {xTicks.map((tick, i) => (
                <g key={`x-${i}`}>
                  <line
                    x1={tick.x}
                    y1={PAD.top}
                    x2={tick.x}
                    y2={PAD.top + INNER_H}
                    stroke="var(--line)"
                    strokeWidth={1}
                  />
                  <text
                    x={tick.x}
                    y={PAD.top + INNER_H + 18}
                    textAnchor="middle"
                    className="chart__tick"
                  >
                    {Math.round(tick.value)} min
                  </text>
                </g>
              ))}

              {yTicks.map((tick, i) => (
                <g key={`y-${i}`}>
                  <line
                    x1={PAD.left}
                    y1={tick.y}
                    x2={PAD.left + INNER_W}
                    y2={tick.y}
                    stroke="var(--line)"
                    strokeWidth={1}
                  />
                  <text
                    x={PAD.left - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    className="chart__tick"
                  >
                    {tick.value.toFixed(1)}
                  </text>
                </g>
              ))}

              <line
                x1={PAD.left}
                y1={PAD.top + INNER_H}
                x2={PAD.left + INNER_W}
                y2={PAD.top + INNER_H}
                stroke="var(--line-strong)"
                strokeWidth={1}
              />
              <line
                x1={PAD.left}
                y1={PAD.top}
                x2={PAD.left}
                y2={PAD.top + INNER_H}
                stroke="var(--line-strong)"
                strokeWidth={1}
              />

              <text x={PAD.left} y={13} textAnchor="start" className="chart__axis-title">
                Weekly CO₂ (kg)
              </text>
              <text
                x={PAD.left + INNER_W / 2}
                y={VIEW_H - 8}
                textAnchor="middle"
                className="chart__axis-title"
              >
                Weekly time (min)
              </text>

              {frontier.map((point, i) => {
                const x = xOf(point.timeMin);
                const y = yOf(point.co2Kg);
                const isBest = best ? samePoint(point, best) : false;
                const isPlan = plan ? samePoint(point, plan) : false;
                return (
                  <g
                    key={`${point.timeMin}-${point.cost}-${point.co2Kg}-${i}`}
                    className={`pareto-dot${isBest ? ' pareto-dot--best' : ''}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`Adopt plan: ${formatDuration(point.timeMin)}, ${formatCurrency(point.cost)}, ${formatKg(point.co2Kg)} CO₂`}
                    aria-pressed={isPlan}
                    onClick={() => onAdopt(point)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onAdopt(point);
                      }
                    }}
                    onMouseEnter={() => setHoverIndex(i)}
                    onMouseLeave={() => setHoverIndex(null)}
                    onFocus={() => setHoverIndex(i)}
                    onBlur={() => setHoverIndex(null)}
                  >
                    <circle cx={x} cy={y} r={compact ? 18 : 16} fill="transparent" />
                    <circle
                      className="pareto-dot__halo"
                      cx={x}
                      cy={y}
                      r={isPlan ? 13 : 11}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={1.5}
                    />
                    {isBest && (
                      <circle cx={x} cy={y} r={10} fill="none" stroke="var(--green)" strokeWidth={1.5} />
                    )}
                    {isPlan && !isBest && (
                      <circle cx={x} cy={y} r={11} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
                    )}
                    {isPlan && isBest && (
                      <circle cx={x} cy={y} r={14} fill="none" stroke="var(--ink)" strokeWidth={1.2} />
                    )}
                    <circle
                      className="pareto-dot__core"
                      cx={x}
                      cy={y}
                      r={isBest ? 6.5 : 5}
                      fill={colorOf(point.cost)}
                      stroke="var(--surface)"
                      strokeWidth={1.2}
                    />
                  </g>
                );
              })}

              {bestPoint && (
                <text
                  x={clamp(xOf(bestPoint.timeMin), PAD.left + 18, VIEW_W - PAD.right - 18)}
                  y={clamp(yOf(bestPoint.co2Kg) - 17, PAD.top + 11, VIEW_H)}
                  textAnchor="middle"
                  className="chart__best-label"
                >
                  Best
                </text>
              )}

              {hoverPoint && (
                <g pointerEvents="none">
                  {(() => {
                    const px = xOf(hoverPoint.timeMin);
                    const py = yOf(hoverPoint.co2Kg);
                    const boxW = compact ? 176 : 196;
                    const boxH = 62;
                    const tx = clamp(px - boxW / 2, PAD.left, VIEW_W - PAD.right - boxW);
                    const ty = py - boxH - 18 < 4 ? py + 20 : py - boxH - 18;
                    return (
                      <>
                        <rect
                          x={tx}
                          y={ty}
                          width={boxW}
                          height={boxH}
                          rx={2}
                          fill="var(--ink)"
                        />
                        <text x={tx + 10} y={ty + 19} className="chart__tip-main">
                          {formatDuration(hoverPoint.timeMin)} · {formatCurrency(hoverPoint.cost)}
                        </text>
                        <text x={tx + 10} y={ty + 35} className="chart__tip-sub">
                          {formatKg(hoverPoint.co2Kg)} CO₂ ·{' '}
                          {hoverPoint.modes.map((m) => MODE_BY_ID[m].icon).join(' ')}
                        </text>
                        <text x={tx + 10} y={ty + 51} className="chart__tip-sub">
                          Click to adopt
                        </text>
                      </>
                    );
                  })()}
                </g>
              )}
            </svg>
          </div>

          <div className="chart__legend" aria-hidden="true">
            <span className="legend-item">
              <i className="legend-swatch legend-swatch--low" />
              Low cost
            </span>
            <span className="legend-item">
              <i className="legend-swatch legend-swatch--high" />
              High cost
            </span>
            <span className="legend-item">
              <i className="legend-swatch legend-swatch--ring" />
              Best
            </span>
          </div>
        </>
      )}
    </section>
  );
}
