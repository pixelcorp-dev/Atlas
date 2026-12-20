# Today-Only Commute and Monthly Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the weekly planner with a today-only commute recommender that uses real routes, real fares, and pollution-aware active routing, adds a monthly CO₂ dashboard, and adds a Get Started → primary-vehicle setup flow with a privacy policy.

**Architecture:** Keep the Vite + React + TypeScript single-page app with no backend. Pure TypeScript modules under `src/lib/` hold safety rules, fare lookup, route parsing, exposure math, recommendation, and monthly totals. Provider modules call keyless public APIs directly from the browser. Official fare tables live in `src/data/fares.ts` with source links. Local storage holds the profile, saved location, destination, and monthly trip log. React components only render state and call events.

**Tech Stack:** React 19, Vite 8, TypeScript strict, Vitest, plain CSS, Leaflet via CDN. No router, no state library, no backend, no API keys, no new dependencies.

**Spec:** `docs/SPEC.md` is the old weekly spec and is rewritten in Task 1 to this today-only spec. Research context: `docs/research/commutemix-deep-research.md`. Pollution model source: `~/Downloads/newconcept.md`, copied to `docs/research/pollution-aware-navigation.md` in Task 1.

## Global Constraints

- No backend, accounts, login, database, API keys, analytics, or cookies. No dark mode.
- Never show sample, guessed, or default data as live. If weather, a route, or a verified fare is missing, show "Unavailable" or omit that mode. Never fall back to a fixed sample day or fabricated fare.
- Weather/AQI: Open-Meteo only. Requests use `forecast_days=1`, `timezone=auto`, timeout `7000 ms`. Show the Open-Meteo CC BY 4.0 link wherever weather or AQI appears.
- Routing: OSRM at `routing.openstreetmap.de` for car, bike, and foot. Bus: `https://api.reclaim.city/transit/v1/plan`. Delhi metro: `https://dmrc-rest-api.vercel.app/api/v2/journeys/plan`. Road classes: Overpass at `overpass-api.de`, fallback `overpass.kumi.systems`. Timeout `8000 ms` for routing, `10000 ms` for transit and Overpass.
- Fares come only from `src/data/fares.ts` (dated published tables with source URL and verified date) or a provider response. Walk and cycle cost ₹0. Any other mode without a verified fare is excluded from the best-option choice.
- Mode order for tie-breaks: `['walk', 'cycle', 'bus', 'metro', 'cab']`. Emission factors (kg CO₂ per passenger-km, DEFRA 2026 UK proxies): walk `0`, cycle `0`, bus `0.10151`, metro `0.01549`, cab `0.16152`. All trip values are round trip: `2 × one-way`.
- Active safety defaults: `{ rainBlockProb: 50, aqiBlock: 150, heatBlockC: 38 }`. Block active travel when AQI, temperature, or rain is missing too.
- Recommendations use real distance, duration, fare, CO₂, and exposure. Display only the one best option. Primary mode is a final tie-break only.
- Local storage keys: `vv:profile`, `vv:location`, `vv:destination`, `vv:trips`. All storage access uses `try/catch`.
- Currency uses `₹` and `en-IN`. Dates use `en-GB`. WCAG AA contrast (4.5:1), visible focus, labels on every control. Keyboard operable.
- Do not push or deploy. Commits are local.
- Run tests with `npx vitest run <file>`. Final checks: `npm test`, `npm run typecheck`, `npm run build`.

## Review Focus

1. **Weather or AQI request fails or returns null fields** — a user expects no invented temperature, AQI, or sample day, and active modes blocked when air data is missing. Tests: `loadToday` error and `activeBlockReason` null cases (Task 1), recommendation filtering (Tasks 6 and 7).
2. **High AQI, rain, heat, or cold** — a user expects walking and cycling removed and the best remaining mode shown instead. Tests: `activeBlockReason`, `recommend` with AQI 180, `planTrip` fallback to transit (Tasks 1, 6, 7).
3. **Unsupported city or missing fare table** — a user expects no guessed bus, metro, or taxi fare; paid modes without a verified fare must disappear. Tests: `oneWayFare` returns `null`, `recommend` ignores modes without quotes (Tasks 2, 6, 7).
4. **OSRM, Overpass, Reclaim, or DMRC fails** — a user expects the app to omit that mode or keep the fastest active route, never claim a cleaner route that was not computed. Tests: provider error returns `null`, exposure falls back to `fastest-only` (Tasks 3, 4, 5, 7).
5. **Month boundary, reload, or first visit** — a user expects onboarding to stay complete and the monthly dashboard to count only the selected month's entries. Tests: `summarizeMonth` drops other months and years, storage round-trips valid profile and trips (Task 8).

## File Structure

| Path | Responsibility |
|---|---|
| `src/lib/types.ts` | Today-only shared types: modes, weather, routes, fares, options, recommendation, profile |
| `src/lib/format.ts` | Rounding helpers, currency, duration, kg, km, short date, long date |
| `src/lib/modes.ts` | Five modes, labels, icons, emission factors, `co2RoundTrip` |
| `src/lib/safety.ts` | Active-mode block rules from today's weather |
| `src/lib/weather.ts` | Today's Open-Meteo forecast and CPCB AQI, no sample fallback |
| `src/lib/corridors.ts` | Preset cities with `fareCity` mapping, custom corridor builder |
| `src/data/fares.ts` | Dated official fare tables for Delhi and Mumbai with source URLs |
| `src/lib/fares.ts` | `oneWayFare`, `roundTripFare` |
| `src/lib/routing/osrm.ts` | OSRM route request and response parser |
| `src/lib/routing/transit.ts` | Reclaim bus journey request and parser |
| `src/lib/routing/metro.ts` | DMRC station lookup, metro journey request and parser |
| `src/lib/routing/overpass.ts` | One-query road class lookup and parser |
| `src/lib/exposure.ts` | Road multipliers, ventilation, inhaled dose, cleanest-route choice |
| `src/lib/recommend.ts` | Eligibility, best-option choice, savings versus solo cab |
| `src/lib/planTrip.ts` | Orchestrates providers into mode options and one recommendation |
| `src/lib/monthly.ts` | Trip log entry, month key, month summary, upsert |
| `src/lib/storage.ts` | Local storage read/write for profile and trips |
| `src/lib/onboarding.ts` | Primary-mode options and validation |
| `src/components/Onboarding.tsx` | Get Started page, setup page with primary-vehicle dropdown |
| `src/components/PrivacyPolicy.tsx` | Privacy policy page |
| `src/components/ControlsBar.tsx` | City presets, city search, today's weather status |
| `src/components/TodayCard.tsx` | Today's date, weather, temperature, AQI |
| `src/components/RecommendationCard.tsx` | The single best option, fare source, CO₂ saving, exposure badge |
| `src/components/MonthlyDashboard.tsx` | Monthly CO₂ cut, reduction rate, money saved, distance, days |
| `src/components/Co2ImpactDialog.tsx` | Responsive CO₂ impact dialog from the old app |
| `src/components/MathDrawer.tsx` | Data sources, formulas, road multipliers, fare tables, attribution |
| `src/components/MapPicker.tsx` | Leaflet origin/destination picker plus recommended route line |
| `src/App.tsx` | Profile gate, privacy view, weather/route effects, trip logging, layout |
| `src/styles.css` | Styles for new views; remove weekly-only styles |
| `index.html` | Title/meta updated to today's commute |

---

### Task 1: Today-only domain, weather, active safety, and weekly removal

**Files:**
- Rewrite: `src/lib/types.ts`, `src/lib/modes.ts`, `src/lib/format.ts`, `src/lib/weather.ts`, `src/lib/corridors.ts`, `src/lib/weather.test.ts`, `src/lib/modes.test.ts`, `src/App.tsx` (placeholder shell)
- Create: `src/lib/safety.ts`, `src/lib/safety.test.ts`, `docs/research/pollution-aware-navigation.md`
- Delete: `src/lib/{solver,summary,scenario,dayTable}.ts` and their `*.test.ts`; `src/components/{SummaryPanel,ParetoChart,DayCard,MathDrawer,ControlsBar,SplitFlapText,CountUp,WeekTape,RouteStrip,EmissionsCompare,VineCanvas}.tsx`; `src/components/SplitFlapText.css`
- Rewrite docs: `docs/SPEC.md`

**Interfaces:**
- Consumes: nothing.
- Produces: `ModeId`, `PrimaryMode`, `FareCity`, `LatLng`, `DayWeather`, `Corridor`, `Destination`, `WeatherThresholds`, `WeatherStatus`, `FareQuote`, `RouteStep`, `RouteResult`, `TransitJourney`, `ExposureResult`, `ModeOption`, `Recommendation`, `UserProfile` from `src/lib/types.ts`.
- `src/lib/modes.ts`: `MODE_IDS`, `MODES`, `MODE_BY_ID`, `DEFAULT_THRESHOLDS`, `co2RoundTrip(mode: ModeId, oneWayKm: number): number`.
- `src/lib/safety.ts`: `activeBlockReason(mode: 'walk' | 'cycle', weather: DayWeather, thresholds?: WeatherThresholds): string | null`.
- `src/lib/weather.ts`: `toIsoDate(d: Date): string`, `parseTodayWeather(forecast: ForecastPayload, air: AirPayload, dateIso: string): DayWeather`, `fetchTodayWeather(latitude: number, longitude: number, fetchImpl?: typeof fetch, timeoutMs?: number, now?: Date): Promise<DayWeather>`, `loadToday(latitude: number, longitude: number, fetchImpl?: typeof fetch, timeoutMs?: number, now?: Date): Promise<{ weather: DayWeather | null; status: 'live' | 'error' }>`, plus kept `geocodeCity`, `weatherInfo`, `aqiBand`, `cpcbAqiFromPollutants`.
- `src/lib/corridors.ts`: `CORRIDORS`, `CUSTOM_ROAD_SPEED_KMH` removed, `customCorridor(place: GeoPlace): Corridor`.

Exact types to put in `types.ts`:

