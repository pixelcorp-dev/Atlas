import { formatKg } from '../lib/format';

interface Props {
  planCo2Kg: number;
  baselineCo2Kg: number;
}

export default function EmissionsCompare({ planCo2Kg, baselineCo2Kg }: Props) {
  const max = Math.max(planCo2Kg, baselineCo2Kg, 0.0001);
  const planPct = Math.max(0, Math.min(100, (planCo2Kg / max) * 100));
  const cabPct = Math.max(0, Math.min(100, (baselineCo2Kg / max) * 100));

  return (
    <div className="compare">
      <span className="eyebrow">CO₂ per week · plan vs solo cab</span>
      <div className="compare__row">
        <div className="compare__head">
          <span>Your week</span>
          <span className="mono">{formatKg(planCo2Kg)}</span>
        </div>
        <div className="compare__track">
          <span className="compare__fill compare__fill--plan" style={{ width: `${planPct}%` }} />
        </div>
      </div>
      <div className="compare__row">
        <div className="compare__head">
          <span>Solo cab, every day</span>
          <span className="mono">{formatKg(baselineCo2Kg)}</span>
        </div>
        <div className="compare__track">
          <span className="compare__fill compare__fill--cab" style={{ width: `${cabPct}%` }} />
        </div>
      </div>
    </div>
  );
}
