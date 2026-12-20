import { formatCurrency, formatDuration, formatKg, formatKm } from '../lib/format';
import { MODE_BY_ID } from '../lib/modes';
import type { Recommendation } from '../lib/types';

type RouteStatus = 'idle' | 'loading' | 'ready' | 'error';

interface Props {
  recommendation: Recommendation | null;
  status: RouteStatus;
  hasDestination: boolean;
  onShowImpact?: () => void;
}

export default function RecommendationCard({
  recommendation,
  status,
  hasDestination,
  onShowImpact,
}: Props) {
  if (!hasDestination) {
    return (
      <div className="best-option card">
        <p>Set a destination on the map to see today&apos;s best option.</p>
      </div>
    );
  }

  if (status === 'loading') {
    return (
      <div className="best-option card">
        <p>Finding the best real route for today…</p>
      </div>
    );
  }

  if (status === 'error' || status === 'idle' || recommendation == null) {
    return (
      <div className="best-option card">
        <p>No verified route and fare data for this trip.</p>
      </div>
    );
  }

  const { best } = recommendation;
  const meta = MODE_BY_ID[best.mode];
  const isActive = best.mode === 'walk' || best.mode === 'cycle';
  const quote = best.fareQuote;
  const exposure = best.exposure;
  const exposureBadge =
    exposure == null
      ? null
      : exposure.confidence === 'road-type-model' && exposure.reductionPct > 0
        ? `${exposure.extraMin >= 0 ? '+' : '−'}${Math.abs(exposure.extraMin)} min · −${exposure.reductionPct}% inhaled PM2.5`
        : 'Fastest active route · exposure not compared';

  return (
    <div className="best-option card">
      <p className="eyebrow">Best option today</p>
      <div className="best-option__mode">
        <span aria-hidden="true">{meta.icon}</span>
        <h3>{meta.label}</h3>
      </div>
      <p className="best-option__summary">{best.summary}</p>
      <dl className="best-option__stats">
        <div>
          <dt>Round trip</dt>
          <dd>{formatDuration(best.durationMin)}</dd>
        </div>
        <div>
          <dt>Distance</dt>
          <dd>{formatKm(best.distanceKm)}</dd>
        </div>
        <div>
          <dt>Cost</dt>
          <dd>{isActive ? 'No fare' : formatCurrency(quote?.amount ?? 0)}</dd>
        </div>
        <div>
          <dt>CO₂</dt>
          <dd>{formatKg(best.co2KgRoundTrip)}</dd>
        </div>
      </dl>
      {recommendation.savedFare == null ? (
        <p className="best-option__savings">
          Saves {formatKg(recommendation.savedCo2Kg)} CO₂ vs a solo cab
        </p>
      ) : (
        <p className="best-option__savings">
          Saves {formatKg(recommendation.savedCo2Kg)} CO₂ and{' '}
          {formatCurrency(recommendation.savedFare)} vs a solo cab
        </p>
      )}
      {exposureBadge && <p className="best-option__exposure">{exposureBadge}</p>}
      {!isActive && quote && (
        <a className="attribution" href={quote.sourceUrl} target="_blank" rel="noreferrer">
          {quote.operator} · verified {quote.verifiedOn}
        </a>
      )}
      {onShowImpact && (
        <button type="button" className="btn btn--secondary" onClick={onShowImpact}>
          See CO₂ impact
        </button>
      )}
    </div>
  );
}
