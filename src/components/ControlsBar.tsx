import { useState, type FormEvent } from 'react';
import { geocodeCity } from '../lib/weather';
import type { Corridor, GeoPlace, WeatherStatus } from '../lib/types';

interface Props {
  corridors: readonly Corridor[];
  location: Corridor;
  weatherStatus: WeatherStatus;
  onPickCorridor(corridor: Corridor): void;
  onPickPlace(place: GeoPlace): void;
}

export default function ControlsBar({
  corridors,
  location,
  weatherStatus,
  onPickCorridor,
  onPickPlace,
}: Props) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = query.trim();
    if (!name || searching) return;
    setSearching(true);
    setError(null);
    try {
      const place = await geocodeCity(name);
      if (place) {
        onPickPlace(place);
        setQuery('');
      } else {
        setError('City not found. Check the spelling and try again.');
      }
    } catch {
      setError('Lookup failed. Check your connection, or pick a preset.');
    } finally {
      setSearching(false);
    }
  }

  const statusText =
    weatherStatus === 'loading'
      ? 'Fetching live weather…'
      : weatherStatus === 'live'
        ? `Live forecast · ${location.city}`
        : 'Sample data (offline)';

  return (
    <section className="controls" aria-label="City and weather">
      <div className="controls__row">
        <div className="controls__group">
          <span className="eyebrow" id="city-label">
            City
          </span>
          <div className="preset-tabs" role="group" aria-labelledby="city-label">
            {corridors.map((corridor) => (
              <button
                key={corridor.id}
                type="button"
                className="preset-tab"
                aria-pressed={location.id === corridor.id}
                onClick={() => onPickCorridor(corridor)}
              >
                {corridor.city}
              </button>
            ))}
          </div>
          <select
            className="city-select"
            aria-label="City"
            value={location.id.startsWith('custom') ? 'custom' : location.id}
            onChange={(event) => {
              const id = event.target.value;
              if (id === 'custom') return;
              const picked = corridors.find((c) => c.id === id);
              if (picked) onPickCorridor(picked);
            }}
          >
            {corridors.map((corridor) => (
              <option key={corridor.id} value={corridor.id}>
                {corridor.city}
              </option>
            ))}
            {location.id.startsWith('custom') && (
              <option value="custom">{location.city} (custom)</option>
            )}
          </select>
        </div>

        <form className="city-search" role="search" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="city-search-input">
            Search any city
          </label>
          <input
            id="city-search-input"
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try any city — e.g. Pune"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" className="btn btn--solid" disabled={searching} aria-busy={searching}>
            Go
          </button>
        </form>

        <div className="weather-status">
          <span
            className={`status-chip status-chip--${weatherStatus}`}
            aria-live="polite"
          >
            <span className="status-dot" aria-hidden="true" />
            {statusText}
          </span>
        </div>
      </div>

      <div className="controls__meta">
        <p className="hint">Route: {location.city} · {location.oneWayKm} km each way · {location.roadSpeedKmh} km/h road speed. Typed cities use a 12 km commute.</p>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