```ts
export type ModeId = 'walk' | 'cycle' | 'bus' | 'metro' | 'cab';
export type PrimaryMode = ModeId;
export type FareCity = 'delhi' | 'mumbai';
export type WeatherStatus = 'loading' | 'live' | 'error';

export interface LatLng { latitude: number; longitude: number; }
export interface DayWeather {
  date: string;
  rainProb: number | null;
  tempMax: number | null;
  tempMin: number | null;
  aqi: number | null;
  pm25: number | null;
  weatherCode: number | null;
  source: 'live';
}
export interface Corridor {
  id: string; city: string; name: string;
  latitude: number; longitude: number;
  fareCity: FareCity | null;
}
export interface Destination { latitude: number; longitude: number; label: string; }
export interface WeatherThresholds { rainBlockProb: number; aqiBlock: number; heatBlockC: number; }
export interface GeoPlace { name: string; latitude: number; longitude: number; admin1?: string; }

export interface FareQuote { amount: number; operator: string; sourceUrl: string; verifiedOn: string; }
export interface RouteStep { distanceKm: number; durationMin: number; midpoint: LatLng; name: string; }
export interface RouteResult {
  distanceKm: number; durationMin: number;
  geometry: { type: 'LineString'; coordinates: [number, number][] };
  steps: RouteStep[];
}
export interface TransitJourney {
  mode: 'bus' | 'metro'; durationMin: number; distanceKm: number;
  summary: string; fareQuote: FareQuote | null;
}
export interface ExposureResult {
  route: RouteResult; doseUg: number | null; fastestDoseUg: number | null;
  reductionPct: number; extraMin: number;
  confidence: 'road-type-model' | 'fastest-only';
}
export interface ModeOption {
  mode: ModeId; distanceKm: number; durationMin: number;
  fareQuote: FareQuote | null; co2KgRoundTrip: number;
  exposure: ExposureResult | null; route: RouteResult | null; summary: string;
}
export interface Recommendation {
  best: ModeOption;
  baseline: { co2Kg: number; fare: number | null };
  savedCo2Kg: number; savedFare: number | null;
  evaluatedModes: ModeId[];
  blocked: { mode: ModeId; reason: string }[];
}
export interface UserProfile { primaryMode: PrimaryMode; onboardedAt: string; }
```

- [ ] **Step 1: Write failing tests for modes, safety, weather, and corridors**

`src/lib/modes.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { DEFAULT_THRESHOLDS, MODE_IDS, MODES, MODE_BY_ID, co2RoundTrip } from './modes';

describe('modes', () => {
  it('uses five modes in tie-break order', () => {
    expect(MODE_IDS).toEqual(['walk', 'cycle', 'bus', 'metro', 'cab']);
    expect(MODES).toHaveLength(5);
    expect(DEFAULT_THRESHOLDS).toEqual({ rainBlockProb: 50, aqiBlock: 150, heatBlockC: 38 });
  });
  it('uses exact DEFRA factors and round-trip CO2', () => {
    expect(MODE_BY_ID.walk.co2KgPerPassengerKm).toBe(0);
    expect(MODE_BY_ID.cycle.co2KgPerPassengerKm).toBe(0);
    expect(MODE_BY_ID.bus.co2KgPerPassengerKm).toBe(0.10151);
    expect(MODE_BY_ID.metro.co2KgPerPassengerKm).toBe(0.01549);
    expect(MODE_BY_ID.cab.co2KgPerPassengerKm).toBe(0.16152);
    expect(co2RoundTrip('cab', 14)).toBe(4.523);
    expect(co2RoundTrip('bus', 14)).toBe(2.842);
    expect(co2RoundTrip('metro', 14)).toBe(0.434);
    expect(co2RoundTrip('walk', 14)).toBe(0);
  });
});
```

`src/lib/safety.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { activeBlockReason } from './safety';

const day = {
  date: '2026-12-20', rainProb: 10, tempMax: 28, tempMin: 20,
  aqi: 60, pm25: 30, weatherCode: 1, source: 'live' as const,
};

describe('activeBlockReason', () => {
  it('allows active travel in clean weather', () => {
    expect(activeBlockReason('walk', day)).toBeNull();
    expect(activeBlockReason('cycle', day)).toBeNull();
  });
  it('blocks unsafe rain, AQI, heat, and cold', () => {
    expect(activeBlockReason('cycle', { ...day, rainProb: 50 })).toBe('Rain 50% — unsafe to walk or cycle');
    expect(activeBlockReason('cycle', { ...day, aqi: 150 })).toBe('AQI 150 — unhealthy to breathe hard');
    expect(activeBlockReason('walk', { ...day, tempMax: 38 })).toBe('Heat 38°C — heat risk');
    expect(activeBlockReason('walk', { ...day, tempMax: 5 })).toBe('Cold 5°C — icy risk');
  });
  it('blocks active travel when weather data is missing', () => {
    expect(activeBlockReason('walk', { ...day, rainProb: null })).toBe('Rain forecast unavailable — active travel blocked');
    expect(activeBlockReason('walk', { ...day, aqi: null })).toBe('Air quality unavailable — active travel blocked');
    expect(activeBlockReason('walk', { ...day, tempMax: null })).toBe('Temperature unavailable — active travel blocked');
  });
});
```

`src/lib/weather.test.ts`: rewrite to test only today.

```ts
import { describe, expect, it } from 'vitest';
import { geocodeCity, loadToday, parseTodayWeather, aqiBand, weatherInfo, cpcbAqiFromPollutants } from './weather';

const forecast = {
  daily: {
    time: ['2026-12-20'],
    temperature_2m_max: [29],
    temperature_2m_min: [17],
    precipitation_probability_max: [15],
    weather_code: [1],
  },
};
const air = {
  current: {
    time: '2026-12-20T09:00', us_aqi: 88, pm2_5: 32, pm10: 60,
    nitrogen_dioxide: 20, sulphur_dioxide: 5, carbon_monoxide: 500, ozone: 40,
  },
  hourly: { time: [], us_aqi: [], pm2_5: [] },
};

describe('today weather', () => {
  it('parses only today with live values', () => {
    const day = parseTodayWeather(forecast, air, '2026-12-20');
    expect(day.date).toBe('2026-12-20');
    expect(day.tempMax).toBe(29);
    expect(day.tempMin).toBe(17);
    expect(day.rainProb).toBe(15);
    expect(day.pm25).toBe(32);
    expect(day.aqi).toBe(60); // max CPCB sub-index: PM2.5 32 -> 53, PM10 60 -> 60, NO2 20 -> 25
  });
});
```

Also test:

```ts
it('keeps missing fields null and never invents defaults', () => {
  const day = parseTodayWeather(
    { daily: { time: ['2026-12-20'], temperature_2m_max: [null], temperature_2m_min: [null], precipitation_probability_max: [null], weather_code: [null] } },
    { current: { time: '2026-12-20T09:00' } },
    '2026-12-20',
  );
  expect(day.tempMax).toBeNull();
  expect(day.tempMin).toBeNull();
  expect(day.rainProb).toBeNull();
  expect(day.aqi).toBeNull();
  expect(day.pm25).toBeNull();
  expect(day.weatherCode).toBeNull();
});
it('throws when today is missing from the forecast', () => {
  expect(() => parseTodayWeather({ daily: { time: ['2026-12-21'] } }, {}, '2026-12-20')).toThrow('Today forecast missing');
});
it('returns an error state and no fake day when the network fails', async () => {
  const fail = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
  expect(await loadToday(28.6, 77.2, fail)).toEqual({ weather: null, status: 'error' });
});
```

Keep tests for `aqiBand`, `weatherInfo`, `geocodeCity`, and CPCB breakpoints from the old `weather.test.ts`; delete tests for `pickNextWeekdays`, `sampleWeek`, `parseOpenMeteo`, and `loadWeek`.

Add to `src/lib/format.test.ts` (or create it): `formatLongDate('2026-12-20')` is `'Sunday, 20 December 2026'`; `formatKm(14.234)` is `'14.2 km'`; round helpers `round1(1.25) === 1.3`, `round2(1.005) === 1.01`, `round3(1.0005) === 1.001`.

- [ ] **Step 2: Run the new tests and confirm they fail**

Run: `npx vitest run src/lib/safety.test.ts src/lib/weather.test.ts src/lib/modes.test.ts`
Expected: FAIL because the new exports and types do not exist yet.

- [ ] **Step 3: Implement types, modes, safety, weather, corridors, and format**

- `modes.ts`: five modes with labels `'Walk' / 'Cycle' / 'Bus' / 'Metro' / 'Car / taxi'` and icons `'🚶' / '🚲' / '🚌' / '🚇' / '🚕'`. `co2RoundTrip` returns `round3(2 * oneWayKm * factor)`.
- `safety.ts`: order of checks: rain missing, rain ≥ threshold, AQI missing, AQI ≥ threshold, temperature missing, heat ≥ threshold, cold ≤ 5. Return the exact strings in the tests; otherwise `null`. Use both `walk` and `cycle` with the same rules.
- `weather.ts`: `loadToday` makes two requests in parallel:
  - `https://api.open-meteo.com/v1/forecast` with `daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code`, `forecast_days=1`, `timezone=auto`.
  - `https://air-quality-api.open-meteo.com/v1/air-quality` with `current=us_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone`, `hourly=us_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone`, `forecast_days=1`, `timezone=auto`.
  - Use the first daily date as `dateIso`. `parseTodayWeather` reads `current` first: run `cpcbAqiFromPollutants` with `carbon_monoxide / 1000`; fall back to current `us_aqi`, then hourly indices for 09:00, 12:00, 15:00, then the first hourly index for that date. Never read another date. `pm25` comes from current `pm2_5`, else the matching hourly date/hour, else `null`.
  - Keep `geocodeCity` and `cpcbAqiFromPollutants` as-is. Remove all week, sample, and scenario code.
- `corridors.ts`: keep the nine preset cities. Delhi gets `fareCity: 'delhi'`, Mumbai gets `fareCity: 'mumbai'`, all others `null`. Remove `oneWayKm` and `roadSpeedKmh`. `customCorridor(place)` returns `{ id: 'custom', city: place.name, name: place.admin1 ? \`${place.name}, ${place.admin1}\` : place.name, latitude, longitude, fareCity: null }`.
- `format.ts`: export `round1`, `round2`, `round3`, `formatLongDate`, `formatKm`; keep `formatCurrency`, `formatDuration`, `formatKg`, `formatDateShort`.
- Copy `~/Downloads/newconcept.md` to `docs/research/pollution-aware-navigation.md`. Rewrite `docs/SPEC.md` with the section titles: Goal, Today-only weather, Verified fares, Real routing providers, Pollution-aware active routing, Best-option rule, Monthly dashboard, Onboarding and privacy, Data honesty, Acceptance criteria. Copy the values and rules from this plan into it; remove weekly solver, Pareto, crunch, scenario, and 7-day rules.
- Replace `src/App.tsx` with a minimal shell (masthead, `main` text "Today's commute", footer with Open-Meteo attribution) so the old weekly UI cannot compile against the deleted modules. Keep `MapPicker.tsx` untouched for now; it is not imported by the shell.

- [ ] **Step 4: Run tests and build**

