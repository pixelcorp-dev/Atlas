import { useEffect, useMemo, useState } from 'react';
import Co2ImpactDialog from './components/Co2ImpactDialog';
import ControlsBar from './components/ControlsBar';
import MathDrawer from './components/MathDrawer';
import MapPicker from './components/MapPicker';
import MonthlyDashboard from './components/MonthlyDashboard';
import { Onboarding } from './components/Onboarding';
import { PrivacyPolicy } from './components/PrivacyPolicy';
import RecommendationCard from './components/RecommendationCard';
import TodayCard from './components/TodayCard';
import { fetchAqiGrid, type AqiCell } from './lib/aqiGrid';
import { CORRIDORS, customCorridor } from './lib/corridors';
import {
  entryFromRecommendation,
  monthKey,
  summarizeMonth,
  upsertTrip,
  type TripLogEntry,
} from './lib/monthly';
import { MODE_BY_ID } from './lib/modes';
import { planTrip } from './lib/planTrip';
import {
  STORAGE_KEYS,
  readProfile,
  readTrips,
  saveProfile,
  saveTrips,
} from './lib/storage';
import type {
  Corridor,
  DayWeather,
  Destination,
  FareCity,
  Recommendation,
  UserProfile,
  WeatherStatus,
} from './lib/types';
import { loadToday, toIsoDate } from './lib/weather';

function readSavedCorridor(): Corridor | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.location);
    if (!raw) return null;
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!data || typeof data !== 'object') return null;
    const { id, city, name, latitude, longitude, fareCity } = data;
    if (typeof id !== 'string' || typeof city !== 'string' || typeof name !== 'string') {
      return null;
    }
    if (typeof latitude !== 'number' || !Number.isFinite(latitude)) return null;
    if (typeof longitude !== 'number' || !Number.isFinite(longitude)) return null;
    if (fareCity !== 'delhi' && fareCity !== 'mumbai' && fareCity !== null) return null;
    return {
      id,
      city,
      name,
      latitude,
      longitude,
      fareCity: fareCity as FareCity | null,
    };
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
  const [location, setLocation] = useState<Corridor>(
    () => readSavedCorridor() ?? CORRIDORS[0],
  );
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
  const [mapOpen, setMapOpen] = useState(false);
  const [co2Open, setCo2Open] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 760 : false,
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 760);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const currentGridKey = `${location.latitude},${location.longitude},${destination?.latitude ?? ''},${destination?.longitude ?? ''}`;

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    setWeatherStatus('loading');
    loadToday(location.latitude, location.longitude).then(({ weather: next, status }) => {
      if (cancelled) return;
      setWeather(next);
      setWeatherStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [profile, location.latitude, location.longitude]);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    setAqiGridKey(currentGridKey);
    setAqiStatus('loading');
    setAqiCells(null);
    fetchAqiGrid(
      { latitude: location.latitude, longitude: location.longitude },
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
    location.latitude,
    location.longitude,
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
      origin: { latitude: location.latitude, longitude: location.longitude },
      destination,
      fareCity: location.fareCity,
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
    location.latitude,
    location.longitude,
    location.fareCity,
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
      localStorage.setItem(STORAGE_KEYS.location, JSON.stringify(location));
    } catch {
      // ignore storage errors
    }
  }, [profile, location]);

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

  return (
    <div className="app">
      <header className="masthead">
        <div className="masthead__meta">
          <span className="masthead__badge">SS2 · Greener Commute Planner</span>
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

      <ControlsBar
        corridors={CORRIDORS}
        location={location}
        weatherStatus={weatherStatus}
        onPickCorridor={(corridor) => {
          setLocation(corridor);
          setDestination(null);
        }}
        onPickPlace={(place) => {
          setLocation(customCorridor(place));
          setDestination(null);
        }}
      />

      <section className="map-section" aria-label="Destination map">
        <div className="map-section__bar">
          <button
            type="button"
            className="btn btn--solid"
            onClick={() => setMapOpen((open) => !open)}
          >
            {mapOpen ? 'Hide map' : 'Set destination on map'}
          </button>
          <p className="hint">
            {destination
              ? `Destination: ${destination.label}`
              : 'No destination set yet. Open the map to choose one.'}
          </p>
        </div>
        {mapOpen && (
          <>
            <p className="hint">
              Click the map or search to set a destination.
              {location.city === 'My location' ? ' You are here.' : ''}
            </p>
            <MapPicker
              origin={{ latitude: location.latitude, longitude: location.longitude }}
              destination={destination}
              onOriginChange={(next) => {
                setLocation({
                  id: 'my-location',
                  city: 'My location',
                  name: 'My location (GPS)',
                  latitude: next.latitude,
                  longitude: next.longitude,
                  fareCity: null,
                });
                setDestination(null);
              }}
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
          </>
        )}
      </section>

      <main className="layout">
        <div className="layout__main">
          <section aria-labelledby="today-heading">
            <div className="section-head">
              <span className="section-head__num">01</span>
              <h2 id="today-heading">Today</h2>
            </div>
            <TodayCard weather={weather} status={weatherStatus} />
          </section>

          <section aria-labelledby="best-heading">
            <div className="section-head">
              <span className="section-head__num">02</span>
              <h2 id="best-heading">Your commute</h2>
            </div>
            <RecommendationCard
              recommendation={recommendation}
              status={routeStatus}
              hasDestination={destination != null}
              onShowImpact={() => setCo2Open(true)}
            />
          </section>

          <section aria-labelledby="monthly-heading">
            <div className="section-head">
              <span className="section-head__num">03</span>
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
                — today&apos;s weather and air quality.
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
    </div>
  );
}
