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
import { DEFAULT_THRESHOLDS } from './lib/modes';
import { applyScenario, scenarioBlockedModes } from './lib/scenario';
import { solveWeek, type FrontierPoint } from './lib/solver';
import { computeCabBaseline } from './lib/summary';
import { loadWeek, sampleWeek } from './lib/weather';
import type { Corridor, DayInput, Scenario, WeatherStatus, WeatherThresholds } from './lib/types';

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
  const [days, setDays] = useState(() => sampleWeek());
  const [weatherStatus, setWeatherStatus] = useState<WeatherStatus>('loading');
  const [crunch, setCrunch] = useState<boolean[]>([false, false, false, true, false]);
  const [budget, setBudget] = useState(1200);
  const [extraMinutes, setExtraMinutes] = useState(40);
  const [thresholds, setThresholds] = useState<WeatherThresholds>(DEFAULT_THRESHOLDS);
  const [scenario, setScenario] = useState<Scenario>('live');
    const [adopted, setAdopted] = useState<FrontierPoint | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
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
          Pick a city and get a 5-day plan that balances travel time, cost, and CO₂. Adjust your budget
          and time, then adopt the plan that fits.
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
                setDestination(d);
                if (d) {
                  setLocation((prev) => ({
                    ...prev,
                    id: 'map-destination',
                    name: `${prev.city} → destination`,
                    oneWayKm: d.distanceKm,
                  }));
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
              <h2 id="week-heading">Five days, one plan</h2>
              <p className="section-head__note">Mon–Fri · one mode per day</p>
            </div>
            <div className="timetable">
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

      <footer className="site-footer">
        <span>CC BY 4.0 · Emission factors: DEFRA 2026 UK proxies</span>
      </footer>
      {!isMobile && (
        <BlobCursor material="chrome" color="#f43f5e" size={24} morph={0.1} morphSpeed={1} lag={0.6} stretch={0} wobble={0} drip={0.45} shine={0.45} splashCount={7} splashSpeed={0} splashGravity={0.9} regrow={0.75} shadow hideCursor={true} style={{ zIndex: 9999 }} />
      )}
    </div>
  );
}