Run: `npx vitest run src/lib/safety.test.ts src/lib/weather.test.ts src/lib/modes.test.ts src/lib/format.test.ts && npm run build`
Expected: all listed tests PASS; build completes with no TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add -A docs src index.html
git commit -m "refactor: remove weekly planner and add today-only weather and safety rules"
```

---

### Task 2: Verified fare tables for Delhi and Mumbai

**Files:**
- Create: `src/data/fares.ts`, `src/lib/fares.ts`, `src/lib/fares.test.ts`

**Interfaces:**
- Consumes: `FareCity`, `ModeId`, `FareQuote` from `src/lib/types.ts` (Task 1).
- Produces: `CityFares`, `CITY_FARES` from `src/data/fares.ts`; `oneWayFare(city: FareCity | null, mode: ModeId, oneWayKm: number, date: Date): FareQuote | null`, `roundTripFare(city: FareCity | null, mode: ModeId, oneWayKm: number, date: Date): FareQuote | null` from `src/lib/fares.ts`.

Fare rules (one-way, adult):

| City | Mode | Operator | Values | Source |
|---|---|---|---|---|
| Delhi | bus | DTC ordinary city bus | ≤4 km ₹5; >4–10 ₹10; >10 ₹15 | `https://www.delhitourism.gov.in/transport/city_bus.html` |
| Delhi | metro | Delhi Metro (DMRC) | Mon–Sat: ≤2 ₹10; >2–5 ₹20; >5–12 ₹30; >12–21 ₹40; >21–32 ₹50; >32 ₹60. Sunday: ≤2 ₹10; >2–5 ₹10; >5–12 ₹20; >12–21 ₹30; >21–32 ₹40; >32 ₹50 | `https://new.delhimetrorail.com/en/fare` |
| Delhi | cab | Delhi AC taxi | first 1 km ₹40, then ₹20/km | `https://transport.delhi.gov.in/sites/default/files/Transport/circulars-orders/output.pdf` |
| Mumbai | bus | BEST non-AC bus | ≤5 ₹10; ≤10 ₹15; ≤15 ₹20; ≤20 ₹30; then +₹5 per 5 km through 50 (₹35, ₹40, ₹45, ₹50, ₹55, ₹60); beyond 50 km: ₹60 + ₹5 × ceil((km − 50)/5) | `https://www.hindustantimes.com/cities/mumbai-news/best-fares-hiked-from-today-to-generate-rs-590-crore-annually-101746731365981.html` |
| Mumbai | cab | Mumbai black-and-yellow taxi (non-AC) | first 1.5 km ₹33, then ₹21.90/km, rounded to the nearest rupee | `https://transport.maharashtra.gov.in/Site/Upload/GR/Metered_Taxi_Tariff_Card.pdf` |

All entries have `verifiedOn: '2026-12-20'`. Delhi metro has no Mumbai entry; Mumbai has no metro entry.

- [ ] **Step 1: Write failing fare tests**

`src/lib/fares.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { oneWayFare, roundTripFare } from './fares';

const monday = new Date(2026, 11, 21);
const sunday = new Date(2026, 11, 20);

describe('oneWayFare', () => {
  it('uses Delhi bus slabs', () => {
    expect(oneWayFare('delhi', 'bus', 4, monday)?.amount).toBe(5);
    expect(oneWayFare('delhi', 'bus', 10, monday)?.amount).toBe(10);
    expect(oneWayFare('delhi', 'bus', 14, monday)?.amount).toBe(15);
  });
  it('uses Delhi metro weekday and Sunday slabs', () => {
    expect(oneWayFare('delhi', 'metro', 14, monday)?.amount).toBe(40);
    expect(oneWayFare('delhi', 'metro', 14, sunday)?.amount).toBe(30);
  });
  it('uses Delhi AC taxi meter', () => {
    expect(oneWayFare('delhi', 'cab', 14, monday)?.amount).toBe(300);
    expect(roundTripFare('delhi', 'cab', 14, monday)?.amount).toBe(600);
  });
  it('uses Mumbai BEST and taxi tables', () => {
    expect(oneWayFare('mumbai', 'bus', 12, monday)?.amount).toBe(20);
    expect(oneWayFare('mumbai', 'bus', 55, monday)?.amount).toBe(65);
    expect(oneWayFare('mumbai', 'cab', 5, monday)?.amount).toBe(110);
    expect(roundTripFare('mumbai', 'bus', 12, monday)?.amount).toBe(40);
  });
  it('returns zero for walk and cycle and null when no table exists', () => {
    expect(oneWayFare('delhi', 'walk', 2, monday)?.amount).toBe(0);
    expect(oneWayFare('delhi', 'cycle', 2, monday)?.amount).toBe(0);
    expect(oneWayFare(null, 'bus', 5, monday)).toBeNull();
    expect(oneWayFare('mumbai', 'metro', 5, monday)).toBeNull();
  });
  it('carries operator and source URL', () => {
    const q = oneWayFare('delhi', 'metro', 14, monday);
    expect(q?.operator).toBe('Delhi Metro (DMRC)');
    expect(q?.sourceUrl).toBe('https://new.delhimetrorail.com/en/fare');
    expect(q?.verifiedOn).toBe('2026-12-20');
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npx vitest run src/lib/fares.test.ts`
Expected: FAIL because `./fares` cannot be resolved.

- [ ] **Step 3: Implement `src/data/fares.ts` and `src/lib/fares.ts`**

Use typed rule shapes: `Slab { maxKm: number; fare: number }`, `BusRule { operator; sourceUrl; verifiedOn; slabs: Slab[]; beyond?: { afterKm: number; baseFare: number; per5Km: number } }`, `MetroRule { ...; weekday: Slab[]; sundayHoliday: Slab[] }`, `CabRule { ...; firstKm: number; firstFare: number; perKm: number }`, `CityFares { city: FareCity; bus?: BusRule; metro?: MetroRule; cab?: CabRule }`, `CITY_FARES: Record<FareCity, CityFares>`.

`oneWayFare`: walk/cycle return `{ amount: 0, operator: 'No fare', sourceUrl: '', verifiedOn: '' }`; otherwise find the city rule and mode rule; return `null` if absent. Select the first slab where `oneWayKm <= maxKm`; for Mumbai bus with `beyond`, use `baseFare + per5Km * Math.ceil((oneWayKm - afterKm) / 5)` when `oneWayKm > afterKm`. Metro uses `date.getDay() === 0` for the Sunday table. Cab is `firstFare + perKm * Math.max(0, oneWayKm - firstKm)`. Round to the nearest rupee with `Math.round`. `roundTripFare` doubles the one-way amount and keeps the same metadata.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/fares.test.ts`
Expected: 6 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/data/fares.ts src/lib/fares.ts src/lib/fares.test.ts
git commit -m "feat: add verified Delhi and Mumbai fare tables"
```

---

### Task 3: Real OSRM car, bike, and foot routing

**Files:**
- Create: `src/lib/routing/osrm.ts`, `src/lib/routing/osrm.test.ts`

**Interfaces:**
- Consumes: `LatLng`, `RouteResult`, `RouteStep` from `src/lib/types.ts` (Task 1).
- Produces: `TravelProfile = 'car' | 'bike' | 'foot'`, `parseOsrmRoutes(payload: unknown): RouteResult[]`, `fetchOsrmRoutes(profile: TravelProfile, origin: LatLng, destination: LatLng, fetchImpl?: typeof fetch, timeoutMs?: number): Promise<RouteResult[]>`, `clearOsrmCache(): void`.

- [ ] **Step 1: Write failing OSRM tests**

`src/lib/routing/osrm.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { fetchOsrmRoutes, parseOsrmRoutes } from './osrm';

const payload = {
  code: 'Ok',
  routes: [{
    distance: 17480,
    duration: 13992,
    geometry: { type: 'LineString', coordinates: [[77.21, 28.63], [77.31, 28.54]] },
    legs: [{ steps: [
      { distance: 8700, duration: 5400, name: 'Outer Circle', geometry: { coordinates: [[77.21, 28.63], [77.25, 28.58]] } },
      { distance: 8780, duration: 8592, name: 'Noida Link Road', geometry: { coordinates: [[77.25, 28.58], [77.31, 28.54]] } },
    ] }],
  }],
};

describe('OSRM', () => {
  it('parses distance, duration, geometry, and step midpoints', () => {
    const routes = parseOsrmRoutes(payload);
    expect(routes).toHaveLength(1);
    expect(routes[0].distanceKm).toBe(17.48);
    expect(routes[0].durationMin).toBe(233.2);
    expect(routes[0].steps).toHaveLength(2);
    expect(routes[0].steps[0]).toMatchObject({ distanceKm: 8.7, durationMin: 90, name: 'Outer Circle' });
  });
  it('throws on an empty route', () => {
    expect(() => parseOsrmRoutes({ code: 'NoRoute', routes: [] })).toThrow('No route found');
  });
  it('requests foot and bike alternatives from the FOSSGIS hosts', async () => {
    let seen = '';
    const fakeFetch = (async (input: RequestInfo | URL) => {
      seen = String(input);
      return { ok: true, json: async () => payload } as Response;
    }) as unknown as typeof fetch;
    await fetchOsrmRoutes('foot', { latitude: 28.63, longitude: 77.21 }, { latitude: 28.54, longitude: 77.31 }, fakeFetch);
    expect(seen).toContain('https://routing.openstreetmap.de/routed-foot/route/v1/driving/77.21,28.63;77.31,28.54');
    expect(seen).toContain('alternatives=2');
    expect(seen).toContain('steps=true');
    expect(seen).toContain('overview=full');
    expect(seen).toContain('geometries=geojson');
  });
  it('rejects when OSRM returns a non-OK HTTP status', async () => {
    const failing = (async () => ({ ok: false, status: 503 } as Response)) as unknown as typeof fetch;
    await expect(fetchOsrmRoutes('car', { latitude: 1, longitude: 1 }, { latitude: 2, longitude: 2 }, failing)).rejects.toThrow('OSRM request failed');
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npx vitest run src/lib/routing/osrm.test.ts`
Expected: FAIL because `./osrm` cannot be resolved.

- [ ] **Step 3: Implement `src/lib/routing/osrm.ts`**

