import { formatCurrency, formatDateShort, formatDuration, formatKg } from '../lib/format';
import { MODE_BY_ID } from '../lib/modes';
import { aqiBand, weatherInfo, WEEKDAY_LABELS } from '../lib/weather';
import type { DayWeather } from '../lib/types';
import type { ModeDayCell } from '../lib/dayTable';

interface Props {
  weather: DayWeather;
  crunch: boolean;
  onToggleCrunch(): void;
  chosen: ModeDayCell | null;
  activeBlockedNote: string | null;
}

export default function DayCard({
  weather,
  crunch,
  onToggleCrunch,
  chosen,
  activeBlockedNote,
}: Props) {
  const info = weatherInfo(weather.weatherCode, weather.rainProb);
  const band = aqiBand(weather.aqi);
  const mode = chosen ? MODE_BY_ID[chosen.mode] : null;
  const weekday = WEEKDAY_LABELS[weather.weekday];

  return (
    <article
      className={`day${crunch ? ' day--crunch' : ''}`}
      data-day={weather.weekday}
      aria-label={`${weekday} ${formatDateShort(weather.date)}`}
    >
      <header className="day__top">
        <div className="day__head">
          <h3 className="day__weekday">{weekday}</h3>
          <span className="day__date mono">{formatDateShort(weather.date)}</span>
        </div>
        <div className="day__weather">
          <span className="day__weather-line">
            <span className="day__weather-icon" aria-hidden="true">
              {info.icon}
            </span>
            <span>{info.label}</span>
          </span>
          <span className="day__weather-meta mono">
            {weather.tempMax != null ? weather.tempMax : '—'}°C · {weather.rainProb}% rain
          </span>
          <span className={`aqi-chip aqi-chip--${band.tone}`}>
            AQI {weather.aqi != null ? weather.aqi : '—'} · {band.label}
          </span>
        </div>
      </header>

      <div className="day__body">
        {chosen && mode ? (
          <>
            <div className="day__mode">
              <span className="day__mode-icon" aria-hidden="true">
                {mode.icon}
              </span>
              <span className="day__mode-name">{mode.label}</span>
            </div>
            <dl className="day__stats">
              <div className="stat-row">
                <dt>Time</dt>
                <dd>{formatDuration(chosen.timeMin)}</dd>
              </div>
              <div className="stat-row">
                <dt>Cost</dt>
                <dd>{formatCurrency(chosen.cost)}</dd>
              </div>
              <div className="stat-row">
                <dt>CO₂</dt>
                <dd>{formatKg(chosen.co2Kg)}</dd>
              </div>
            </dl>
            {chosen.notes.length > 0 && <p className="day__note">{chosen.notes.join(' · ')}</p>}
          </>
        ) : (
          <p className="day__empty">No plan for this day</p>
        )}

        {activeBlockedNote && (
          <p className="day__blocked">🚲 Cycle blocked — {activeBlockedNote}</p>
        )}

        <div className="day__crunch">
          <button
            type="button"
            className="crunch-toggle"
            aria-pressed={crunch}
            onClick={onToggleCrunch}
          >
            <span className="crunch-toggle__box" aria-hidden="true">
              {crunch ? '✓' : ''}
            </span>
            Flexible day
          </button>
          {crunch && (
            <p className="crunch-hint">
              Almost as fast: within 8 min of the fastest option
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
