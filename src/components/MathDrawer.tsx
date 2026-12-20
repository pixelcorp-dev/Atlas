import { CITY_FARES } from '../data/fares';
import { formatCurrency, formatDuration, formatKg, formatKm } from '../lib/format';
import { MODES, MODE_BY_ID } from '../lib/modes';
import { ROAD_MULTIPLIERS } from '../lib/routing/overpass';
import type { Recommendation } from '../lib/types';

interface Props {
  recommendation: Recommendation | null;
}

export default function MathDrawer({ recommendation }: Props) {
  const best = recommendation?.best ?? null;
  const meta = best ? MODE_BY_ID[best.mode] : null;
  const isActive = best ? best.mode === 'walk' || best.mode === 'cycle' : false;
  const exposure = best?.exposure ?? null;
  const exposureBadge =
    exposure == null
      ? null
      : exposure.confidence === 'road-type-model' && exposure.reductionPct > 0
        ? `${exposure.extraMin >= 0 ? '+' : '−'}${Math.abs(exposure.extraMin)} min · −${exposure.reductionPct}% inhaled PM2.5`
        : 'Fastest active route · exposure not compared';

  return (
    <details className="fold math-fold">
      <summary>Method, sources, and fares</summary>
      <div className="fold__body">
        {best && meta && (
          <section>
            <h3 className="math-subhead">Best option: {meta.label}</h3>
            <p className="math-line">
              Distance {formatKm(best.distanceKm)} each way · round trip{' '}
              {formatDuration(best.durationMin)} ·{' '}
              {isActive ? 'no fare' : `fare ${formatCurrency(best.fareQuote?.amount ?? 0)}`} · CO₂{' '}
              {formatKg(best.co2KgRoundTrip)}
            </p>
            {exposureBadge && <p className="math-line">{exposureBadge}</p>}
          </section>
        )}

        <section>
          <h3 className="math-subhead">Pollution-aware active routing</h3>
          <p className="math-line">
            Dose = PM2.5 × road multiplier × ventilation rate × duration
          </p>
          <p className="math-line">
            Ventilation rates: walk 0.015 m³/min, cycle 0.035 m³/min.
          </p>
          <p className="math-line">
            Flat-rate ventilation; no slope adjustment. PM2.5 is the regional Open-Meteo grid
            value, not a street sensor.
          </p>
          <table className="math-table">
            <thead>
              <tr>
                <th scope="col">Road class</th>
                <th scope="col">Multiplier</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(ROAD_MULTIPLIERS).map(([roadClass, multiplier]) => (
                <tr key={roadClass}>
                  <td>{roadClass.replace(/_/g, ' ')}</td>
                  <td>{multiplier.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="math-line">
            Detour cap: 1.25 × fastest time. Minimum dose cut: 10%. Other road classes default to
            1.00.
          </p>
          <p className="math-line">Fastest route only; road-type model unavailable.</p>
        </section>

        <section>
          <h3 className="math-subhead">Fares</h3>
          {Object.values(CITY_FARES).map((cityFares) => (
            <div key={cityFares.city}>
              <p className="math-line">
                <strong>{cityFares.city === 'delhi' ? 'Delhi' : 'Mumbai'}</strong>
              </p>
              <ul className="math-list">
                {[cityFares.bus, cityFares.metro, cityFares.cab]
                  .filter((rule) => rule != null)
                  .map((rule) => (
                    <li key={rule!.operator}>
                      {rule!.operator} · verified {rule!.verifiedOn} ·{' '}
                      <a href={rule!.sourceUrl} target="_blank" rel="noreferrer">
                        source
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
          <p className="math-line">
            Fares are shown only where a verified table or provider fare exists.
          </p>
        </section>

        <section>
          <h3 className="math-subhead">Data</h3>
          <p className="math-line">
            Open-Meteo (CC BY 4.0), OSRM/OpenStreetMap (ODbL), Reclaim Transit API, DMRC API,
            Overpass API.
          </p>
          <p className="math-line">Mode and route choices are deterministic; no AI.</p>
        </section>

        <section>
          <h3 className="math-subhead">Emission factors</h3>
          <p className="math-line">DEFRA 2026 UK proxies for car, bus, metro; walking and cycling zero direct emissions.</p>
          <ul className="math-list">
            {MODES.map((mode) => (
              <li key={mode.id}>
                {mode.label}: {mode.co2KgPerPassengerKm} kg CO₂ per passenger-km
              </li>
            ))}
          </ul>
        </section>
      </div>
    </details>
  );
}