- Host map: `car -> routed-car`, `bike -> routed-bike`, `foot -> routed-foot`. URL is `https://routing.openstreetmap.de/${host}/route/v1/driving/${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}` with `alternatives` = `0` for car and `2` for bike/foot, `steps=true`, `overview=full`, `geometries=geojson`.
- Parse `code === 'Ok'` and a non-empty `routes` array, else throw `'No route found'`. For each route: `distanceKm = round2(distance / 1000)`, `durationMin = round1(duration / 60)`, copy geometry, and map each step in each leg to `RouteStep` using `distance / 1000`, `duration / 60`, `name`, and the midpoint coordinate of the step geometry (the coordinate at `Math.floor(coords.length / 2)`; if the step geometry is missing, use the route midpoint). Return all routes in OSRM order; the first is the fastest.
- Use an `AbortController` with `timeoutMs` default `8000`. Non-OK HTTP throws `'OSRM request failed'`. Add a 10-minute in-memory cache keyed by profile and rounded coordinates (5 decimals); export `clearOsrmCache()` for tests.
- Run test; expected 4 tests PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lib/routing/osrm.ts src/lib/routing/osrm.test.ts
git commit -m "feat: add real OSRM routing for car, bike, and foot"
```

---

### Task 4: Real bus and Delhi Metro journeys

**Files:**
- Create: `src/lib/routing/transit.ts`, `src/lib/routing/transit.test.ts`, `src/lib/routing/metro.ts`, `src/lib/routing/metro.test.ts`, `scripts/build-dmrc-stations.mjs`, `src/data/dmrc-stations.json`

**Interfaces:**
- Consumes: `LatLng`, `TransitJourney`, `FareQuote` from `src/lib/types.ts` (Task 1); `round1` from `src/lib/format.ts` (Task 1).
- Produces:
  - `transit.ts`: `istClock(date: Date): string`, `parseBusPlan(payload: unknown, distanceKm: number): TransitJourney | null`, `fetchBusJourney(system: 'delhi' | 'mumbai', origin: LatLng, destination: LatLng, now: Date, distanceKm: number, fetchImpl?: typeof fetch, timeoutMs?: number): Promise<TransitJourney | null>`.
  - `metro.ts`: `interface DmrcStation { code: string; name: string; latitude: number; longitude: number }`, `METRO_MAX_ACCESS_KM = 3`, `nearestStation(stations: DmrcStation[], point: LatLng): { station: DmrcStation; distanceKm: number }`, `parseMetroJourney(payload: unknown): TransitJourney | null`, `fetchMetroJourney(origin: LatLng, destination: LatLng, now: Date, fetchImpl?: typeof fetch, timeoutMs?: number): Promise<TransitJourney | null>`.

- [ ] **Step 1: Write failing transit tests**

`src/lib/routing/transit.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { fetchBusJourney, istClock, parseBusPlan } from './transit';

const plan = {
  options: [{
    label: 'Best', total_min: 86, legs: [
      { walk_min: 6, role: 'access' },
      { bus: '433', towards: 'Badarpur Border' },
      { walk_min: 1, role: 'change' },
      { bus: '465', towards: 'Madanpur Khadar' },
    ],
  }],
};

describe('bus transit', () => {
  it('formats Indian local time as HH:MM', () => {
    expect(istClock(new Date('2026-12-20T03:30:00Z'))).toBe('09:00');
  });
  it('parses the best bus option', () => {
    expect(parseBusPlan(plan, 14)).toMatchObject({
      mode: 'bus', durationMin: 86, distanceKm: 14, summary: 'Bus 433 → 465', fareQuote: null,
    });
  });
  it('returns null when no journey or the request fails', async () => {
    expect(parseBusPlan({ options: [] }, 14)).toBeNull();
    const fail = (async () => { throw new Error('down'); }) as unknown as typeof fetch;
    expect(await fetchBusJourney('delhi', { latitude: 28.63, longitude: 77.21 }, { latitude: 28.54, longitude: 77.31 }, new Date('2026-12-20T03:30:00Z'), 14, fail)).toBeNull();
  });
  it('calls the Reclaim plan endpoint', async () => {
    let seen = '';
    const fakeFetch = (async (input: RequestInfo | URL) => {
      seen = String(input);
      return { ok: true, json: async () => plan } as Response;
    }) as unknown as typeof fetch;
    await fetchBusJourney('mumbai', { latitude: 19.11, longitude: 72.86 }, { latitude: 19.06, longitude: 72.87 }, new Date('2026-12-20T03:30:00Z'), 9, fakeFetch);
    expect(seen).toContain('https://api.reclaim.city/transit/v1/plan?system=mumbai&from=19.11,72.86&to=19.06,72.87&time=09:00');
  });
});
```

`src/lib/routing/metro.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { METRO_MAX_ACCESS_KM, nearestStation, parseMetroJourney } from './metro';

const stations = [
  { code: 'RCK', name: 'RAJIV CHOWK', latitude: 28.6328, longitude: 77.2197 },
  { code: 'CL', name: 'CIVIL LINES', latitude: 28.6769, longitude: 77.2250 },
];
const journey = {
  service_available: true,
  total_time: '10 mins',
  total_distance_km: 5.36,
  fare: { applicable: 22 },
  legs: [{ line_name: 'Yellow Line' }],
};

describe('Delhi Metro', () => {
  it('finds the nearest station and rejects stations over 3 km away', () => {
    expect(METRO_MAX_ACCESS_KM).toBe(3);
    expect(nearestStation(stations, { latitude: 28.6315, longitude: 77.2167 }).station.code).toBe('RCK');
    expect(nearestStation(stations, { latitude: 28.9, longitude: 77.5 }).distanceKm).toBeGreaterThan(3);
  });
  it('parses real time, distance, and fare', () => {
    expect(parseMetroJourney(journey)).toMatchObject({
      mode: 'metro', durationMin: 10, distanceKm: 5.36, summary: 'Yellow Line',
    });
    expect(parseMetroJourney(journey)?.fareQuote).toMatchObject({ amount: 22, operator: 'Delhi Metro (DMRC)' });
  });
  it('returns null when service is unavailable', () => {
    expect(parseMetroJourney({ ...journey, service_available: false })).toBeNull();
  });
});
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `npx vitest run src/lib/routing/transit.test.ts src/lib/routing/metro.test.ts`
Expected: FAIL because the modules do not exist.

- [ ] **Step 3: Implement transit and metro providers and the station snapshot script**

- `transit.ts`: `istClock` uses `Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false })`. Request `https://api.reclaim.city/transit/v1/plan` with `system`, `from` = `lat,lon`, `to` = `lat,lon`, `time` = `istClock(now)`. `parseBusPlan` picks the option with `label === 'Best'` or `options[0]`; returns `null` if missing or `total_min` is not a number. `summary` is `'Bus ' + bus numbers joined by ' → '`; ignore non-bus legs. Use `distanceKm` passed in as the fare distance. Catch all errors in `fetchBusJourney` and return `null`. Timeout `10000 ms`.
- `scripts/build-dmrc-stations.mjs`: call `https://dmrc-rest-api.vercel.app/api/v1/dmrc/lines`, collect `line_code`; fetch `/api/v1/dmrc/lines/{line_code}/stations` for each unique station code; fetch `/api/v1/dmrc/stations/{station_code}`; keep `{ code, name: station_name, latitude, longitude }`; write sorted JSON to `src/data/dmrc-stations.json`. Add `"build:dmrc-stations": "node scripts/build-dmrc-stations.mjs"` to `package.json`. Run it once and commit the generated JSON. If the script cannot finish, stop and report the failing endpoint; do not invent station coordinates.
- `metro.ts`: import the station JSON. `nearestStation` uses haversine. `fetchMetroJourney` returns `null` for non-Delhi cities (the caller only calls it for Delhi), same nearest station, access over `METRO_MAX_ACCESS_KM`, or any failure. Request `https://dmrc-rest-api.vercel.app/api/v2/journeys/plan` with `from_station_code`, `to_station_code`, `journey_time` = `now.toISOString()`. Parse: require `service_available === true`; `durationMin = round1(Number(String(total_time).match(/\d+(\.\d+)?/)?.[0] ?? NaN))`, return `null` if not finite; `distanceKm = round2(total_distance_km)`; `fareQuote = { amount: Math.round(fare.applicable), operator: 'Delhi Metro (DMRC)', sourceUrl: 'https://dmrc-rest-api.vercel.app/', verifiedOn: '2026-12-20' }`; `summary = legs.map(l => l.line_name).filter(Boolean).join(' → ')`. Timeout `10000 ms`; catch errors and return `null`.
- Run tests; expected 7 tests PASS.

- [ ] **Step 4: Commit**

```bash
git add package.json scripts src/data/dmrc-stations.json src/lib/routing/transit.ts src/lib/routing/transit.test.ts src/lib/routing/metro.ts src/lib/routing/metro.test.ts
git commit -m "feat: add real bus and Delhi Metro journey providers"
```

---

### Task 5: Pollution-aware active routing from the concept

**Files:**
- Create: `src/lib/routing/overpass.ts`, `src/lib/routing/overpass.test.ts`, `src/lib/exposure.ts`, `src/lib/exposure.test.ts`

**Interfaces:**
- Consumes: `LatLng`, `RouteResult`, `ExposureResult` from `src/lib/types.ts`; `round1` from `src/lib/format.ts`.
- Produces:
  - `overpass.ts`: `ROAD_MULTIPLIERS`, `roadMultiplier(highway: string | null): number`, `parseRoadMultipliers(points: LatLng[], payload: unknown): number[]`, `fetchRoadMultipliers(points: LatLng[], fetchImpl?: typeof fetch, timeoutMs?: number): Promise<{ multipliers: number[]; available: boolean }>`.
  - `exposure.ts`: `VENTILATION_M3_PER_MIN`, `sampleRoutePoints(geometry: RouteResult['geometry'], maxPoints?: number): LatLng[]`, `routeDoseUg(route: RouteResult, pm25: number, mode: 'walk' | 'cycle', multipliers: number[]): number`, `selectCleanRoute(mode: 'walk' | 'cycle', routes: RouteResult[], pm25: number | null, multipliersByRoute: number[][]): ExposureResult`, `computeCleanRoute(mode: 'walk' | 'cycle', routes: RouteResult[], pm25: number | null, fetchImpl?: typeof fetch, timeoutMs?: number): Promise<ExposureResult>`.

Road multipliers (exact, from the concept): `trunk`/`primary` `1.45`, `secondary` `1.20`, `tertiary`/`unclassified` `1.00`, `residential`/`living_street` `0.80`, `cycleway`/`footway`/`path`/`park` `0.65`; unknown or missing is `1.00`. Ventilation: walk `0.015`, cycle `0.035` m³/min. No slope adjustment; the math drawer says so.

- [ ] **Step 1: Write failing exposure tests**

