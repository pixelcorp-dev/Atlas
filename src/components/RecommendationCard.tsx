import { useEffect, useState } from 'react';
import { savingsText } from '../lib/copy';
import { exposureBadgeText } from '../lib/exposure';
import { formatCurrency, formatDuration, formatKg, formatKm } from '../lib/format';
import { MODE_BY_ID, MODE_IDS } from '../lib/modes';
import type { ModeOption, Recommendation } from '../lib/types';

type RouteStatus = 'idle' | 'loading' | 'ready' | 'error';

interface Props {
  recommendation: Recommendation | null;
  status: RouteStatus;
  hasDestination: boolean;
  emptyMessage?: string;
  onShowImpact?: () => void;
  onArrived?: () => void;
}

export default function RecommendationCard({
  recommendation,
  status,
  hasDestination,
  emptyMessage,
  onShowImpact,
  onArrived,
}: Props) {
  const [selectedMode, setSelectedMode] = useState<ModeOption['mode'] | null>(
    recommendation?.best.mode ?? null,
  );
  useEffect(() => {
    setSelectedMode(recommendation?.best.mode ?? null);
  }, [recommendation?.best.mode]);

  if (!hasDestination) {
    return (
      <div className="best-option card">
        <p>{emptyMessage ?? "Set a destination on the map to see today's best option."}</p>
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
        <p>{emptyMessage ?? 'No verified route and fare data for this trip.'}</p>
      </div>
    );
  }

  const { best } = recommendation;
  const meta = MODE_BY_ID[best.mode];
  const isActive = best.mode === 'walk' || best.mode === 'cycle';
  const quote = best.fareQuote;
  const exposure = best.exposure;
  const exposureBadge = exposure ? exposureBadgeText(exposure) : null;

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
          <dt>Round-trip time</dt>
          <dd>{formatDuration(best.durationMin)}</dd>
        </div>
        <div>
          <dt>Each way</dt>
          <dd>{formatKm(best.distanceKm)}</dd>
        </div>
        <div>
          <dt>Round-trip cost</dt>
          <dd>{isActive ? 'No fare' : quote ? formatCurrency(quote.amount) : 'No verified fare'}</dd>
        </div>
        <div>
          <dt>Round-trip CO₂</dt>
          <dd>{formatKg(best.co2KgRoundTrip)}</dd>
        </div>
      </dl>
      <p className="best-option__savings">
        {savingsText(recommendation.savedCo2Kg, recommendation.savedFare)}.
      </p>
      {exposureBadge && <p className="best-option__exposure">{exposureBadge}</p>}
      {!isActive && quote && (
        <a className="attribution" href={quote.sourceUrl} target="_blank" rel="noreferrer">
          {quote.operator} · verified {quote.verifiedOn}
        </a>
      )}
      {recommendation && (
        <div className="best-option__compare" style={{ marginTop: 12 }}>
          <p className="eyebrow">Compare options</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            {MODE_IDS.map((mode) => {
              const meta = MODE_BY_ID[mode];
              const opt = recommendation.options.find((o) => o.mode === mode);
              const blockedReason = recommendation.blocked.find((b) => b.mode === mode)?.reason;
              const available = !!opt;
              return (
                <button
                  key={mode}
                  type="button"
                  className={
                    selectedMode === mode && available
                      ? 'btn btn--solid'
                      : 'btn btn--secondary'
                  }
                  style={{ opacity: available ? 1 : 0.55 }}
                  title={blockedReason ?? (available ? '' : 'Not available for this trip')}
                  onClick={() => setSelectedMode(mode)}
                >
                  {meta.icon} {meta.label}
                </button>
              );
            })}
          </div>
          {(() => {
            const selected = recommendation.options.find((o) => o.mode === selectedMode);
            if (!selected) {
              const reason =
                recommendation.blocked.find((b) => b.mode === selectedMode)?.reason ??
                'Not available for this trip.';
              return <p className="best-option__summary">{reason}</p>;
            }
            const selActive = selected.mode === 'walk' || selected.mode === 'cycle';
            const selQuote = selected.fareQuote;
            const selExposure = selected.exposure;
            const selBadge = selExposure ? exposureBadgeText(selExposure) : null;
            return (
              <dl className="best-option__stats">
                <div>
                  <dt>Round-trip time</dt>
                  <dd>{formatDuration(selected.durationMin)}</dd>
                </div>
                <div>
                  <dt>Each way</dt>
                  <dd>{formatKm(selected.distanceKm)}</dd>
                </div>
                <div>
                  <dt>Round-trip cost</dt>
                  <dd>
                    {selActive
                      ? 'No fare'
                      : selQuote
                        ? formatCurrency(selQuote.amount)
                        : 'No verified fare'}
                  </dd>
                </div>
                <div>
                  <dt>Round-trip CO₂</dt>
                  <dd>{formatKg(selected.co2KgRoundTrip)}</dd>
                </div>
                {selBadge && (
                  <div>
                    <dt>Air quality</dt>
                    <dd>{selBadge}</dd>
                  </div>
                )}
                <div>
                  <dt>Summary</dt>
                  <dd>{selected.summary}</dd>
                </div>
              </dl>
            );
          })()}
        </div>
      )}
      {onShowImpact && (
        <button type="button" className="btn btn--secondary" onClick={onShowImpact}>
          See CO₂ impact
        </button>
      )}
      {onArrived && (
        <button type="button" className="btn btn--solid" onClick={onArrived}>
          I have arrived
        </button>
      )}
    </div>
  );
}
