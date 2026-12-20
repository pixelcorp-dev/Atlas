import { formatLongDate } from '../lib/format';
import { aqiBand, weatherInfo } from '../lib/weather';
import type { DayWeather, WeatherStatus } from '../lib/types';

interface Props {
  weather: DayWeather | null;
  status: WeatherStatus;
}

export default function TodayCard({ weather, status }: Props) {
  if (status === 'loading') {
    return (
      <div className="today card">
        <p>Loading today&apos;s weather…</p>
      </div>
    );
  }

  if (status === 'error' || weather == null) {
    return (
      <div className="today card">
        <p>Today&apos;s weather and air quality are unavailable.</p>
      </div>
    );
  }

  const band = aqiBand(weather.aqi);
  const info =
    weather.weatherCode != null
      ? weatherInfo(weather.weatherCode, weather.rainProb ?? 0)
      : null;

  return (
    <div className="today card">
      <h3 className="today__date">{formatLongDate(weather.date)}</h3>
      {info && (
        <p className="today__condition">
          <span aria-hidden="true">{info.icon}</span> {info.label}
        </p>
      )}
      <p className="today__temp">
        High {weather.tempMax ?? '—'}°C · Low {weather.tempMin ?? '—'}°C
      </p>
      <div className="today__meta">
        <span>Rain {weather.rainProb ?? '—'}%</span>
        <span className={`today__aqi today__aqi--${band.tone}`}>
          AQI {weather.aqi ?? '—'} · {band.label}
        </span>
      </div>
      <a className="attribution" href="https://open-meteo.com/" target="_blank" rel="noreferrer">
        Weather and air data by Open-Meteo.com
      </a>
    </div>
  );
}