`src/lib/exposure.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { VENTILATION_M3_PER_MIN, routeDoseUg, selectCleanRoute } from './exposure';
import { ROAD_MULTIPLIERS, roadMultiplier } from './routing/overpass';
import type { RouteResult } from './types';

const route = (durationMin: number): RouteResult => ({
  distanceKm: 2, durationMin,
  geometry: { type: 'LineString', coordinates: [[77.21, 28.63], [77.22, 28.63]] },
  steps: [],
});

describe('exposure math', () => {
  it('uses the concept road multipliers', () => {
    expect(ROAD_MULTIPLIERS.primary).toBe(1.45);
    expect(roadMultiplier('secondary')).toBe(1.2);
    expect(roadMultiplier('residential')).toBe(0.8);
    expect(roadMultiplier('cycleway')).toBe(0.65);
    expect(roadMultiplier('service')).toBe(1);
    expect(roadMultiplier(null)).toBe(1);
  });
  it('computes inhaled dose with ventilation and duration', () => {
    expect(VENTILATION_M3_PER_MIN).toEqual({ walk: 0.015, cycle: 0.035 });
    expect(routeDoseUg(route(20), 100, 'walk', [1.45, 1.45])).toBeCloseTo(43.5, 5);
    expect(routeDoseUg(route(20), 100, 'cycle', [1.45, 1.45])).toBeCloseTo(101.5, 5);
  });
  it('picks a cleaner alternative within 25 percent extra time and 10 percent dose cut', () => {
    const fastest = route(20);
    const alt = route(23);
    const clean = selectCleanRoute('cycle', [fastest, alt], 100, [[1.45, 1.45], [0.8, 0.8]]);
    expect(clean.route).toEqual(alt);
    expect(clean.extraMin).toBe(3);
    expect(clean.reductionPct).toBe(36.6);
    expect(clean.confidence).toBe('road-type-model');
  });
  it('rejects detours over 1.25 times fastest time', () => {
    const out = selectCleanRoute('cycle', [route(20), route(27)], 100, [[1.45, 1.45], [0.65, 0.65]]);
    expect(out.route.durationMin).toBe(20);
  });
  it('keeps the fastest route when dose savings are under 10 percent', () => {
    const out = selectCleanRoute('cycle', [route(20), route(21)], 100, [[1.0, 1.0], [0.90, 0.90]]);
    expect(out.route.durationMin).toBe(20);
    expect(out.reductionPct).toBe(0);
  });
  it('falls back to fastest-only without PM2.5', () => {
    const out = selectCleanRoute('walk', [route(20)], null, []);
    expect(out).toMatchObject({ route: route(20), doseUg: null, confidence: 'fastest-only' });
  });
});
```

Add `src/lib/routing/overpass.test.ts` with a test that `parseRoadMultipliers` matches points to a `primary` way and a `residential` way and returns `[1.45, 0.8]`. Assert that a 500 error from the fetch makes `fetchRoadMultipliers` return `{ multipliers: points.map(() => 1), available: false }`.

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npx vitest run src/lib/exposure.test.ts src/lib/routing/overpass.test.ts`
Expected: FAIL because the modules do not exist.

- [ ] **Step 3: Implement overpass and exposure**

- `overpass.ts`: build one query with all points: `[out:json][timeout:10];` then one `way(around:25,lat,lon)["highway"];` per point, then `out tags geom;`. POST to `https://overpass-api.de/api/interpreter` with `Content-Type: application/x-www-form-urlencoded` and body `data=${encodeURIComponent(query)}`; on failure try `https://overpass.kumi.systems/api/interpreter`; on failure return `{ multipliers: points.map(() => 1), available: false }`. Parse `elements`: each way has `tags.highway` and `geometry` nodes. For each input point, find the nearest way node across all returned ways and use that way's `tags.highway`; no match uses `null` -> multiplier `1`. Use abort timeout `9000 ms`.
- `exposure.ts`:
  - `sampleRoutePoints`: walk the LineString by cumulative haversine distance; return `maxPoints` (default 20) evenly spaced points including the first and last.
  - `routeDoseUg`: `pm25 * (sum(multipliers) / multipliers.length) * VENTILATION_M3_PER_MIN[mode] * route.durationMin`.
  - `selectCleanRoute`: if `routes.length === 0` throw `'No active route'`. Identify `fastest = routes[0]` (OSRM orders fastest first). If `pm25 == null` or `multipliersByRoute[0]` is missing, return `{ route: fastest, doseUg: null, fastestDoseUg: null, reductionPct: 0, extraMin: 0, confidence: 'fastest-only' }`. Compute each route's dose (use `1` multipliers if a route's list is missing). Filter alternatives to `durationMin <= fastest.durationMin * 1.25 + 1e-9`. Pick lowest dose; tie prefers lower duration. If `fastestDose === 0` or `(1 - bestDose / fastestDose) * 100 < 10`, choose `fastest` with `reductionPct: 0`. Otherwise chosen alternative; `reductionPct = round1((1 - bestDose / fastestDose) * 100)`, `extraMin = round1(best.durationMin - fastest.durationMin)`, `doseUg = round1(bestDose)`, `fastestDoseUg = round1(fastestDose)`, `confidence: 'road-type-model'`.
  - `computeCleanRoute`: if `pm25 == null` or `routes.length <= 1`, return `selectCleanRoute(...)` with no network. Otherwise sample all routes, concatenate points, call `fetchRoadMultipliers` once, split results back per route, and if `!available` return `{ route: routes[0], doseUg: null, fastestDoseUg: null, reductionPct: 0, extraMin: 0, confidence: 'fastest-only' }`; else return `selectCleanRoute`.
- Run tests; expected all PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lib/routing/overpass.ts src/lib/routing/overpass.test.ts src/lib/exposure.ts src/lib/exposure.test.ts
git commit -m "feat: add pollution-aware active route exposure model"
```

---

### Task 6: Best-option recommender

**Files:**
- Create: `src/lib/recommend.ts`, `src/lib/recommend.test.ts`

**Interfaces:**
- Consumes: `ModeOption`, `Recommendation`, `PrimaryMode`, `DayWeather`, `WeatherThresholds`, `ModeId` from `src/lib/types.ts`; `MODE_IDS`, `co2RoundTrip` from `src/lib/modes.ts`; `activeBlockReason` from `src/lib/safety.ts`; `round2`, `round3` from `src/lib/format.ts`.
- Produces: `WALK_MAX_KM = 3`, `CYCLE_MAX_KM = 15`, `GREEN_WINDOW_MIN = 15`, `isModeEligible(mode: ModeId, oneWayKm: number): boolean`, `pickBestOption(options: ModeOption[], primaryMode: PrimaryMode): ModeOption | null`, `recommend(options: ModeOption[], input: { weather: DayWeather | null; thresholds?: WeatherThresholds; primaryMode: PrimaryMode }): Recommendation | null`.

- [ ] **Step 1: Write failing recommender tests**

`src/lib/recommend.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { isModeEligible, pickBestOption, recommend } from './recommend';
import type { DayWeather, ModeOption } from './types';

const clear: DayWeather = {
  date: '2026-12-20', rainProb: 10, tempMax: 28, tempMin: 20,
  aqi: 60, pm25: 30, weatherCode: 1, source: 'live',
};
const quote = (amount: number) => ({ amount, operator: 'test', sourceUrl: 'https://example.test', verifiedOn: '2026-12-20' });
const option = (mode: ModeOption['mode'], durationMin: number, fare: number, co2: number): ModeOption => ({
  mode, distanceKm: 14, durationMin, fareQuote: quote(fare), co2KgRoundTrip: co2,
  exposure: null, route: null, summary: '',
});

