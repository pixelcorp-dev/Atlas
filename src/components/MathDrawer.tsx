import { CITY_FARES } from '../data/fares';
import { exposureBadgeText } from '../lib/exposure';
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
  const exposureBadge = exposure ? exposureBadgeText(exposure) : null;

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
              {isActive
                ? 'no fare'
                : `round-trip fare ${formatCurrency(best.fareQuote?.amount ?? 0)}`}{' '}
              · round-trip CO₂ {formatKg(best.co2KgRoundTrip)}
            </p>
            <p className="math-line">
              Tie-breaks: lower CO₂, lower round-trip fare, shorter round-trip time, preferred
              vehicle, then mode order.
            </p>
            {exposureBadge && <p className="math-line">{exposureBadge}</p>}
          </section>
        )}

        <section>
          <h3 className="math-subhead">Pollution-aware active routing</h3>
          <p className="math-line">
            Dose = ventilation rate × duration × mean(PM2.5 × road multiplier at sample points)
          </p>
          <p className="math-line">
            Ventilation rates: walk 0.015 m³/min, cycle 0.035 m³/min.
          </p>
          <p className="math-line">
            Flat-rate ventilation; no slope adjustment. PM2.5 values come from Open-Meteo grid
            cells along the route. If the grid is unavailable, the app uses one regional
            Open-Meteo PM2.5 value with road multipliers. Map colors use the same grid AQI.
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
          {isActive && (!exposure || exposure.confidence === 'fastest-only') && (
            <p className="math-line">
              Fastest route only; area AQI or road-type comparison unavailable.
            </p>
          )}
          {isActive && exposure?.confidence === 'road-type-model' && (
            <p className="math-line">
              Area AQI grid unavailable; road-type model used regional PM2.5.
            </p>
          )}
          {best?.mode === 'cab' && (
            <p className="math-line">
              Cab alternatives compare average area AQI; no ventilation dose is shown for cars.
            </p>
          )}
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
            Photon (destination search), Open-Meteo (CC BY 4.0), OpenStreetMap tiles,
            OSRM/OpenStreetMap (ODbL), Reclaim Transit API, DMRC API, Overpass API.
          </p>
          <p className="math-line">Mode and route choices are deterministic; no AI.</p>
        </section>

        <section>
          <h3 className="math-subhead">Emission factors</h3>
          <p className="math-line">
            DEFRA 2026 UK proxies for car, bus, metro; walking and cycling zero direct emissions.
          </p>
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
