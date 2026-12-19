import { useEffect, useMemo, useState } from 'react';
import BlobCursor from './components/BlobCursor';
import ControlsBar from './components/ControlsBar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import DayCard from './components/DayCard';
import MathDrawer from './components/MathDrawer';
import ParetoChart from './components/ParetoChart';
import SummaryPanel from './components/SummaryPanel';
import { CORRIDORS, customCorridor } from './lib/corridors';
import { formatDateShort } from './lib/format';
import { DEFAULT_THRESHOLDS } from './lib/modes';
import { applyScenario, scenarioBlockedModes } from './lib/scenario';
import { solveWeek, type FrontierPoint } from './lib/solver';
import { computeCabBaseline } from './lib/summary';
import { loadWeek, sampleWeek } from './lib/weather';
import type { Corridor, DayInput, Scenario, WeatherStatus, WeatherThresholds } from './lib/types';

export default function App() {
  const [location, setLocation] = useState<Corridor>(CORRIDORS[0]);
  const [days, setDays] = useState(() => sampleWeek());
  const [weatherStatus, setWeatherStatus] = useState<WeatherStatus>('loading');
  const [crunch, setCrunch] = useState<boolean[]>([false, false, false, true, false]);
  const [budget, setBudget] = useState(1200);
  const [extraMinutes, setExtraMinutes] = useState(40);
  const [thresholds, setThresholds] = useState<WeatherThresholds>(DEFAULT_THRESHOLDS);
  const [scenario, setScenario] = useState<Scenario>('live');
    const [adopted, setAdopted] = useState<FrontierPoint | null>(null);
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

  const dateRange =
    effectiveDays.length === 5
      ? `${formatDateShort(effectiveDays[0].date)} – ${formatDateShort(effectiveDays[4].date)}`
      : '';

  return (
    <div className="app" style={{ position: 'relative' }}>
      <header className="masthead">
        <div className="masthead__meta">
          <Badge className="masthead__badge" variant="outline">SS2 · Greener Commute Planner</Badge>
          {dateRange && <span className="masthead__range mono">{dateRange}</span>}
        </div>
        <div className="masthead__title-row">
          <svg className="site-logo" viewBox="0 0 48 48" width="52" height="52" aria-label="CommuteMix logo" role="img">
            <rect x="2" y="2" width="44" height="44" rx="10" fill="#FFFDF7" stroke="#0a0a0a" strokeWidth="3" />
            <path d="M8 34 C 12 22, 20 40, 26 26 S 40 12, 42 18" fill="none" stroke="#0a0a0a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="8" cy="34" r="5" fill="#FFE600" stroke="#0a0a0a" strokeWidth="2.5" />
            <circle cx="42" cy="18" r="5" fill="#1c6df5" stroke="#0a0a0a" strokeWidth="2.5" />
            <path d="M20 20 l4 -6 l4 6 z" fill="#f43f5e" stroke="#0a0a0a" strokeWidth="2" strokeLinejoin="round" />
          </svg>
          <h1 className="masthead__title">
            Commute<span>Mix</span>
          </h1>
          <p className="masthead__tagline">Plan your whole commute week.</p>
        </div>
        <p className="intro-line">
          Pick a corridor and get a 5-day plan that balances travel time, cost, and CO₂. Adjust your budget
          and time, then adopt the plan that fits.
        </p>
      </header>

      <ControlsBar
        corridors={CORRIDORS}
        location={location}
        weatherStatus={weatherStatus}
        onPickCorridor={setLocation}
        onPickPlace={(place) => setLocation(customCorridor(place))}
      />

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
        <span>
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
            Weather data by Open-Meteo.com
          </a>
        </span>
        <Separator orientation="vertical" className="site-footer__sep" />
        <span>CC BY 4.0 · Emission factors: DEFRA 2026 UK proxies</span>
      </footer>
      {!isMobile && (
        <BlobCursor material="chrome" color="#f43f5e" size={24} morph={0.1} morphSpeed={1} lag={0.6} stretch={0} wobble={0} drip={0.45} shine={0.45} splashCount={7} splashSpeed={0} splashGravity={0.9} regrow={0.75} shadow hideCursor={false} style={{ zIndex: 9999 }} />
      )}
    </div>
  );
}