describe('recommend', () => {
  it('applies distance limits to walk and cycle', () => {
    expect(isModeEligible('walk', 3)).toBe(true);
    expect(isModeEligible('walk', 3.1)).toBe(false);
    expect(isModeEligible('cycle', 15)).toBe(true);
    expect(isModeEligible('cycle', 15.1)).toBe(false);
    expect(isModeEligible('cab', 200)).toBe(true);
  });
  it('picks the lowest-CO2 option within 15 minutes of the fastest', () => {
    const options = [option('cab', 60, 600, 4.523), option('metro', 75, 80, 0.434), option('bus', 95, 30, 2.842)];
    expect(pickBestOption(options, 'walk')?.mode).toBe('metro');
  });
  it('blocks active modes on bad air and falls back to transit', () => {
    const options = [option('cycle', 40, 0, 0), option('metro', 75, 80, 0.434)];
    const rec = recommend(options, { weather: { ...clear, aqi: 180 }, primaryMode: 'cycle' });
    expect(rec?.best.mode).toBe('metro');
    expect(rec?.blocked).toEqual([{ mode: 'cycle', reason: 'AQI 180 — unhealthy to breathe hard' }]);
  });
  it('returns null when no option is usable', () => {
    expect(recommend([option('walk', 30, 0, 0)], { weather: null, primaryMode: 'walk' })).toBeNull();
  });
  it('uses primary mode only as a final tie-break', () => {
    const a = option('walk', 30, 0, 0);
    const b = option('cycle', 30, 0, 0);
    expect(pickBestOption([a, b], 'cycle')?.mode).toBe('cycle');
    expect(pickBestOption([a, b], 'bus')?.mode).toBe('walk');
  });
  it('computes savings against a solo cab at the best option distance', () => {
    const rec = recommend([option('cab', 60, 600, 4.523), option('metro', 75, 80, 0.434)], { weather: clear, primaryMode: 'metro' });
    expect(rec?.savedCo2Kg).toBe(4.089);
    expect(rec?.savedFare).toBe(520);
    expect(rec?.baseline).toEqual({ co2Kg: 4.523, fare: 600 });
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npx vitest run src/lib/recommend.test.ts`
Expected: FAIL because `./recommend` cannot be resolved.

- [ ] **Step 3: Implement `src/lib/recommend.ts`**

- `isModeEligible`: walk `oneWayKm > 0 && oneWayKm <= 3`; cycle `oneWayKm > 0 && oneWayKm <= 15`; bus/metro/cab `oneWayKm > 0`.
- `pickBestOption`: return `null` for empty input. `fastest = min(durationMin)`. `window = options.filter(o => o.durationMin <= fastest + 15 + 1e-9)`. Sort by `co2KgRoundTrip`, then `fareQuote?.amount ?? Infinity`, then `durationMin`, then primary mode first (`mode === primaryMode ? 0 : 1`), then `MODE_IDS.indexOf(mode)`. Return the first.
- `recommend`: build `usable` and `blocked`. For each option: if `!isModeEligible(option.mode, option.distanceKm)` skip silently (distance limit, not a safety block); if mode is walk/cycle and `weather == null` block with `'Weather unavailable — active travel blocked'`; else if active and `activeBlockReason` returns a reason, block; for bus/metro/cab require `fareQuote != null`, else skip. If no usable options return `null`. `best = pickBestOption(usable, primaryMode)`. Baseline CO₂ = `co2RoundTrip('cab', best.distanceKm)`; baseline fare = find cab option in `usable` (not just window) and use its `fareQuote.amount`, else `null`. `savedCo2Kg = round3(Math.max(0, baseline.co2Kg - best.co2KgRoundTrip))`; `savedFare = baseline.fare == null ? null : round2(Math.max(0, baseline.fare - (best.fareQuote?.amount ?? 0)))`. Return `{ best, baseline, savedCo2Kg, savedFare, evaluatedModes: usable.map(o => o.mode), blocked }`.
- Run tests; expected 6 tests PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lib/recommend.ts src/lib/recommend.test.ts
git commit -m "feat: add best-option recommender with safety and savings"
```

---

### Task 7: Trip planner orchestration

**Files:**
- Create: `src/lib/planTrip.ts`, `src/lib/planTrip.test.ts`

**Interfaces:**
- Consumes: providers from Tasks 3–5, `recommend` from Task 6, `co2RoundTrip` from Task 1, `roundTripFare` from Task 2, `isModeEligible`/`WALK_MAX_KM`/`CYCLE_MAX_KM` from Task 6.
- Produces: `haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number`, `PlanTripArgs`, `PlanTripDeps`, `planTrip(args: PlanTripArgs, deps?: PlanTripDeps): Promise<Recommendation | null>`.

```ts
export interface PlanTripArgs {
  origin: LatLng;
  destination: LatLng;
  fareCity: FareCity | null;
  weather: DayWeather | null;
  now?: Date;
  thresholds?: WeatherThresholds;
  primaryMode: PrimaryMode;
}
export interface PlanTripDeps {
  fetchOsrmRoutes?: typeof fetchOsrmRoutes;
  fetchBusJourney?: typeof fetchBusJourney;
  fetchMetroJourney?: typeof fetchMetroJourney;
  computeCleanRoute?: typeof computeCleanRoute;
  fetchImpl?: typeof fetch;
}
```

- [ ] **Step 1: Write failing planner tests with injected providers**

`src/lib/planTrip.test.ts` tests these cases with fake deps (no network):

1. Delhi 14 km trip, clear weather, Monday `2026-12-21`:
   - car OSRM route: `distanceKm: 14`, `durationMin: 45`
   - foot route: `distanceKm: 17`, `durationMin: 200`
   - bike route: `distanceKm: 16`, `durationMin: 55`
   - bus: `{ mode: 'bus', durationMin: 50, distanceKm: 15, summary: 'Bus 433', fareQuote: null }`
   - metro: `{ mode: 'metro', durationMin: 40, distanceKm: 14, summary: 'Yellow Line', fareQuote: { amount: 40, operator: 'Delhi Metro (DMRC)', sourceUrl: 'https://dmrc-rest-api.vercel.app/', verifiedOn: '2026-12-20' } }`
   - expect `planTrip(...)` best mode `'metro'`, `durationMin: 80`, `fareQuote.amount: 80`, `savedFare: 520` (cab round trip is ₹600).
2. Same trip with `fetchMetroJourney` returning `null` and bus `durationMin: 45`: expect best `'bus'` (round trip 90 min within 15 min of cab's 90 min; lower CO₂).
3. Unsupported city (`fareCity: null`) with 1.2 km points, weather clear: foot route 1.4 km / 20 min, bike route 1.3 km / 6 min, fake `computeCleanRoute` returns fastest-only; expect best `'cycle'`, and assert bus/metro/cab deps are not called.
4. Every provider rejects or returns null: expect `null`.
5. High AQI 180 blocks active options and returns the best transit option.

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npx vitest run src/lib/planTrip.test.ts`
Expected: FAIL because `./planTrip` cannot be resolved.

- [ ] **Step 3: Implement `src/lib/planTrip.ts`**

- `haversineKm` uses Earth radius 6371 km.
- Default deps use the real providers. Wrap each provider call in `try/catch` and omit that mode on failure.
- Fetch car route only when `fareCity` has a cab fare table (`oneWayFare(fareCity, 'cab', 1, now) !== null`) or when a bus fare exists (needed for bus fare distance). Fetch foot route only if straight-line distance `<= WALK_MAX_KM * 1.5` (4.5 km); fetch bike route only if straight-line `<= CYCLE_MAX_KM * 1.5` (22.5 km). Run these OSRM calls in parallel; empty results are omitted.
- Cab option: only if car route and `roundTripFare(fareCity, 'cab', carRoute.distanceKm, now)` is non-null. `distanceKm = carRoute.distanceKm`, `durationMin = round1(2 * carRoute.durationMin)`, `co2KgRoundTrip = co2RoundTrip('cab', distance)`, `fareQuote`, `route: carRoute`, `exposure: null`, `summary: 'Taxi meter'`.
- Walk/cycle options: for each fetched route list, compute `exposure = await computeCleanRoute(mode, routes, weather?.pm25 ?? null, deps.fetchImpl)`. Use `exposure.route` (the cleanest or fastest) for distance/duration. Skip if `!isModeEligible(mode, exposure.route.distanceKm)`. `fareQuote = roundTripFare(fareCity, mode, distance, now)` (zero quote), `co2KgRoundTrip = 0`, `durationMin = round1(2 * exposure.route.durationMin)`, `route: exposure.route`, `exposure`, `summary: exposure.confidence === 'road-type-model' ? 'Low-pollution route' : 'Fastest route'`.
- Bus option: only if `fareCity` is `'delhi'` or `'mumbai'` and car route exists. Call `fetchBusJourney(fareCity, origin, destination, now, carRoute.distanceKm, fetchImpl)`. If journey, quote = `roundTripFare(fareCity, 'bus', journey.distanceKm, now)`; skip if null. `durationMin = round1(2 * journey.durationMin)`, `co2KgRoundTrip = co2RoundTrip('bus', journey.distanceKm)`, `exposure: null`, `route: null`, `summary: journey.summary`.
- Metro option: only if `fareCity === 'delhi'`. Call `fetchMetroJourney(origin, destination, now, fetchImpl)`. If journey and `journey.fareQuote`, build with `2 ×` duration, `co2RoundTrip('metro', journey.distanceKm)`, `fareQuote: { ...journey.fareQuote, amount: Math.round(journey.fareQuote.amount * 2) }`, `summary`, `exposure: null`, `route: null`.
- Return `recommend(options, { weather, thresholds, primaryMode })`. If `origin` and `destination` are identical (`haversineKm === 0`), return `null`.
- Run tests; expected 5 tests PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lib/planTrip.ts src/lib/planTrip.test.ts
git commit -m "feat: orchestrate real providers into one best-option recommendation"
```

---

### Task 8: Trip log, monthly summary, and local storage

**Files:**
- Create: `src/lib/monthly.ts`, `src/lib/monthly.test.ts`, `src/lib/storage.ts`, `src/lib/storage.test.ts`

**Interfaces:**
- Consumes: `ModeId`, `Recommendation`, `UserProfile` from `src/lib/types.ts`; `round2`, `round3` from `src/lib/format.ts`.
- Produces:
  - `monthly.ts`: `TripLogEntry`, `MonthlySummary`, `monthKey(date: Date): string`, `entryFromRecommendation(dateIso: string, recommendation: Recommendation): TripLogEntry`, `upsertTrip(entries: Record<string, TripLogEntry>, entry: TripLogEntry): Record<string, TripLogEntry>`, `summarizeMonth(entries: Record<string, TripLogEntry>, month: string): MonthlySummary`.
  - `storage.ts`: `STORAGE_KEYS`, `StorageLike`, `readProfile(storage?: StorageLike): UserProfile | null`, `saveProfile(profile: UserProfile, storage?: StorageLike): void`, `readTrips(storage?: StorageLike): Record<string, TripLogEntry>`, `saveTrips(trips: Record<string, TripLogEntry>, storage?: StorageLike): void`, `clearAllData(storage?: StorageLike): void`.

```ts
export interface TripLogEntry {
  date: string;                 // YYYY-MM-DD
  distanceKm: number;           // one-way
  mode: ModeId;
  durationMin: number;          // round trip
  fare: number | null;          // round trip
  cabFare: number | null;       // round trip
  co2Kg: number;                // round trip
  cabCo2Kg: number;             // round trip
  exposureDoseUg: number | null;
}
export interface MonthlySummary {
  month: string;                // YYYY-MM
  days: TripLogEntry[];         // sorted by date ascending
  totalDistanceKm: number;      // round-trip total
  co2Kg: number;
  cabCo2Kg: number;
  co2SavedKg: number;
  co2CutPct: number;
  moneySaved: number;
  activeDays: number;
}
```

- [ ] **Step 1: Write failing monthly and storage tests**

`src/lib/monthly.test.ts` asserts, with entries for `2026-12-01`, `2026-12-15`, `2026-11-30`, `2027-01-02`:

```ts
const dec = summarizeMonth(entries, '2026-12');
expect(dec.days.map((d) => d.date)).toEqual(['2026-12-01', '2026-12-15']);
expect(dec.totalDistanceKm).toBe(30);
expect(dec.cabCo2Kg).toBe(4.845);
expect(dec.co2Kg).toBe(2.03);
expect(dec.co2SavedKg).toBe(2.815);
expect(dec.co2CutPct).toBe(58);
expect(dec.moneySaved).toBe(670);
expect(dec.activeDays).toBe(1);
expect(summarizeMonth(entries, '2027-02')).toMatchObject({ days: [], co2SavedKg: 0, co2CutPct: 0, moneySaved: 0 });
```

Use entry values: Dec 1 cycle, one-way 5 km, round-trip duration 40, fare 0, cabFare 200, co2Kg 0, cabCo2Kg 1.615; Dec 15 bus, one-way 10 km, duration 60, fare 30, cabFare 500, co2Kg 2.03, cabCo2Kg 3.23. Test `monthKey(new Date(2026, 11, 20)) === '2026-12'` and `upsertTrip` replaces an entry with the same date. Test `entryFromRecommendation` copies `best.distanceKm`, `best.durationMin`, `best.fareQuote?.amount ?? null`, `baseline.fare`, `best.co2KgRoundTrip`, `baseline.co2Kg`, and `best.exposure?.doseUg ?? null`.

`src/lib/storage.test.ts` uses a `Map`-backed `StorageLike` fake to check: profile save/read round-trip; invalid JSON returns `null`; a profile with an unknown `primaryMode` returns `null`; trips save/read round-trip; corrupt trips JSON returns `{}`; `clearAllData` removes all four `vv:` keys.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `npx vitest run src/lib/monthly.test.ts src/lib/storage.test.ts`
Expected: FAIL because the modules do not exist.

- [ ] **Step 3: Implement `monthly.ts` and `storage.ts`**

- `monthKey` uses local year and month: `${year}-${String(month + 1).padStart(2, '0')}`.
- `upsertTrip` returns a new object `{ ...entries, [entry.date]: entry }`; never mutate the input.
- `summarizeMonth`: filter keys starting with `${month}-`; sort by date; sum `2 * distanceKm` (round 1), `co2Kg` (round 3), `cabCo2Kg` (round 3), `co2SavedKg = max(0, cabCo2Kg - co2Kg)` (round 3); `co2CutPct = cabCo2Kg > 0 ? Math.round((co2SavedKg / cabCo2Kg) * 100) : 0`; `moneySaved = round2(sum over entries where fare != null && cabFare != null of max(0, cabFare - fare))`; `activeDays = count(mode === 'walk' || mode === 'cycle')`.
- `storage.ts`: `STORAGE_KEYS = { profile: 'vv:profile', location: 'vv:location', destination: 'vv:destination', trips: 'vv:trips' }`. `StorageLike` has `getItem(key): string | null`, `setItem(key, value): void`, `removeItem(key): void`. `readProfile` validates `primaryMode` against `MODE_IDS` and `typeof onboardedAt === 'string'`. `readTrips` validates each entry has a string date and finite numeric fields; drop invalid entries. All reads wrap in `try/catch`; `save*` wrap and ignore quota errors.
- Run tests; expected all PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lib/monthly.ts src/lib/monthly.test.ts src/lib/storage.ts src/lib/storage.test.ts
git commit -m "feat: add monthly trip log and local storage"
```

---

### Task 9: Get Started, primary-vehicle setup, and privacy policy

**Files:**
- Create: `src/lib/onboarding.ts`, `src/lib/onboarding.test.ts`, `src/components/Onboarding.tsx`, `src/components/PrivacyPolicy.tsx`

**Interfaces:**
- Consumes: `PrimaryMode`, `UserProfile` from `src/lib/types.ts`.
- Produces: `PRIMARY_MODE_OPTIONS: readonly { value: PrimaryMode; label: string }[]`, `isValidPrimaryMode(value: string): value is PrimaryMode`; `Onboarding` props `{ onComplete(profile: UserProfile): void; onShowPrivacy(): void }`; `PrivacyPolicy` props `{ onBack(): void }`.

- [ ] **Step 1: Write failing onboarding tests**

`src/lib/onboarding.test.ts`:

```ts
import { expect, it } from 'vitest';
import { PRIMARY_MODE_OPTIONS, isValidPrimaryMode } from './onboarding';

it('offers the five primary vehicle choices in mode order', () => {
  expect(PRIMARY_MODE_OPTIONS).toEqual([
    { value: 'walk', label: 'Walking' },
    { value: 'cycle', label: 'Cycling' },
    { value: 'bus', label: 'Bus' },
    { value: 'metro', label: 'Metro' },
    { value: 'cab', label: 'Car / taxi' },
  ]);
  expect(isValidPrimaryMode('cycle')).toBe(true);
  expect(isValidPrimaryMode('flight')).toBe(false);
  expect(isValidPrimaryMode('')).toBe(false);
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npx vitest run src/lib/onboarding.test.ts`
Expected: FAIL because `./onboarding` cannot be resolved.

- [ ] **Step 3: Implement options and both components**

- `onboarding.ts`: exact options and validation.
- `Onboarding.tsx`: local state `step: 'welcome' | 'setup'`, `primaryMode: string` (default `''`).
  - Welcome: heading "Plan today's commute, cleaner.", one-line explanation "See today's air quality and temperature, the best real route and fare, and your monthly CO₂ cut."; a short privacy summary "No account. Your choices and trip log stay in this browser."; link-style button "Read privacy policy" calling `onShowPrivacy`; primary button "Get started" that sets `step` to `'setup'`.
  - Setup: heading "Set up your commute", label "Primary vehicle" with `htmlFor="primary-mode"`; `<select id="primary-mode">` with placeholder option `Choose one` (value `''`) and `PRIMARY_MODE_OPTIONS`; submit button "Start using Verdant Voyage" disabled until `isValidPrimaryMode(primaryMode)`. On submit call `onComplete({ primaryMode, onboardedAt: new Date().toISOString() })`. Include "Back" to welcome. Keep `onShowPrivacy` available here too.
  - Use semantic `<main>`, headings, and visible focus. Do not store anything in the component; the parent saves.
- `PrivacyPolicy.tsx`: `<main>` with heading "Privacy policy" and sections:
  - "What stays in your browser": lists the four `vv:` keys and their data (primary mode, origin city, destination, monthly trip log of the recommended trip for each day used). "No account and no server database."
  - "What leaves your browser": coordinates go to Open-Meteo for weather/AQI, routing.openstreetmap.de for routes, api.reclaim.city for bus journeys, dmrc-rest-api.vercel.app for Delhi Metro, overpass-api.de or overpass.kumi.systems for road classes. These requests include your chosen origin/destination coordinates.
  - "What we do not collect": no login, no analytics, no advertising, no cookies, no data sale.
  - "How to delete it": "Clear site data for this site in your browser settings." (or the parent's clear-data action if one is added later).
  - "Data sources": links to Open-Meteo, OpenStreetMap/OSRM, Reclaim, DMRC, Overpass.
  - Back button "Back" calling `onBack()`.
- Run test; expected PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lib/onboarding.ts src/lib/onboarding.test.ts src/components/Onboarding.tsx src/components/PrivacyPolicy.tsx
git commit -m "feat: add Get Started setup flow and privacy policy"
```

---

### Task 10: Today-only UI, best option card, monthly dashboard, and app wiring

**Files:**
- Create: `src/components/TodayCard.tsx`, `src/components/RecommendationCard.tsx`, `src/components/MonthlyDashboard.tsx`, `src/components/ControlsBar.tsx` (rewrite)
- Modify: `src/components/MapPicker.tsx` (new destination shape; route line remains for Task 11), `src/App.tsx` (full rewrite), `src/styles.css`, `index.html`

**Interfaces:**
- Consumes: everything from Tasks 1–9, plus `isMobile` logic from the old App.
- Produces:
  - `TodayCard({ weather, status }: { weather: DayWeather | null; status: WeatherStatus })`
  - `RecommendationCard({ recommendation, status, hasDestination }: { recommendation: Recommendation | null; status: 'idle' | 'loading' | 'ready' | 'error'; hasDestination: boolean })`
  - `MonthlyDashboard({ summary }: { summary: MonthlySummary })`
  - `ControlsBar({ corridors, location, weatherStatus, onPickCorridor, onPickPlace })` with the same props as before minus corridor distance/speed.
  - `MapPicker({ origin, onOriginChange, onDestination }: { origin: LatLng; onOriginChange?(o: LatLng): void; onDestination(d: Destination | null): void })`.

- [ ] **Step 1: Rewrite `ControlsBar`, `TodayCard`, `RecommendationCard`, `MonthlyDashboard`**

- `ControlsBar`: keep city preset buttons, city select, city search form, and status chip. Status text: `loading` -> "Fetching today's weather…", `live` -> `Live today · ${location.city}`, `error` -> "Weather unavailable". Hint: "Routes use your origin and destination. Fares are shown only where a verified table exists." No `oneWayKm` or road speed text.
- `TodayCard`:
  - `status === 'loading'`: paragraph "Loading today's weather…".
  - `status === 'error' || weather == null`: paragraph "Today's weather and air quality are unavailable." Do not render any number.
  - Otherwise show `formatLongDate(weather.date)` as heading; weather icon/label from `weatherInfo(weather.weatherCode ?? 0, weather.rainProb ?? 0)` only when `weatherCode != null`; temperature line with `weather.tempMax ?? '—'` and `weather.tempMin ?? '—'`; rain `weather.rainProb ?? '—'`; AQI chip with `aqiBand(weather.aqi)` showing `AQI ${weather.aqi ?? '—'} · ${band.label}`. Include the link `<a href="https://open-meteo.com/">Weather and air data by Open-Meteo.com</a>`.
- `RecommendationCard`:
  - `!hasDestination`: "Set a destination on the map to see today's best option."
  - `status === 'loading'`: "Finding the best real route for today…".
  - `status === 'error' || status === 'idle' || recommendation == null`: "No verified route and fare data for this trip."
  - Ready: heading "Best option today"; show only `recommendation.best`: `MODE_BY_ID[mode].icon` and label, `summary`, `formatDuration(durationMin)`, `formatCurrency(fareQuote?.amount ?? 0)` (if walk/cycle show "No fare"), `formatKg(co2KgRoundTrip)`, and "Saves {formatKg(savedCo2Kg)} CO₂ and {formatCurrency(savedFare)} vs a solo cab" (if `savedFare` is null, show only the CO₂ part). Show fare source as `<a href={quote.sourceUrl}>{quote.operator} · verified {quote.verifiedOn}</a>` for paid modes. If `best.exposure` exists: badge text `${extraMin >= 0 ? '+' : '−'}${Math.abs(extraMin)} min · −${reductionPct}% inhaled PM2.5` when `confidence === 'road-type-model'` and `reductionPct > 0`; otherwise "Fastest active route · exposure not compared". Do not show other modes.
- `MonthlyDashboard`: show `summary.month` formatted as a month name (parse with `new Date(month + '-01T00:00:00')` and `toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })`). Four tiles: "Distance" with `formatKm(totalDistanceKm)`, "CO₂ cut" with `formatKg(co2SavedKg)`, "Reduction" with `${co2CutPct}%`, "Money saved" with `formatCurrency(moneySaved)`. Line: `${activeDays} active-mode days`. Note under the tiles: "Based on the best option saved each day you opened the app." List each day: date short, mode icon, `formatKg(Math.max(0, cabCo2Kg - co2Kg))` saved. Empty state: "No trips logged this month yet." Use `aria-label` on each tile.

- [ ] **Step 2: Update MapPicker for the new destination shape**

- Remove `distanceKm` from the callback and from the component. `onDestination` receives `{ latitude, longitude, label }` or `null`.
- Clicked map point label is `"Dropped pin"`. A search result label is `"${name}${admin1 ? ' · ' + admin1 : ''}"`.
- Keep origin marker, destination marker, search, locate, clear. Popup text uses the label. Do not compute or show distance in this component.
- Keep the map creation effect and cleanup; keep `onOriginChange`.

- [ ] **Step 3: Rewrite `src/App.tsx`**

State and effects:

```tsx
const [profile, setProfile] = useState<UserProfile | null>(() => readProfile());
const [showPrivacy, setShowPrivacy] = useState(false);
const [location, setLocation] = useState<Corridor>(() => readSavedCorridor() ?? CORRIDORS[0]);
const [destination, setDestination] = useState<Destination | null>(() => readSavedDestination());
const [weather, setWeather] = useState<DayWeather | null>(null);
const [weatherStatus, setWeatherStatus] = useState<WeatherStatus>('loading');
const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
const [routeStatus, setRouteStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
const [trips, setTrips] = useState<Record<string, TripLogEntry>>(() => readTrips());
const [mapOpen, setMapOpen] = useState(false);
```

- Declare every hook (`useState`, `useEffect`, `useMemo`) at the top of `App` before any conditional `return`. Guard effect bodies with `if (!profile) return;` so onboarding does not fetch weather or routes.
- If `showPrivacy` is true: render `<PrivacyPolicy onBack={() => setShowPrivacy(false)} />`.
- Else if `profile == null`: render `<Onboarding onComplete={(p) => { saveProfile(p); setProfile(p); }} onShowPrivacy={() => setShowPrivacy(true)} />`.
- Otherwise:
  - Weather effect on `[location.latitude, location.longitude]`: set loading, call `loadToday`, set weather and status; cancel flag on cleanup.
  - Route effect on `[location.latitude, location.longitude, destination?.latitude, destination?.longitude, weatherStatus, weather, profile.primaryMode]`: if no destination, set recommendation null and status `idle`; if weatherStatus is `loading`, set status `loading` and return; otherwise call `planTrip({ origin: location, destination, fareCity: location.fareCity, weather, primaryMode: profile.primaryMode })`; on success set recommendation and status `ready`; on throw set recommendation null and status `error`; cancel flag on cleanup. `planTrip` resolves `null` for no usable options; the card shows "No verified route..." for both `error` and a null result.
  - Trip logging effect with dependency `[recommendation]` only: if `recommendation` is null, return. Inside, use a functional update so it cannot loop: `setTrips((prev) => { const entry = entryFromRecommendation(toIsoDate(new Date()), recommendation); const next = upsertTrip(prev, entry); saveTrips(next); return next; })`.
  - Persist location and destination to `vv:location` / `vv:destination` with two `useEffect`s. Add local helpers in `App.tsx`: `readSavedCorridor(): Corridor | null` (parse JSON, require string `id`/`city`/`name`, finite `latitude`/`longitude`, `fareCity` is `'delhi'`, `'mumbai'`, or `null`) and `readSavedDestination(): Destination | null` (require finite coordinates and string `label`). Save valid values with `JSON.stringify`; remove `vv:destination` when destination is null. All storage access uses `try/catch`.
  - When `onPickCorridor` / `onPickPlace`: set location, clear destination. When map `onOriginChange`: create a custom corridor `{ id: 'my-location', city: 'My location', name: 'My location (GPS)', latitude, longitude, fareCity: null }` and clear destination.
  - `monthly = useMemo(() => summarizeMonth(trips, monthKey(new Date())), [trips])`.
  - Layout: masthead with logo/title images, badge "SS2 · Greener Commute Planner", tagline; intro "Today's air, temperature, real routes, and your monthly CO₂ cut."; `ControlsBar`; map section with toggle "Set destination on map"/"Hide map", hint showing destination label; `<MapPicker>` when open; `<main className="layout">` with `layout__main` containing section `TodayCard`, section `RecommendationCard`, section `MonthlyDashboard`; aside `layout__rail` containing a small data-sources list (Task 11 adds `MathDrawer` here). Add a responsive layout that stacks on mobile.
  - Footer: links to Open-Meteo, OpenStreetMap, OSRM, Reclaim, DMRC, Overpass, plus a "Privacy policy" button setting `showPrivacy(true)`.
  - Keep `BlobCursor` only if it does not block the modal; if it causes issues, omit it. Keep the responsive behavior from the old CSS.
- Update `index.html`: title "Verdant Voyage — Today's greenest commute"; description "See today's weather and AQI, find the best real route and fare, and track your monthly CO₂ cut." Remove weekly wording from meta and OG tags. Keep canonical/OG URL unchanged.

- [ ] **Step 4: Update styles**

Add styles for `.today`, `.today__meta`, `.today__aqi`, `.best-option`, `.best-option__mode`, `.best-option__stats`, `.monthly`, `.monthly__tiles`, `.monthly__tile`, `.monthly__days`, `.onboarding`, `.onboarding__panel`, `.privacy`, `.privacy__section`. Reuse the existing tokens (`--ink`, `--surface`, `--paper`, `--red`, `--blue`, `--yellow`, `--grid`, `--mono`) and existing responsive breakpoints. Ensure cards do not stretch (`align-items: start` in grid containers) and no big blank space remains. Remove weekly-only classes (`.timetable`, `.day`, `.summary`, `.chart`, `.savings`, `.scenario-btn`, `.slider-row`) from `src/styles.css` if no component uses them.

- [ ] **Step 5: Run tests, typecheck, and build**

Run: `npm test && npm run typecheck && npm run build`
Expected: all existing unit tests PASS; no TypeScript errors; Vite build completes.

- [ ] **Step 6: Manual UI check**

Run `npm run dev`, open `http://127.0.0.1:5173/`:
1. First visit shows Get Started; "Read privacy policy" shows the policy and Back returns.
2. Get Started shows setup; the dropdown lists Walking, Cycling, Bus, Metro, Car / taxi; the Start button is disabled until one is chosen; after Start the main app opens; reload skips onboarding.
3. Today card shows only today's date and live values; if the network is blocked, it shows "Today's weather and air quality are unavailable." and no numbers.
4. Set a destination on the map in Delhi NCR; the best option card shows one mode only, real time, fare, CO₂, and fare source; no other modes are listed.
5. Monthly dashboard shows today's logged trip and the CO₂ cut; reload keeps it.
6. Check phone width (390 px), tablet width (768 px), and desktop; no overflow or large blank cards.

- [ ] **Step 7: Commit**

```bash
git add src/App.tsx src/components src/styles.css index.html
git commit -m "feat: rebuild app around today's best commute and monthly dashboard"
```

---

### Task 11: Route line, CO₂ dialog, method drawer, and final cleanup

**Files:**
- Create: `src/components/Co2ImpactDialog.tsx`
- Rewrite: `src/components/MathDrawer.tsx`
- Modify: `src/components/MapPicker.tsx` (route polyline prop), `src/App.tsx` (wire dialog, drawer, route line), `src/components/RecommendationCard.tsx` (add "See CO₂ impact" button), `src/styles.css`

**Interfaces:**
- Consumes: `Recommendation`, `RouteResult['geometry']`, `FareCity` from Task 1; `RecommendationCard` from Task 10.
- Produces:
  - `Co2ImpactDialog({ recommendation, onClose, isMobile }: { recommendation: Recommendation; onClose(): void; isMobile: boolean })`
  - `MathDrawer({ recommendation }: { recommendation: Recommendation | null })`
  - `MapPicker` adds optional `routeGeometry?: RouteResult['geometry'] | null`.

- [ ] **Step 1: Add the route polyline to MapPicker**

Add a `polylineRef`. Add an effect on `[routeGeometry, origin.latitude, origin.longitude]`:
- If no map or no `window.L`, return.
- Remove any existing polyline.
- If `routeGeometry` has at least two coordinates, convert `[lon, lat]` to `[lat, lon]`, add `L.polyline(latlngs, { color: '#1c6df5', weight: 5, opacity: 0.85 }).addTo(map)`, store in `polylineRef`, and `map.fitBounds(polyline.getBounds(), { padding: [24, 24] })`.
- Clean up the polyline in the map unmount effect.

Pass `recommendation?.best.route?.geometry ?? null` from `App`. For bus/metro the best option has `route: null`, so no line is drawn; the map still shows origin and destination.

- [ ] **Step 2: Add the responsive CO₂ impact dialog**

Recreate the responsive CO₂ dialog from the old app as `src/components/Co2ImpactDialog.tsx`:
- Fixed overlay, click overlay closes, inner click stops propagation, `role="dialog"`, `aria-modal="true"`, close button "Close".
- Use `isMobile` for padding, font size, and max width exactly as the old dialog (`padding: isMobile ? 14 : 24`, `maxWidth: isMobile ? '100%' : 440`, `maxHeight: '90vh'`, `overflowY: 'auto'`).
- Content: `Destination set · ${recommendation.best.distanceKm} km`; the chosen mode name and icon; `Saved ${formatKg(savedCo2Kg)} CO₂ versus a solo cab`; if `savedFare != null`, `Saved ${formatCurrency(savedFare)}`. Do not include the old India-wide scaling paragraph or any guessed national constant. Add an Open-Meteo/OSRM attribution line. No weekly wording.
- Wire `RecommendationCard` to show a secondary button "See CO₂ impact" when `recommendation != null`; clicking it opens the dialog from `App`. On mobile use `window.innerWidth < 760`.

- [ ] **Step 3: Rewrite MathDrawer**

`<details className="fold math-fold"><summary>Method, sources, and fares</summary>` with:
- If `recommendation` exists: "Best option: {mode label}" and its breakdown (distance, round-trip time, fare, CO₂, exposure badge).
- Heading "Pollution-aware active routing": formula `Dose = PM2.5 × road multiplier × ventilation rate × duration`; ventilation rates `walk 0.015 m³/min`, `cycle 0.035 m³/min`; note "Flat-rate ventilation; no slope adjustment. PM2.5 is the regional Open-Meteo grid value, not a street sensor."; road multiplier table with the exact values from Task 5; detour cap `1.25 × fastest time`; minimum dose cut `10%`; fallback "Fastest route only; road-type model unavailable."
- Heading "Fares": list the Delhi and Mumbai rules with links from `CITY_FARES` (operator, verified date, source URL); note "Fares are shown only where a verified table or provider fare exists."
- Heading "Data": Open-Meteo (CC BY 4.0), OSRM/OpenStreetMap (ODbL), Reclaim Transit API, DMRC API, Overpass API; note "Mode and route choices are deterministic; no AI."
- Heading "Emission factors": DEFRA 2026 UK proxies for car, bus, metro; walking and cycling zero direct emissions.
- No solver telemetry, weekly schedule count, crunch, or frontier text.
- Wire `<MathDrawer recommendation={recommendation} />` into the `layout__rail` aside in `App.tsx`, above the data-sources list.

- [ ] **Step 4: Final cleanup and accessibility pass**

- Remove unused weekly CSS and imports; keep `MathDrawer` imported from `App` only.
- Ensure every button has a visible focus style and a text label (icon buttons need `aria-label`).
- Ensure the `<select>` in Onboarding has an associated `<label>`; ensure weather status uses `aria-live="polite"`; ensure loading/error messages are visible text.
- Check text contrast on AQI chips, buttons, and the footer.
- Run `npm test && npm run typecheck && npm run build`.
- Run `npm run dev` and check with keyboard only: Get Started → privacy → Back → Get Started → setup dropdown → Start → set destination button → map search → CO₂ impact dialog → Close → Privacy policy in footer → Back. Check phone 390 px, tablet 768 px, and desktop.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/components src/styles.css
git commit -m "feat: add route map, CO2 impact dialog, and method drawer"
```

---

## Final acceptance checklist

- [ ] Only today's weather, temperature, and AQI are shown; no Mon–Sun list, weekly plan, crunch, scenarios, budget, or Pareto chart remains.
- [ ] Recommendations show only one best mode, chosen from real distance, duration, fare, and CO₂.
- [ ] Every paid mode fare has a source link; unsupported cities omit paid modes instead of inventing a fare.
- [ ] Walking and cycling use OSRM routes, Overpass road classes, Open-Meteo PM2.5, the concept's road multipliers and ventilation rates, a 1.25× detour cap, and a 10% minimum dose saving.
- [ ] Active travel is blocked when air, temperature, or rain data is missing or unsafe.
- [ ] A monthly dashboard shows distance, CO₂ cut, reduction percent, money saved, and active days for the current month, from the local trip log.
- [ ] First visit shows Get Started with a privacy policy link; Get Started opens a setup page with a primary-vehicle dropdown; the choice persists after reload.
- [ ] Privacy policy explains local storage and third-party requests.
- [ ] `npm test`, `npm run typecheck`, and `npm run build` pass.
- [ ] Nothing is pushed or deployed.
