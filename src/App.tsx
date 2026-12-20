import { useEffect, useMemo, useRef, useState } from 'react';
import Co2ImpactDialog from './components/Co2ImpactDialog';
import MathDrawer from './components/MathDrawer';
import ArrivalDialog from './components/ArrivalDialog';
import MapPicker from './components/MapPicker';
import MonthlyDashboard from './components/MonthlyDashboard';
import { Onboarding } from './components/Onboarding';
import { PrivacyPolicy } from './components/PrivacyPolicy';
import RecommendationCard from './components/RecommendationCard';
import TodayCard from './components/TodayCard';
import { fetchAqiGrid, type AqiCell } from './lib/aqiGrid';
import { fareCityFor } from './lib/fares';
import {
  entryFromRecommendation,
  monthKey,
  summarizeMonth,
  upsertTrip,
  type TripLogEntry,
} from './lib/monthly';
import { MODE_BY_ID } from './lib/modes';
import { haversineKm, planTrip } from './lib/planTrip';
import {
  STORAGE_KEYS,
  readProfile,
  readTrips,
  saveProfile,
  saveTrips,
} from './lib/storage';
import type {
  DayWeather,
  Destination,
  Origin,
  Recommendation,
  UserProfile,
  WeatherStatus,
} from './lib/types';
import { loadToday, toIsoDate } from './lib/weather';

const DEFAULT_ORIGIN: Origin = {
  latitude: 28.6315,
  longitude: 77.2167,
  label: 'Connaught Place, Delhi',
};

function readSavedOrigin(): Origin | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.location);
    if (!raw) return null;
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!data || typeof data !== 'object') return null;
    const { latitude, longitude, label, city, name } = data;
    if (typeof latitude !== 'number' || !Number.isFinite(latitude)) return null;
    if (typeof longitude !== 'number' || !Number.isFinite(longitude)) return null;
    const text =
      typeof label === 'string' && label
        ? label
        : typeof city === 'string' && city
          ? city
          : typeof name === 'string' && name
            ? name
            : 'Origin';
    return { latitude, longitude, label: text };
  } catch {
    return null;
  }
}

