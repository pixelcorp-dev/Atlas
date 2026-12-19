import { useEffect, useRef, useState } from 'react';
import { formatCurrency, formatDuration, formatKg } from '../lib/format';
import { MODE_BY_ID } from '../lib/modes';
import type { FrontierPoint } from '../lib/solver';

interface Props {
  frontier: FrontierPoint[];
  best: FrontierPoint | null;
  plan: FrontierPoint | null;
  maxAllowedTime?: number | null;
  onAdopt(point: FrontierPoint): void;
}

const LOW_COST = [28, 109, 245];
const HIGH_COST = [216, 38, 44];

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

/** Measures the chart wrapper so the viewBox always matches real pixels and text stays legible on any screen. */
function useChartWidth() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(640);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width;
      if (next && next > 0) setWidth(Math.round(next));
    });
    observer.observe(node);
    setWidth(Math.round(node.getBoundingClientRect().width) || 640);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

export default function ParetoChart({ frontier, best, plan, maxAllowedTime, onAdopt }: Props) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const { ref: wrapRef, width } = useChartWidth();

  const W = Math.max(260, width);
  const H = W < 430 ? 286 : W < 580 ? 312 : 340;
  const PAD = {
    left: W < 430 ? 40 : 54,
    right: W < 430 ? 12 : 20,
    top: 24,
    bottom: 46,
  };
  const INNER_W = W - PAD.left - PAD.right;
  const INNER_H = H - PAD.top - PAD.bottom;
  const INSET = 10;

  const times = frontier.map((p) => p.timeMin);
  const co2s = frontier.map((p) => p.co2Kg);
  const costs = frontier.map((p) => p.cost);
  const minT = frontier.length ? Math.min(...times) : 0;
  const maxT = frontier.length ? Math.max(...times) : 1;
  const cap =
    maxAllowedTime != null && maxAllowedTime > maxT ? maxAllowedTime : maxT;
  const showCap = frontier.length > 0 && cap > maxT + 1e-9;
  const minC = frontier.length ? Math.min(...co2s) : 0;
  const maxC = frontier.length ? Math.max(...co2s) : 1;
  const minCost = frontier.length ? Math.min(...costs) : 0;
  const maxCost = frontier.length ? Math.max(...costs) : 1;
  const spanT = cap - minT || 1;
  const spanC = maxC - minC || 1;

  const xOf = (t: number) =>
    cap === minT
      ? PAD.left + INNER_W / 2
      : PAD.left + INSET + ((t - minT) / spanT) * (INNER_W - INSET * 2);
  const yOf = (c: number) =>
    maxC === minC
      ? PAD.top + INNER_H / 2
      : PAD.top + INNER_H - INSET - ((c - minC) / spanC) * (INNER_H - INSET * 2);
  const colorOf = (cost: number) =>
    costColor(maxCost === minCost ? 0 : (cost - minCost) / (maxCost - minCost));

  const xTicks = [0, 1, 2, 3].map((k) => {
    const value = cap === minT ? minT : minT + (spanT * k) / 3;
    return { value, x: xOf(value) };
  });
  const yTicks = [0, 1, 2, 3].map((k) => {
    const value = maxC === minC ? minC : minC + (spanC * k) / 3;
    return { value, y: yOf(value) };
  });

  const bestPoint = best ? frontier.find((p) => samePoint(p, best)) : undefined;
  const hoverPoint = hoverIndex != null ? frontier[hoverIndex] : undefined;

  const frontierLine = [...frontier]
    .sort((a, b) => a.timeMin - b.timeMin)
    .map((p) => `${xOf(p.timeMin)},${yOf(p.co2Kg)}`)
    .join(' ');

  const minTime = frontier.length ? Math.min(...times) : 0;
  const maxTime = frontier.length ? Math.max(...times) : 0;
  const minCo2 = frontier.length ? Math.min(...co2s) : 0;
  const maxCo2 = frontier.length ? Math.max(...co2s) : 0;

  return (
    <section className="chart" aria-labelledby="chart-heading">
      <div className="section-head">
        <span className="section-head__num">03</span>
        <h2 id="chart-heading">Time vs CO2 frontier</h2>
      </div>
      <p className="chart__caption">
        Each dot is one possible week. Click a dot to adopt it. Color shows weekly cost (blue = low, red = high).
      </p>

      {frontier.length === 0 ? (
        <div className="chart-empty">
          No feasible week to plot. Raise the budget or clear the scenario.
        </div>
      ) : (
        <>
          <div className="chart__frame">
            <div className="chart__svg-wrap" ref={wrapRef}>
              <svg
                className="chart__svg"
                viewBox={`0 0 ${W} ${H}`}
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
                      stroke="var(--grid)"
                      strokeWidth={1}
                    />
                    <text
                      x={tick.x}
                      y={PAD.top + INNER_H + 17}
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
                      stroke="var(--grid)"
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
                  stroke="var(--ink)"
                  strokeWidth={1}
                />
                <line
                  x1={PAD.left}
                  y1={PAD.top}
                  x2={PAD.left}
                  y2={PAD.top + INNER_H}
                  stroke="var(--ink)"
                  strokeWidth={1}
                />

                <text x={PAD.left} y={14} textAnchor="start" className="chart__axis-title">
                  Weekly CO₂ (kg)
                </text>
                <text
                  x={PAD.left + INNER_W / 2}
                  y={H - 7}
                  textAnchor="middle"
                  className="chart__axis-title"
                >
                  Weekly time (min)
                </text>

                {frontier.length > 1 && (
                  <polyline
                    points={frontierLine}
                    fill="none"
                    stroke="var(--red)"
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    opacity={0.85}
                  />
                )}

                {showCap && (
                  <g>
                    <line
                      x1={xOf(cap)}
                      y1={PAD.top}
                      x2={xOf(cap)}
                      y2={PAD.top + INNER_H}
                      stroke="var(--blue)"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      opacity={0.6}
                    />
                    <text
                      x={xOf(cap) - 5}
                      y={PAD.top - 8}
                      textAnchor="end"
                      className="chart__cap-label"
                    >
                      Time cap {Math.round(cap)}
                    </text>
                  </g>
                )}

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
                      <circle cx={x} cy={y} r={16} fill="transparent" />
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
                        <circle
                          cx={x}
                          cy={y}
                          r={13}
                          fill="none"
                          stroke="var(--yellow)"
                          strokeWidth={3}
                        />
                      )}
                      {isPlan && !isBest && (
                        <circle
                          cx={x}
                          cy={y}
                          r={11}
                          fill="none"
                          stroke="var(--ink)"
                          strokeWidth={1.5}
                        />
                      )}
                      {isPlan && isBest && (
                        <circle
                          cx={x}
                          cy={y}
                          r={14}
                          fill="none"
                          stroke="var(--ink)"
                          strokeWidth={1.2}
                        />
                      )}
                      <circle
                        className="pareto-dot__core"
                        cx={x}
                        cy={y}
                        r={isBest ? 8 : 6}
                        fill={colorOf(point.cost)}
                        stroke="var(--ink)"
                        strokeWidth={1.5}
                      />
                    </g>
                  );
                })}

                {bestPoint && (() => {
                  const bx = xOf(bestPoint.timeMin);
                  const by = yOf(bestPoint.co2Kg);
                  const anchor =
                    bx > W - PAD.right - 34 ? 'end' : bx < PAD.left + 34 ? 'start' : 'middle';
                  const lx = clamp(bx, PAD.left + 16, W - PAD.right - 16);
                  const ly =
                    by - 17 < PAD.top + 2 ? Math.min(by + 24, H - 12) : by - 17;
                  return (
                    <text x={lx} y={ly} textAnchor={anchor} className="chart__best-label">
                      Best
                    </text>
                  );
                })()}

                {hoverPoint && (
                  <g pointerEvents="none">
                    {(() => {
                      const px = xOf(hoverPoint.timeMin);
                      const py = yOf(hoverPoint.co2Kg);
                      const boxW = W < 430 ? 170 : 196;
                      const boxH = 62;
                      const tx = clamp(px - boxW / 2, 4, Math.max(4, W - boxW - 4));
                      const ty =
                        py - boxH - 18 < 4
                          ? Math.min(py + 20, H - boxH - 4)
                          : py - boxH - 18;
                      return (
                        <>
                          <rect
                            x={tx}
                            y={ty}
                            width={boxW}
                            height={boxH}
                            rx={8}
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
          </div>

          <p className="chart__stats">
            {frontier.length} plans · time {Math.round(minTime)}–{Math.round(maxTime)} min · CO₂ {minCo2.toFixed(2)}–{maxCo2.toFixed(2)} kg · best saves{' '}
            {(maxCo2 - minCo2).toFixed(2)} kg
          </p>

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
            <span className="legend-item">
              <i className="legend-swatch legend-swatch--line" />
              Frontier
            </span>
            {showCap && (
              <span className="legend-item">
                <i className="legend-swatch legend-swatch--cap" />
                Time cap
              </span>
            )}
          </div>
        </>
      )}
    </section>
  );
}
