import { formatKg } from '../lib/format';
import type { Recommendation } from '../lib/types';

interface Props {
  recommendation: Recommendation;
  open: boolean;
  onClose: () => void;
}

export default function ArrivalDialog({ recommendation, open, onClose }: Props) {
  if (!open) return null;
  const { best, baseline, savedCo2Kg } = recommendation;
  const coins = Math.max(1, Math.round(savedCo2Kg * 10));
  const bestCo2 = best.co2KgRoundTrip;
  const baselineCo2 = baseline.co2Kg;
  const max = Math.max(baselineCo2, bestCo2, 0.01);
  const baselinePct = (baselineCo2 / max) * 100;
  const bestPct = (bestCo2 / max) * 100;

  async function handleShare() {
    const text = `I reached my destination with Verdant Voyage and saved ${savedCo2Kg.toFixed(2)} kg CO2. 🌿`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#fff',
          border: '3px solid #111827',
          borderRadius: 12,
          padding: 20,
          maxWidth: 420,
          width: '90%',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginTop: 0 }}>Destination reached!</h2>
        <p>You earned {coins} green coins for choosing a cleaner commute.</p>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', height: 120, margin: '12px 0' }}>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div
              style={{
                height: `${baselinePct}%`,
                background: '#9ca3af',
                borderRadius: 6,
                minHeight: 4,
              }}
            />
            <small>Car</small>
            <div>{formatKg(baselineCo2)}</div>
          </div>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div
              style={{
                height: `${bestPct}%`,
                background: '#16a34a',
                borderRadius: 6,
                minHeight: 4,
              }}
            />
            <small>{best.mode}</small>
            <div>{formatKg(bestCo2)}</div>
          </div>
        </div>
        <p style={{ color: '#16a34a', fontWeight: 700 }}>
          CO2 saved: {formatKg(savedCo2Kg)}
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn--solid" onClick={handleShare}>
            Share
          </button>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}