function readSavedDestination(): Destination | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.destination);
    if (!raw) return null;
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!data || typeof data !== 'object') return null;
    const { latitude, longitude, label } = data;
    if (typeof latitude !== 'number' || !Number.isFinite(latitude)) return null;
    if (typeof longitude !== 'number' || !Number.isFinite(longitude)) return null;
    if (typeof label !== 'string') return null;
    return { latitude, longitude, label };
  } catch {
    return null;
  }
}

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(() => readProfile());
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [origin, setOrigin] = useState<Origin>(() => readSavedOrigin() ?? DEFAULT_ORIGIN);
  const [destination, setDestination] = useState<Destination | null>(() =>
    readSavedDestination(),
  );
  const [weather, setWeather] = useState<DayWeather | null>(null);
  const [weatherStatus, setWeatherStatus] = useState<WeatherStatus>('loading');
  const [aqiCells, setAqiCells] = useState<AqiCell[] | null>(null);
  const [aqiStatus, setAqiStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [aqiGridKey, setAqiGridKey] = useState('');
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [routeStatus, setRouteStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    'idle',
  );
  const [trips, setTrips] = useState<Record<string, TripLogEntry>>(() => readTrips());
  const [co2Open, setCo2Open] = useState(false);
  const [arrivalOpen, setArrivalOpen] = useState(false);
  const arrivalAutoRef = useRef(false);
  const [greenCoins, setGreenCoins] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('verdant:greenCoins');
      return raw ? Number(raw) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [coinHistory, setCoinHistory] = useState<
    { date: string; coins: number; destination: string; savedCo2Kg: number }[]
  >(() => {
    try {
      const raw = localStorage.getItem('verdant:greenCoinHistory');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [coinHistoryOpen, setCoinHistoryOpen] = useState(false);
  const [chartRange, setChartRange] = useState<'week' | 'month'>('week');
  const chartSvgRef = useRef<SVGSVGElement | null>(null);
  const awardedRef = useRef('');
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 760 : false,
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 760);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const fareCity = useMemo(
    () => fareCityFor(origin.latitude, origin.longitude),
    [origin.latitude, origin.longitude],
  );

  const emptyMessage = useMemo(() => {
    if (!destination) {
      return "Set a destination on the map to see today's best option.";
    }
    const km = haversineKm(
      origin.latitude,
      origin.longitude,
      destination.latitude,
      destination.longitude,
    );
    if (km < 0.1) {
      return 'Origin and destination are the same point. Pick a different destination.';
    }
    if (routeStatus === 'error') {
      return 'Could not load route data. Check your connection and try again.';
    }
    if (recommendation == null) {
      return 'No usable route for this trip. Try a closer destination or a supported city.';
    }
    return 'No verified route and fare data for this trip.';
  }, [destination, origin.latitude, origin.longitude, fareCity, routeStatus, recommendation]);

  const currentGridKey = `${origin.latitude},${origin.longitude},${destination?.latitude ?? ''},${destination?.longitude ?? ''}`;

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    setWeatherStatus('loading');
    loadToday(origin.latitude, origin.longitude).then(({ weather: next, status }) => {
      if (cancelled) return;
      setWeather(next);
      setWeatherStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [profile, origin.latitude, origin.longitude]);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    setAqiGridKey(currentGridKey);
    setAqiStatus('loading');
    setAqiCells(null);
    fetchAqiGrid(
      { latitude: origin.latitude, longitude: origin.longitude },
      destination
        ? { latitude: destination.latitude, longitude: destination.longitude }
        : null,
    ).then((cells) => {
      if (cancelled) return;
      if (cells && cells.some((cell) => cell.aqi != null)) {
        setAqiCells(cells);
        setAqiStatus('ready');
      } else {
        setAqiCells(null);
        setAqiStatus('error');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    profile,
    origin.latitude,
    origin.longitude,
    destination?.latitude,
    destination?.longitude,
    currentGridKey,
  ]);

  useEffect(() => {
    if (!profile) return;
    if (!destination) {
      setRecommendation(null);
      setRouteStatus('idle');
      return;
    }
    if (
      weatherStatus === 'loading' ||
      aqiStatus === 'idle' ||
      aqiStatus === 'loading' ||
      aqiGridKey !== currentGridKey
    ) {
      setRecommendation(null);
      setRouteStatus('loading');
      return;
    }
    let cancelled = false;
    setRecommendation(null);
    setRouteStatus('loading');
    planTrip({
      origin: { latitude: origin.latitude, longitude: origin.longitude },
      destination,
      fareCity,
      weather,
      primaryMode: profile.primaryMode,
      aqiGrid: aqiCells,
    })
      .then((next) => {
        if (cancelled) return;
        setRecommendation(next);
        setRouteStatus('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setRecommendation(null);
        setRouteStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [
    profile?.primaryMode,
    origin.latitude,
    origin.longitude,
    fareCity,
    destination?.latitude,
    destination?.longitude,
    weatherStatus,
    weather,
    aqiStatus,
    aqiCells,
    aqiGridKey,
    currentGridKey,
  ]);

  useEffect(() => {
    if (!recommendation) setCo2Open(false);
  }, [recommendation]);

  // Award green coins once per destination arrival.
  useEffect(() => {
    if (!arrivalOpen || !recommendation || !destination) return;
    const key = `${destination.label}:${destination.latitude},${destination.longitude}`;
    if (awardedRef.current === key) return;
    awardedRef.current = key;
    const coins = Math.max(1, Math.round(recommendation.savedCo2Kg * 10));
    setGreenCoins((prev) => {
      const next = prev + coins;
      try {
        localStorage.setItem('verdant:greenCoins', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    const entry = {
      date: new Date().toISOString(),
      coins,
      destination: destination.label,
      savedCo2Kg: recommendation.savedCo2Kg,
    };
    setCoinHistory((prev) => {
      const next = [entry, ...prev];
      try {
        localStorage.setItem('verdant:greenCoinHistory', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, [arrivalOpen, recommendation, destination]);

  // Detect arrival automatically using GPS.
  useEffect(() => {
    arrivalAutoRef.current = false;
    if (!destination) return;
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const km = haversineKm(
          pos.coords.latitude,
          pos.coords.longitude,
          destination.latitude,
          destination.longitude,
        );
        if (km <= 0.1 && !arrivalAutoRef.current) {
          arrivalAutoRef.current = true;
          setArrivalOpen(true);
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [destination]);

  useEffect(() => {
    if (!recommendation) return;
    setTrips((prev) => {
      const entry = entryFromRecommendation(toIsoDate(new Date()), recommendation);
      const next = upsertTrip(prev, entry);
      saveTrips(next);
      return next;
    });
  }, [recommendation]);

  useEffect(() => {
    if (!profile) return;
    try {
      localStorage.setItem(STORAGE_KEYS.location, JSON.stringify(origin));
    } catch {
      // ignore storage errors
    }
  }, [profile, origin]);

  useEffect(() => {
    if (!profile) return;
    try {
      if (destination) {
        localStorage.setItem(STORAGE_KEYS.destination, JSON.stringify(destination));
      } else {
        localStorage.removeItem(STORAGE_KEYS.destination);
      }
    } catch {
      // ignore storage errors
    }
  }, [profile, destination]);

  const monthly = useMemo(() => summarizeMonth(trips, monthKey(new Date())), [trips]);

  function downloadChart() {
    const svg = chartSvgRef.current;
    if (!svg) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = svg.clientWidth * 2;
      canvas.height = svg.clientHeight * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `green-coins-${chartRange}.png`;
        a.click();
      });
    };
    img.src = url;
  }

  if (showPrivacy) {
    return <PrivacyPolicy onBack={() => setShowPrivacy(false)} />;
  }

  if (!profile) {
    return (
      <Onboarding
        onComplete={(next) => {
          saveProfile(next);
          setProfile(next);
        }}
        onShowPrivacy={() => setShowPrivacy(true)}
      />
    );
  }

  const weatherStatusText =
    weatherStatus === 'loading'
      ? "Fetching today's weather…"
      : weatherStatus === 'live'
        ? 'Live today'
        : 'Weather unavailable';

  return (
    <div className="app">
      <header className="masthead">
        <div className="masthead__meta">
          <span className="masthead__badge">SS2 · Greener Commute Planner</span>
          <button
            type="button"
            className="masthead__badge"
            style={{ background: '#16a34a', color: '#fff', border: 'none', cursor: 'pointer' }}
            onClick={() => setCoinHistoryOpen(true)}
          >
            🪙 {greenCoins} green coins
          </button>
        </div>
        <div className="masthead__title-row">
          <img
            className="site-logo"
            src="/compass.png"
            alt="Verdant Voyage logo"
            width="120"
            height="120"
          />
          <div className="masthead__title-wrap">
            <h1 className="sr-only">Verdant Voyage</h1>
            <img className="masthead__title-img" src="/garden.png" alt="Verdant Voyage" />
          </div>
          <p className="masthead__tagline">Miles mapped, smoke silenced.</p>
        </div>
        <p className="intro-line">
          Today&apos;s air, temperature, real routes, and your monthly CO₂ cut.
        </p>
      </header>

      <section className="map-section" aria-labelledby="map-heading">
        <header className="map-section__head">
          <div className="section-head">
            <span className="section-head__num">01</span>
            <h2 id="map-heading">Map</h2>
          </div>
          <span className={`status-chip status-chip--${weatherStatus}`} aria-live="polite">
            <span className="status-dot" aria-hidden="true" />
            {weatherStatusText}
          </span>
        </header>
        <MapPicker
          origin={origin}
          destination={destination}
          onOriginChange={(next) => setOrigin(next)}
          onDestination={(next) => setDestination(next)}
          routeGeometry={recommendation?.best.route?.geometry ?? null}
          aqiCells={aqiCells ?? []}
          aqiStatus={aqiStatus}
          routeNotice={
            recommendation && recommendation.best.route == null
              ? `${MODE_BY_ID[recommendation.best.mode].label} does not provide route geometry; only the destination and AQI areas are shown.`
              : null
          }
        />
      </section>

      <main className="layout">
        <div className="layout__main">
          <section aria-labelledby="today-heading">
            <div className="section-head">
              <span className="section-head__num">02</span>
              <h2 id="today-heading">Today</h2>
            </div>
            <TodayCard weather={weather} status={weatherStatus} />
          </section>

          <section aria-labelledby="best-heading">
            <div className="section-head">
              <span className="section-head__num">03</span>
              <h2 id="best-heading">Your commute</h2>
            </div>
            <RecommendationCard
              recommendation={recommendation}
              status={routeStatus}
              hasDestination={destination != null}
              emptyMessage={emptyMessage}
              onShowImpact={() => setCo2Open(true)}
              onArrived={() => setArrivalOpen(true)}
            />
          </section>

          <section aria-labelledby="monthly-heading">
            <div className="section-head">
              <span className="section-head__num">04</span>
              <h2 id="monthly-heading">This month</h2>
            </div>
            <MonthlyDashboard summary={monthly} />
          </section>
        </div>

        <aside className="layout__rail">
          <MathDrawer recommendation={recommendation} />
          <section className="card data-sources" aria-labelledby="sources-heading">
            <h2 id="sources-heading">Live data sources</h2>
            <ul>
              <li>
                <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
                  Open-Meteo
                </a>{' '}
                — today&apos;s weather, air quality, and the AQI map grid.
              </li>
              <li>
                <a href="https://photon.komoot.io/" target="_blank" rel="noreferrer">
                  Photon
                </a>{' '}
                — destination search.
              </li>
              <li>
                <a href="https://routing.openstreetmap.de/" target="_blank" rel="noreferrer">
                  OSRM / OpenStreetMap
                </a>{' '}
                — real car, bike, and walking routes.
              </li>
              <li>
                <a href="https://reclaim.city/" target="_blank" rel="noreferrer">
                  Reclaim
                </a>{' '}
                — Delhi and Mumbai bus journeys.
              </li>
              <li>
                <a href="https://dmrc-rest-api.vercel.app/" target="_blank" rel="noreferrer">
                  DMRC
                </a>{' '}
                — Delhi Metro journeys and fares.
              </li>
              <li>
                <a href="https://overpass-api.de/" target="_blank" rel="noreferrer">
                  Overpass
                </a>{' '}
                — road classes for the exposure model.
              </li>
            </ul>
          </section>
        </aside>
      </main>

      <footer className="site-footer">
        <nav className="site-footer__links" aria-label="Data sources">
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
            Open-Meteo
          </a>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
          </a>
          <a href="https://routing.openstreetmap.de/" target="_blank" rel="noreferrer">
            OSRM
          </a>
          <a href="https://reclaim.city/" target="_blank" rel="noreferrer">
            Reclaim Transit API
          </a>
          <a href="https://dmrc-rest-api.vercel.app/" target="_blank" rel="noreferrer">
            DMRC API
          </a>
          <a href="https://overpass-api.de/" target="_blank" rel="noreferrer">
            Overpass API
          </a>
        </nav>
        <span>CC BY 4.0 · Emission factors: DEFRA 2026 UK proxies</span>
        <button type="button" className="link-btn" onClick={() => setShowPrivacy(true)}>
          Privacy policy
        </button>
      </footer>

      {co2Open && recommendation && (
        <Co2ImpactDialog
          recommendation={recommendation}
          onClose={() => setCo2Open(false)}
          isMobile={isMobile}
        />
      )}

      {arrivalOpen && recommendation && (
        <ArrivalDialog
          recommendation={recommendation}
          open={arrivalOpen}
          onClose={() => setArrivalOpen(false)}
        />
      )}

      {coinHistoryOpen && (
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
          onClick={() => setCoinHistoryOpen(false)}
        >
          <div
            style={{
              background: '#fff',
              border: '3px solid #111827',
              borderRadius: 12,
              padding: 20,
              maxWidth: 460,
              width: '90%',
              maxHeight: '80vh',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ marginTop: 0 }}>Green coin history</h2>
            <p>Total: 🪙 {greenCoins} green coins</p>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <button
                type="button"
                className={chartRange === 'week' ? 'btn btn--solid' : 'btn btn--secondary'}
                onClick={() => setChartRange('week')}
              >
                Week
              </button>
              <button
                type="button"
                className={chartRange === 'month' ? 'btn btn--solid' : 'btn btn--secondary'}
                onClick={() => setChartRange('month')}
              >
                Month
              </button>
              <button type="button" className="btn btn--secondary" onClick={downloadChart}>
                Download chart
              </button>
            </div>
            {(() => {
              const buckets = new Map<string, number>();
              for (const e of coinHistory) {
                const d = new Date(e.date);
                let key = '';
                if (chartRange === 'month') {
                  key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                } else {
                  const tmp = new Date(d);
                  tmp.setHours(0, 0, 0, 0);
                  tmp.setDate(tmp.getDate() + 3 - ((tmp.getDay() + 6) % 7));
                  const year = tmp.getFullYear();
                  const firstWeek = new Date(year, 0, 4);
                  const week =
                    1 +
                    Math.round(
                      ((tmp.getTime() - firstWeek.getTime()) / 86400000 -
                        3 +
                        ((firstWeek.getDay() + 6) % 7)) /
                        7,
                    );
                  key = `${year}-W${String(week).padStart(2, '0')}`;
                }
                buckets.set(key, (buckets.get(key) || 0) + e.coins);
              }
              const data = Array.from(buckets.entries()).sort((a, b) =>
                a[0].localeCompare(b[0]),
              );
              const max = Math.max(...data.map((d) => d[1]), 1);
              const W = 420;
              const H = 180;
              const pad = 30;
              const barW = data.length > 0 ? (W - 2 * pad) / data.length : 0;
              return (
                <svg
                  ref={chartSvgRef}
                  width={W}
                  height={H}
                  style={{ background: '#f9fafb', borderRadius: 8, marginBottom: 12 }}
                >
                  {data.map(([label, value], i) => {
                    const h = (value / max) * (H - 2 * pad);
                    const x = pad + i * barW + 4;
                    const y = H - pad - h;
                    return (
                      <g key={label}>
                        <rect x={x} y={y} width={barW - 8} height={h} fill="#16a34a" rx={4} />
                        <text x={x + (barW - 8) / 2} y={H - 10} fontSize={9} textAnchor="middle" fill="#374151">
                          {label}
                        </text>
                        <text x={x + (barW - 8) / 2} y={y - 4} fontSize={9} textAnchor="middle" fill="#111827">
                          {value}
                        </text>
                      </g>
                    );
                  })}
                  {data.length === 0 && (
                    <text x={W / 2} y={H / 2} fontSize={12} textAnchor="middle" fill="#6b7280">
                      No data yet
                    </text>
                  )}
                </svg>
              );
            })()}
            {coinHistory.length === 0 ? (
              <p>No green coins collected yet.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {coinHistory.map((entry, i) => (
                  <li
                    key={i}
                    style={{
                      borderBottom: '1px solid #e5e7eb',
                      padding: '8px 0',
                    }}
                  >
                    <strong>🪙 {entry.coins}</strong> — {entry.destination}
                    <br />
                    <small>{new Date(entry.date).toLocaleString()}</small>
                    <br />
                    <small>CO2 saved: {entry.savedCo2Kg.toFixed(2)} kg</small>
                  </li>
                ))}
              </ul>
            )}
            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setCoinHistoryOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
