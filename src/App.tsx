import { useEffect, useMemo, useState } from 'react';
import BlobCursor from './components/BlobCursor';
import ControlsBar from './components/ControlsBar';
import { Badge } from '@/components/ui/badge';
import DayCard from './components/DayCard';
import MathDrawer from './components/MathDrawer';
import ParetoChart from './components/ParetoChart';
import SummaryPanel from './components/SummaryPanel';
import { CORRIDORS, customCorridor, CUSTOM_ROAD_SPEED_KMH } from './lib/corridors';
import MapPicker from './components/MapPicker';
import { DEFAULT_THRESHOLDS, MODE_BY_ID, baseCo2Kg } from './lib/modes';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
import { round3 } from './lib/dayTable';
import { applyScenario, scenarioBlockedModes } from './lib/scenario';
import { solveWeek, type FrontierPoint } from './lib/solver';
import { computeCabBaseline } from './lib/summary';
import { loadWeek } from './lib/weather';
import type { Corridor, DayInput, DayWeather, ModeId, Scenario, WeatherStatus, WeatherThresholds } from './lib/types';

export default function App() {
  const [location, setLocation] = useState<Corridor>(() => {
    try {
      const saved = localStorage.getItem('vv:location');
      if (saved) return JSON.parse(saved) as Corridor;
    } catch {
      // ignore parse errors
    }
    return CORRIDORS[0];
  });
  const [days, setDays] = useState<DayWeather[]>([]);
  const [weatherStatus, setWeatherStatus] = useState<WeatherStatus>('loading');
  const [crunch, setCrunch] = useState<boolean[]>([false, false, false, true, false, false, false]);
  const [budget, setBudget] = useState(1200);
  const [extraMinutes, setExtraMinutes] = useState(40);
  const [thresholds, setThresholds] = useState<WeatherThresholds>(DEFAULT_THRESHOLDS);
  const [scenario, setScenario] = useState<Scenario>('live');
    const [adopted, setAdopted] = useState<FrontierPoint | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [popupKm, setPopupKm] = useState<number | null>(null);

  useEffect(() => {
    if (!destination) return;
    const km = Math.round(haversineKm(location.latitude, location.longitude, destination.latitude, destination.longitude) * 10) / 10;
    if (km !== destination.distanceKm) {
      setDestination((prev) => (prev ? { ...prev, distanceKm: km } : prev));
      setLocation((prev) => ({ ...prev, oneWayKm: km }));
    }
  }, [location.latitude, location.longitude]);
  const [destination, setDestination] = useState<{ latitude: number; longitude: number; distanceKm: number } | null>(() => {
    try {
      const saved = localStorage.getItem('vv:destination');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore parse errors
    }
    return null;
  });
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 920 : true,
  );
  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 920);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 760 : false,
  );
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 760);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('vv:location', JSON.stringify(location));
    } catch {
      // ignore storage errors
    }
  }, [location]);

  useEffect(() => {
    try {
      if (destination) {
        localStorage.setItem('vv:destination', JSON.stringify(destination));
      } else {
        localStorage.removeItem('vv:destination');
      }
    } catch {
      // ignore storage errors
    }
  }, [destination]);

  useEffect(() => {
    let cancelled = false;
    setWeatherStatus('loading');
    loadWeek(location.latitude, location.longitude).then(({ days: nextDays, status }) => {
      if (cancelled) return;
      setDays(nextDays);
      setWeatherStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [location.latitude, location.longitude]);

  const effectiveDays = useMemo(() => applyScenario(days, scenario), [days, scenario]);

  const dayInputs = useMemo<DayInput[]>(
    () =>
      effectiveDays.map((weather, i) => ({
        weather,
        crunch: crunch[i] ?? false,
        blockedModes: scenarioBlockedModes(scenario, i),
      })),
    [effectiveDays, crunch, scenario],
  );

  const result = useMemo(
    () => solveWeek({ corridor: location, days: dayInputs, budget, extraMinutes, thresholds }),
    [location, dayInputs, budget, extraMinutes, thresholds],
  );
  const baseline = useMemo(() => computeCabBaseline(result.dayTables), [result]);
  const plan = adopted ?? result.best;

  useEffect(() => {
    setAdopted(null);
  }, [location, effectiveDays, crunch, budget, extraMinutes, thresholds, scenario]);

  function toggleCrunch(index: number) {
    setCrunch((previous) => previous.map((value, i) => (i === index ? !value : value)));
  }


  return (
    <div className="app" style={{ position: 'relative' }}>
      <header className="masthead">
        <div className="masthead__meta">
          <Badge className="masthead__badge" variant="outline">SS2 · Greener Commute Planner</Badge>
        </div>
        <div className="masthead__title-row">
          <img className="site-logo" src="/compass.png" alt="Verdant Voyage logo" width="120" height="120" />
          <div className="masthead__title-wrap">
            <h1 className="sr-only">Verdant Voyage</h1>
            <img className="masthead__title-img" src="/garden.png" alt="Verdant Voyage" />
          </div>
          <p className="masthead__tagline">Miles mapped, smoke silenced.</p>
        </div>
        <p className="intro-line">
          Pick a city and get a 7-day plan that balances travel time, cost, and CO₂. Adjust your budget and time, then adopt the plan that fits.
        </p>
      </header>

      <ControlsBar
        corridors={CORRIDORS}
        location={location}
        weatherStatus={weatherStatus}
        onPickCorridor={(c) => { setLocation(c); setDestination(null); }}
        onPickPlace={(place) => { setLocation(customCorridor(place)); setDestination(null); }}
      />

      <section className="map-section" aria-label="Destination map">
        <button
          type="button"
          className="btn btn--solid"
          onClick={() => setMapOpen((v) => !v)}
        >
          {mapOpen ? 'Hide map' : 'Set destination on map'}
        </button>
        {mapOpen && (
          <>
            <p className="hint">
              {destination
                ? `Destination set · ${destination.distanceKm} km from ${location.city}. Click the map or search to change.`
                : `Click the map or search to set a destination.${location.city === 'My location' ? ' You are here.' : ''}`}
            </p>
            {destination && (
              <button
                type="button"
                className="btn btn--solid"
                onClick={() => setPopupKm(destination.distanceKm)}
              >
                🌍 See CO₂ impact
              </button>
            )}
            <MapPicker
              origin={{ latitude: location.latitude, longitude: location.longitude }}
              onOriginChange={(o) => {
                setLocation({
                  id: 'my-location',
                  city: 'My location',
                  name: 'My location (GPS)',
                  oneWayKm: location.oneWayKm,
                  latitude: o.latitude,
                  longitude: o.longitude,
                  roadSpeedKmh: CUSTOM_ROAD_SPEED_KMH,
                });
                setDestination(null);
              }}
              onDestination={(d) => {
                if (d) {
                  const km = d.distanceKm;
                  const fixed = { ...d, distanceKm: km };
                  setDestination((prev) => {
                    const isNewPoint = !prev || prev.latitude !== d.latitude || prev.longitude !== d.longitude;
                    if (isNewPoint) setPopupKm(km);
                    return fixed;
                  });
                  setLocation((prev) => ({
                    ...prev,
                    id: 'map-destination',
                    name: `${prev.city} → destination`,
                    oneWayKm: km,
                  }));
                } else {
                  setDestination(null);
                  setPopupKm(null);
                }
              }}
            />
          </>
        )}
      </section>

      <main className="layout">
        <div className="layout__main">
          <section aria-labelledby="week-heading">
            <div className="section-head">
              <span className="section-head__num">01</span>
              <h2 id="week-heading">Seven days, one plan</h2>
              <p className="section-head__note">Mon–Sun · one mode per day</p>
            </div>
            <div className="timetable">
              {effectiveDays.length === 0 && (
                <p className="hint">No live forecast available. Check your connection.</p>
              )}
              {effectiveDays.map((weather, i) => {
                const chosen = plan
                  ? (result.dayTables[i].find((cell) => cell.mode === plan.modes[i]) ?? null)
                  : null;
                const activeCell = result.dayTables[i].find((cell) => cell.mode === 'active');
                const activeBlockedNote =
                  activeCell?.blocked && activeCell.notes.length > 0 ? activeCell.notes[0] : null;
                return (
                  <DayCard
                    key={weather.date}
                    weather={weather}
                    crunch={crunch[i] ?? false}
                    onToggleCrunch={() => toggleCrunch(i)}
                    chosen={chosen}
                    activeBlockedNote={activeBlockedNote}
                  />
                );
              })}
            </div>
          </section>

          <details className="fold chart-fold" open={isDesktop}>
            <summary>Time vs CO₂ frontier (advanced)</summary>
            <div className="fold__body">
              <ParetoChart
                frontier={result.frontier}
                best={result.best}
                plan={plan}
                maxAllowedTime={result.maxAllowedTime}
                onAdopt={setAdopted}
              />
            </div>
          </details>
        </div>

        <aside className="layout__rail">
          <SummaryPanel
            plan={plan}
            result={result}
            baseline={baseline}
            adopted={adopted !== null}
            onResetAdopted={() => setAdopted(null)}
            budget={budget}
            extraMinutes={extraMinutes}
            thresholds={thresholds}
            scenario={scenario}
            onBudgetChange={setBudget}
            onExtraChange={setExtraMinutes}
            onThresholdsChange={setThresholds}
            onScenarioChange={setScenario}
          />
          <MathDrawer result={result} plan={plan} corridor={location} thresholds={thresholds} />
        </aside>
      </main>

      {popupKm !== null && (() => {
        const km = popupKm;
        // Pick the transport best suited to this distance (not just the plan's most common mode).
        let chosen: ModeId = 'active';
        if (km >= 80) chosen = 'flight';
        else if (km >= 30) chosen = 'metro';
        else if (km >= 12) chosen = 'bus';
        else chosen = 'active';
        const modeLabel = MODE_BY_ID[chosen].label;
        const modeIcon = MODE_BY_ID[chosen].icon;
        const cabCo2 = baseCo2Kg('cab', km);
        const chosenCo2 = baseCo2Kg(chosen, km);
        const cutPct = cabCo2 > 0 ? Math.round((1 - chosenCo2 / cabCo2) * 100) : 0;
        const savedKg = round3(cabCo2 - chosenCo2);
        const scaledTonnes = (savedKg * 1_000_000) / 1000;
        const indiaTransportMt = 270;
        const scaledPct = ((scaledTonnes / (indiaTransportMt * 1_000_000)) * 100).toFixed(4);
        return (
          <div
            role="dialog"
            aria-modal="true"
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
            onClick={() => setPopupKm(null)}
          >
            <div
              style={{
                background: 'linear-gradient(135deg, #f4f1ea 0%, #e8f3ea 100%)',
                color: '#1f2937',
                border: '3px solid #1f2937',
                borderRadius: 16,
                padding: isMobile ? 14 : 24,
                maxWidth: isMobile ? '100%' : 440,
                width: '100%',
                fontSize: isMobile ? 14 : 15,
                boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
                maxHeight: '90vh',
                overflowY: 'auto',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 style={{ marginTop: 0, fontSize: isMobile ? 16 : 18, display: 'flex', alignItems: 'center', gap: 8, lineHeight: 1.2 }}>
                📍 Destination set · {km} km
              </h3>
              <p style={{ lineHeight: 1.45, marginTop: 10, marginBottom: 8 }}>
                Covering this distance using {modeLabel} {modeIcon} (the transport shown in the charts), you could cut
                off <strong>{cutPct}%</strong> of CO₂ compared with a solo cab 🚕.
              </p>
              <p style={{ lineHeight: 1.45, marginTop: 0, marginBottom: 8 }}>
                That saves about <strong>{savedKg} kg</strong> CO₂ per round trip 💨.
              </p>
              <p style={{ lineHeight: 1.45, marginTop: 0, marginBottom: 12 }}>
                🌍 You contributed to the approximated overall reduction of carbon dioxide emission in India 🇮🇳:
                if 1 million commuters made the same switch, about {scaledTonnes.toFixed(0)} tonnes of CO₂
                would be avoided — roughly {scaledPct}% of India's ~{indiaTransportMt} million tonnes of
                annual transport CO₂.
              </p>
              <button
                type="button"
                onClick={() => setPopupKm(null)}
                style={{
                  background: '#d32f2f',
                  color: '#fff',
                  border: '2px solid #1f2937',
                  borderRadius: 10,
                  padding: isMobile ? '6px 14px' : '8px 18px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '3px 3px 0 #1f2937',
                }}
              >
                ✖ Close
              </button>
            </div>
          </div>
        );
      })()}
      <footer className="site-footer">
        <span>CC BY 4.0 · Emission factors: DEFRA 2026 UK proxies</span>
      </footer>
      {!isMobile && (
        <BlobCursor material="chrome" color="#f43f5e" size={24} morph={0.1} morphSpeed={1} lag={0.6} stretch={0} wobble={0} drip={0.45} shine={0.45} splashCount={7} splashSpeed={0} splashGravity={0.9} regrow={0.75} shadow hideCursor={true} style={{ zIndex: 9999 }} />
      )}
    </div>
  );
}
