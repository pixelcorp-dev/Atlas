import { savingsText } from '../lib/copy';
import { formatKm } from '../lib/format';
import { MODE_BY_ID } from '../lib/modes';
import type { Recommendation } from '../lib/types';

interface Props {
  recommendation: Recommendation;
  onClose(): void;
  isMobile: boolean;
}

export default function Co2ImpactDialog({ recommendation, onClose, isMobile }: Props) {
  const { best } = recommendation;
  const meta = MODE_BY_ID[best.mode];
  const usesOsrm = best.mode === 'walk' || best.mode === 'cycle' || best.mode === 'cab';
  const usesRoadClasses =
    best.exposure != null && best.exposure.confidence !== 'fastest-only';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="co2-dialog-title"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: isMobile ? 8 : 16,
        backdropFilter: 'blur(4px)',
      }}
      onClick={onClose}
    >
      <div
        className="co2-dialog"
        style={{
          background: 'var(--surface)',
          color: 'var(--ink)',
          border: '3px solid var(--ink)',
          borderRadius: 16,
          padding: isMobile ? 14 : 24,
          maxWidth: isMobile ? '100%' : 440,
          width: '100%',
          fontSize: isMobile ? 14 : 15,
          boxShadow: '6px 6px 0 var(--ink)',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <h2
          id="co2-dialog-title"
          style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8, lineHeight: 1.2 }}
        >
          Best option today · {formatKm(best.distanceKm)} each way
        </h2>
        <p className="co2-dialog__mode">
          <span aria-hidden="true">{meta.icon}</span> {meta.label}
        </p>
        <p>{savingsText(recommendation.savedCo2Kg, recommendation.savedFare)}.</p>
        <p className="co2-dialog__attribution">
          Weather and air data by{' '}
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
            Open-Meteo.com
          </a>
          .
          {usesOsrm && (
            <>
              {' '}
              Route by{' '}
              <a href="https://routing.openstreetmap.de/" target="_blank" rel="noreferrer">
                OSRM / OpenStreetMap
              </a>
              .
            </>
          )}
          {best.mode === 'bus' && (
            <>
              {' '}
              Bus journey by{' '}
              <a href="https://reclaim.city/" target="_blank" rel="noreferrer">
                Reclaim
              </a>
              .
            </>
          )}
          {best.mode === 'metro' && (
            <>
              {' '}
              Metro journey and fare by{' '}
              <a href="https://dmrc-rest-api.vercel.app/" target="_blank" rel="noreferrer">
                DMRC
              </a>
              .
            </>
          )}
          {usesRoadClasses && (
            <>
              {' '}
              Road classes by{' '}
              <a href="https://overpass-api.de/" target="_blank" rel="noreferrer">
                Overpass
              </a>
              .
            </>
          )}
        </p>
        <button type="button" className="btn btn--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
