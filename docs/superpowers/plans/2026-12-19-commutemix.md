# CommuteMix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build CommuteMix, a static web app that plans a five-day commute week across five modes using live weather and AQI, crunch days, a weekly budget, and a weekly time limit, with an exact 3,125-schedule solver and a Pareto frontier chart.

**Architecture:** Vite + React + TypeScript single-page app with no backend. Pure TypeScript modules under `src/lib/` hold all model math, the day-cell rules, the exact solver, weather fetching with a labelled sample fallback, and summary formatting. React components under `src/components/` only render state and pass events. All network calls go straight from the browser to Open-Meteo (keyless, CORS).

**Tech Stack:** React 19, Vite, TypeScript (strict), Vitest, plain CSS (one stylesheet). No router, no state library, no backend, no API keys.

**Spec:** `docs/SPEC.md` (exact formulas, rules, copy, and acceptance criteria). Research context: `docs/research/commutemix-deep-research.md`.

## Global Constraints

- Node.js >= 18, npm. No backend, no login, no database, no API keys, no analytics.
- Currency is `₹` with `en-IN` grouping. All UI copy is in simple English.
- Solver must evaluate exactly 3,125 schedules per solve (`SCHEDULE_COUNT = 3125`) and use no AI or randomness.
- Emission factors (DEFRA 2026 UK proxies): cab 0.16152, carpool `0.16152 * 1.08 / 2`, metro 0.01549, bus 0.10151, active 0 (kg per passenger-km). Bus factor is per passenger-km and is never divided by occupancy again.
- Default thresholds: `{ rainBlockProb: 50, aqiBlock: 150, heatBlockC: 38 }`. `CRUNCH_SLACK_MIN = 8`. Default budget 1200, default extraMinutes 40, default crunch `[false, false, false, true, false]`.
- Weather and AQI come from Open-Meteo free host only (non-commercial, CC BY 4.0). Show the attribution link `https://open-meteo.com/` where weather data appears. Never present sample data as live.
- Timeout for every Open-Meteo request: 7000 ms. On any failure, return the sample week with `status: 'sample'`.
- WCAG AA text contrast (4.5:1), visible focus, keyboard-operable controls, `aria-pressed` on crunch toggles, labels on every slider. No dark mode.
- Every test run uses `npx vitest run <file>`; type-check and build use `npm run build`.

## Review Focus

1. **Weather fetch fails or hangs on venue Wi-Fi** — a user expects the app to still plan a week and clearly say the weather is sample data, not live. Test: `loadWeek` with a rejecting fetch returns `status: 'sample'` and five `source: 'sample'` days (Task 5).
2. **No feasible week exists (e.g. rainstorm + budget ₹20)** — a user expects a readable reason, no crash, no empty chart, and no day plan shown as if valid. Test: `solveWeek` returns `best: null`, `feasibleCount: 0`, and the exact `infeasibleReason` (Task 4); manual check of the summary message (Task 7).
3. **Unknown city or failed geocoding** — a user expects a clear message and the previous corridor and plan to stay. Test: `geocodeCity` returns `null` for empty results and rejects on network error (Task 5); manual check in ControlsBar (Task 6).
4. **Custom city with no `admin1` or a very long name** — a user expects a clean label that wraps. Test: `customCorridor` without `admin1` produces `"{name} — 12 km default"` (Task 2); manual wrap check at 390 px (Task 10).
5. **Stale adopted plan after inputs change** — a user expects the adopted frontier week to clear when budget, time, weather, crunch, thresholds, or corridor change, so an old plan is never shown as current. Manual check: adopt a dot, then move a slider and confirm the panel returns to best (Task 8).

---

## 24-Hour Roadmap

| Hours | Phase | Tasks | Deliverable |
|---|---|---|---|
| 0–2 | Setup and model math | Task 1, Task 2 | Scaffold builds, `format`, modes, fares, corridors tested |
| 2–5 | Weather rules | Task 3 | `buildDayTable` cells for weather, strike, thresholds tested |
| 5–8 | Exact solver | Task 4 | 3,125-schedule solver and Pareto frontier tested |
| 8–11 | Live data | Task 5 | Open-Meteo fetch, geocode, sample fallback, scenarios tested |
| 11–15 | First working UI | Task 6 | Header, corridor/controls, five day cards, totals |
| 15–18 | Controls and scenarios | Task 7 | Summary panel, sliders, weather rules, stress tests |
| 18–20 | Pareto chart | Task 8 | Clickable frontier chart with adopt/reset |
| 20–21 | Math drawer and polish | Task 9 | Telemetry, factors table, attribution, accessibility pass |
| 21–22 | QA and deploy | Task 10 | Offline/unknown-city/phone checks, production URL |
| 22–24 | Freeze and pitch | — | Code frozen, 60 s backup video, 2-minute demo rehearsed |

---

## File Structure

| Path | Responsibility |
|---|---|
| `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` | Project setup, scripts, Vitest config |
| `src/main.tsx` | React mount point |
| `src/App.tsx` | State, weather loading effect, derived solver call, layout |
| `src/styles.css` | Design tokens and all layout/component styles |
| `src/lib/types.ts` | Shared types: `ModeId`, `DayWeather`, `DayInput`, `Corridor`, `WeatherThresholds`, `Scenario`, `WeatherStatus`, `GeoPlace` |
| `src/lib/format.ts` | Currency, duration, CO2, signed minutes, short date formatting |
| `src/lib/modes.ts` | Mode metadata, constants, fare slabs, base time/cost/CO2 functions |
| `src/lib/corridors.ts` | Three preset corridors, custom-corridor builder |
| `src/lib/dayTable.ts` | `buildDayTable`: weather/strike/threshold rules per mode per day |
| `src/lib/solver.ts` | `solveWeek`, `paretoFrontier`: exact weekly solver and frontier |
| `src/lib/weather.ts` | Weekday picking, sample week, WMO/AQI labels, Open-Meteo parse/fetch/geocode, `loadWeek` |
| `src/lib/scenario.ts` | `applyScenario`, `scenarioBlockedModes` |
| `src/lib/summary.ts` | `computeCabBaseline`, `summarizeSavings` |
| `src/components/ControlsBar.tsx` | Preset pills, city search, weather status chip |
| `src/components/DayCard.tsx` | One weekday card with crunch toggle |
| `src/components/SummaryPanel.tsx` | Totals, savings tiles, sliders, weather rules, scenario buttons |
| `src/components/ParetoChart.tsx` | SVG scatter of the frontier with click-to-adopt |
| `src/components/MathDrawer.tsx` | Solver telemetry and factor/rules tables |
| `src/lib/*.test.ts` | Vitest unit tests for the pure modules |

---

### Task 1: Project skeleton and formatting helpers

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Create: `src/main.tsx`, `src/App.tsx` (placeholder), `src/styles.css` (placeholder)
- Create: `src/lib/types.ts`, `src/lib/format.ts`, `src/lib/format.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `src/lib/types.ts` types `ModeId`, `Scenario`, `DataSource`, `WeatherStatus`, `DayWeather`, `DayInput`, `WeatherThresholds`, `Corridor`, `GeoPlace`. `src/lib/format.ts` functions `formatCurrency(n: number): string`, `formatDuration(min: number): string`, `formatKg(n: number): string`, `formatSignedMinutes(n: number): string`, `formatDateShort(iso: string): string`.

- [ ] **Step 1: Create the package manifest and install dependencies**

Write `package.json`:

```json
{
  "name": "commutemix",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "build": "tsc && vite build",
    "preview": "vite preview --host 127.0.0.1",
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  }
}
```

Then run:

```bash
npm install react react-dom
npm install -D vite @vitejs/plugin-react typescript vitest @types/react @types/react-dom
```

- [ ] **Step 2: Create config and entry files**

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"]
}
```

`vite.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
```

`index.html`: standard HTML shell with `<div id="root"></div>` and `<script type="module" src="/src/main.tsx"></script>`, title "CommuteMix", and Google Fonts links for Fraunces and Inter (fallbacks in CSS).

`src/main.tsx`: mounts `<App />` into `#root` using `createRoot` from `react-dom/client`, imports `./styles.css`.

`src/App.tsx` placeholder: `export default function App() { return <main><h1>CommuteMix</h1></main>; }`

`src/styles.css` placeholder: one line, `body { margin: 0; }`.

`src/lib/types.ts`:

```ts
export type ModeId = 'cab' | 'carpool' | 'metro' | 'bus' | 'active';
export type Scenario = 'live' | 'rainstorm' | 'aqi' | 'strike' | 'heat';
export type DataSource = 'live' | 'sample';
export type WeatherStatus = 'loading' | 'live' | 'sample';

export interface DayWeather {
  weekday: number;
  date: string;
  rainProb: number;
  tempMax: number;
  tempMin: number;
  aqi: number;
  weatherCode: number;
  source: DataSource;
}

export interface DayInput {
  weather: DayWeather;
  crunch: boolean;
  blockedModes: ModeId[];
}

export interface WeatherThresholds {
  rainBlockProb: number;
  aqiBlock: number;
  heatBlockC: number;
}

export interface Corridor {
  id: string;
  city: string;
  name: string;
  oneWayKm: number;
  latitude: number;
  longitude: number;
  roadSpeedKmh: number;
}

export interface GeoPlace {
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
}
```

- [ ] **Step 3: Write the failing format tests**

`src/lib/format.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatDateShort,
  formatDuration,
  formatKg,
  formatSignedMinutes,
} from './format';

describe('format', () => {
  it('formats Indian rupees', () => {
    expect(formatCurrency(2656)).toBe('₹2,656');
    expect(formatCurrency(1199.6)).toBe('₹1,200');
  });

  it('formats durations', () => {
    expect(formatDuration(416)).toBe('6h 56m');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(419.6)).toBe('7h 00m');
  });

  it('formats kilograms', () => {
    expect(formatKg(1.736)).toBe('1.74 kg');
    expect(formatKg(22.615)).toBe('22.6 kg');
  });

  it('formats signed minutes with a true minus sign', () => {
    expect(formatSignedMinutes(-15.2)).toBe('−15 min');
    expect(formatSignedMinutes(7.4)).toBe('+7 min');
    expect(formatSignedMinutes(0)).toBe('+0 min');
  });

  it('formats short dates', () => {
    expect(formatDateshortCheck()).toBe('21 Dec');
  });
});

function formatDateshortCheck() {
  return formatDateShort('2026-12-21');
}
```

- [ ] **Step 4: Run the test and confirm it fails**

Run: `npx vitest run src/lib/format.test.ts`
Expected: FAIL because `./format` cannot be resolved.

- [ ] **Step 5: Implement `src/lib/format.ts`**

Signatures: `formatCurrency(n: number): string` = `₹` + `Math.round(n).toLocaleString('en-IN')`; `formatDuration(min: number): string` rounds total minutes first, returns `h>0 ? "{h}h {mm}m" : "{m} min"`; `formatKg(n: number): string` = `(n < 10 ? n.toFixed(2) : n.toFixed(1)) + ' kg'`; `formatSignedMinutes(n: number): string` = prefix `+` when `n >= 0` else `−` (U+2212), then rounded absolute minutes and ` min`; `formatDateShort(iso: string): string` uses `new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })`.

- [ ] **Step 6: Run tests and build**

Run: `npx vitest run src/lib/format.test.ts && npm run build`
Expected: 5 tests PASS; build completes with no TypeScript errors.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts index.html src/
git commit -m "feat: scaffold CommuteMix with formatting helpers"
```

---

### Task 2: Modes, fares, and corridors

**Files:**
- Create: `src/lib/modes.ts`, `src/lib/corridors.ts`, `src/lib/modes.test.ts`

**Interfaces:**
- Consumes: `ModeId`, `WeatherThresholds`, `Corridor`, `GeoPlace` from `src/lib/types.ts` (Task 1).
- Produces:
  - `src/lib/modes.ts`: `MODE_IDS: readonly ModeId[]`, `SCHEDULE_COUNT = 3125`, `CRUNCH_SLACK_MIN = 8`, `DEFAULT_THRESHOLDS: WeatherThresholds`, `PETROL_PRICE_PER_L = 102.12`, `CAR_EFFICIENCY_KM_PER_L = 15`, `CARPOOL_OCCUPANTS = 2`, `ModeSpec` interface, `MODES: readonly ModeSpec[]`, `MODE_BY_ID: Record<ModeId, ModeSpec>`, `delhiMetroFare(oneWayKm: number): number`, `delhiBusFare(oneWayKm: number): number`, `baseTimeMin(mode: ModeId, oneWayKm: number, roadSpeedKmh: number): number`, `baseCost(mode: ModeId, oneWayKm: number): number`, `baseCo2Kg(mode: ModeId, oneWayKm: number): number`.
  - `src/lib/corridors.ts`: `CORRIDORS: readonly Corridor[]`, `CUSTOM_ONE_WAY_KM = 12`, `CUSTOM_ROAD_SPEED_KMH = 18`, `customCorridor(place: GeoPlace): Corridor`.

- [ ] **Step 1: Write the failing tests**

`src/lib/modes.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  CARPOOL_OCCUPANTS,
  CRUNCH_SLACK_MIN,
  DEFAULT_THRESHOLDS,
  MODES,
  MODE_BY_ID,
  MODE_IDS,
  PETROL_PRICE_PER_L,
  SCHEDULE_COUNT,
  baseCo2Kg,
  baseCost,
  baseTimeMin,
  delhiBusFare,
  delhiMetroFare,
} from './modes';
import { CORRIDORS, CUSTOM_ONE_WAY_KM, CUSTOM_ROAD_SPEED_KMH, customCorridor } from './corridors';

describe('modes', () => {
  it('keeps solver digit order and constants', () => {
    expect(MODE_IDS).toEqual(['cab', 'carpool', 'metro', 'bus', 'active']);
    expect(SCHEDULE_COUNT).toBe(3125);
    expect(CRUNCH_SLACK_MIN).toBe(8);
    expect(DEFAULT_THRESHOLDS).toEqual({ rainBlockProb: 50, aqiBlock: 150, heatBlockC: 38 });
    expect(PETROL_PRICE_PER_L).toBe(102.12);
    expect(CARPOOL_OCCUPANTS).toBe(2);
    expect(MODES).toHaveLength(5);
  });

  it('uses Delhi metro slabs', () => {
    expect(delhiMetroFare(2)).toBe(11);
    expect(delhiMetroFare(2.1)).toBe(21);
    expect(delhiMetroFare(12)).toBe(32);
    expect(delhiMetroFare(14)).toBe(43);
    expect(delhiMetroFare(32)).toBe(54);
    expect(delhiMetroFare(33)).toBe(64);
  });

  it('uses Delhi ordinary bus slabs', () => {
    expect(delhiBusFare(4)).toBe(5);
    expect(delhiBusFare(10)).toBe(10);
    expect(delhiBusFare(14)).toBe(15);
  });

  it('computes Delhi 14 km base time, cost and CO2', () => {
    expect(baseTimeMin('cab', 14, 19)).toBeCloseTo(98.421, 2);
    expect(baseTimeMin('carpool', 14, 19)).toBeCloseTo(109.495, 2);
    expect(baseTimeMin('metro', 14, 19)).toBeCloseTo(76, 6);
    expect(baseTimeMin('bus', 14, 19)).toBeCloseTo(121.333, 2);
    expect(baseTimeMin('active', 14, 19)).toBeCloseTo(112, 6);

    expect(baseCost('cab', 14)).toBeCloseTo(600, 6);
    expect(baseCost('carpool', 14)).toBeCloseTo(102.937, 2);
    expect(baseCost('metro', 14)).toBeCloseTo(86, 6);
    expect(baseCost('bus', 14)).toBeCloseTo(30, 6);
    expect(baseCost('active', 14)).toBe(0);

    expect(baseCo2Kg('cab', 14)).toBeCloseTo(4.52256, 5);
    expect(baseCo2Kg('carpool', 14)).toBeCloseTo(2.4421824, 5);
    expect(baseCo2Kg('metro', 14)).toBeCloseTo(0.43372, 5);
    expect(baseCo2Kg('bus', 14)).toBeCloseTo(2.84228, 5);
    expect(baseCo2Kg('active', 14)).toBe(0);
  });

  it('exposes mode metadata', () => {
    expect(MODE_BY_ID.cab.co2KgPerPassengerKm).toBe(0.16152);
    expect(MODE_BY_ID.metro.co2KgPerPassengerKm).toBe(0.01549);
    expect(MODE_BY_ID.bus.co2KgPerPassengerKm).toBe(0.10151);
    expect(MODE_BY_ID.carpool.occupancy).toBe(2);
    expect(MODE_BY_ID.active.isActive).toBe(true);
  });

  it('offers three preset corridors', () => {
    expect(CORRIDORS.map((c) => c.id)).toEqual(['delhi-cp-noida', 'mumbai-andheri-bkc', 'bengaluru-whitefield']);
    expect(CORRIDORS[0]).toMatchObject({ oneWayKm: 14, roadSpeedKmh: 19, city: 'Delhi NCR' });
  });

  it('builds a custom corridor with a 12 km default', () => {
    expect(CUSTOM_ONE_WAY_KM).toBe(12);
    expect(CUSTOM_ROAD_SPEED_KMH).toBe(18);
    const withAdmin = customCorridor({ name: 'Pune', latitude: 18.52, longitude: 73.85, admin1: 'Maharashtra' });
    expect(withAdmin).toEqual({
      id: 'custom',
      city: 'Pune',
      name: 'Pune, Maharashtra — 12 km default',
      oneWayKm: 12,
      latitude: 18.52,
      longitude: 73.85,
      roadSpeedKmh: 18,
    });
    const bare = customCorridor({ name: 'Pune', latitude: 18.52, longitude: 73.85 });
    expect(bare.name).toBe('Pune — 12 km default');
  });
});
```

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npx vitest run src/lib/modes.test.ts`
Expected: FAIL because `./modes` and `./corridors` cannot be resolved.

- [ ] **Step 3: Implement `src/lib/modes.ts` and `src/lib/corridors.ts`**

Use the exact formulas and metadata in `docs/SPEC.md` sections 5.1-5.6. `ModeSpec` fields: `id`, `label`, `icon`, `isActive`, `isRoad`, `co2KgPerPassengerKm`, `detourFactor`, `occupancy`, `fareNote`. Labels, icons, and `fareNote` values are in the SPEC: cab `'Solo Cab / Car'` / `'🚕'` / `'AC taxi slab: ₹40 first km + ₹20/km'`; carpool `'Carpool (2 riders)'` / `'🚗'` / `'Fuel only: petrol ₹102.12/L ÷ 15 km/L ÷ 2 riders'`; metro `'Metro / Rail'` / `'🚇'` / `'Delhi Metro weekday slabs'`; bus `'City Bus'` / `'🚌'` / `'Delhi ordinary bus slabs; per passenger-km factor'`; active `'Walk / Cycle'` / `'🚲'` / `'No fare; cycling at 15 km/h'`.

`customCorridor` name template: `place.admin1 ? \`${place.name}, ${place.admin1} — 12 km default\` : \`${place.name} — 12 km default\``.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/modes.test.ts`
Expected: 7 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/modes.ts src/lib/corridors.ts src/lib/modes.test.ts
git commit -m "feat: add mode factors, Delhi fares, and corridors"
```

---

### Task 3: Day cells and weather rules

**Files:**
- Create: `src/lib/dayTable.ts`, `src/lib/dayTable.test.ts`

**Interfaces:**
- Consumes: `MODES`, `DEFAULT_THRESHOLDS`, `baseTimeMin`, `baseCost`, `baseCo2Kg` from `src/lib/modes.ts` (Task 2); `DayWeather`, `ModeId`, `WeatherThresholds` from `src/lib/types.ts` (Task 1).
- Produces: `ModeDayCell` interface `{ mode: ModeId; timeMin: number; cost: number; co2Kg: number; blocked: boolean; notes: string[] }`; `buildDayTable(oneWayKm: number, roadSpeedKmh: number, weather: DayWeather, blockedModes?: ModeId[], thresholds?: WeatherThresholds): ModeDayCell[]` in `src/lib/dayTable.ts`. Cells are returned in `MODE_IDS` order. Export rounding helpers `round1(n: number): number`, `round2(n: number): number`, `round3(n: number): number` from `src/lib/dayTable.ts`; the solver imports and uses them.

- [ ] **Step 1: Write the failing tests**

`src/lib/dayTable.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildDayTable } from './dayTable';
import type { DayWeather } from './types';

const clearDay: DayWeather = {
  weekday: 0, date: '2026-12-21', rainProb: 10, tempMax: 28, tempMin: 20, aqi: 60, weatherCode: 1, source: 'sample',
};

const cell = (rows: ReturnType<typeof buildDayTable>, mode: string) => rows.find((r) => r.mode === mode)!;

describe('buildDayTable', () => {
  it('rounds Delhi 14 km base cells', () => {
    const rows = buildDayTable(14, 19, clearDay);
    expect(rows.map((r) => r.mode)).toEqual(['cab', 'carpool', 'metro', 'bus', 'active']);
    expect(cell(rows, 'cab')).toMatchObject({ timeMin: 98.4, cost: 600, co2Kg: 4.523, blocked: false, notes: [] });
    expect(cell(rows, 'carpool')).toMatchObject({ timeMin: 109.5, cost: 102.94, co2Kg: 2.442, blocked: false });
    expect(cell(rows, 'metro')).toMatchObject({ timeMin: 76, cost: 86, co2Kg: 0.434, blocked: false });
    expect(cell(rows, 'bus')).toMatchObject({ timeMin: 121.3, cost: 30, co2Kg: 2.842, blocked: false });
    expect(cell(rows, 'active')).toMatchObject({ timeMin: 112, cost: 0, co2Kg: 0, blocked: false, notes: [] });
  });

  it('blocks active travel and slows road modes in heavy rain and bad air', () => {
    const rows = buildDayTable(14, 19, { ...clearDay, rainProb: 85, aqi: 180, tempMax: 41 });
    expect(cell(rows, 'active')).toMatchObject({
      blocked: true,
      timeMin: 112,
      notes: ['Rain 85% — unsafe to walk or cycle', 'AQI 180 — unhealthy to breathe hard', 'Heat 41°C — heat risk'],
    });
    expect(cell(rows, 'cab')).toMatchObject({ timeMin: 123, notes: ['Heavy rain +25% road time'] });
    expect(cell(rows, 'carpool')).toMatchObject({ timeMin: 136.9 });
    expect(cell(rows, 'bus')).toMatchObject({ timeMin: 151.7 });
    expect(cell(rows, 'metro')).toMatchObject({ timeMin: 76, blocked: false, notes: [] });
  });

  it('adds damp-road and poor-air penalties to active travel', () => {
    const rows = buildDayTable(14, 19, { ...clearDay, rainProb: 35, aqi: 120 });
    expect(cell(rows, 'active')).toMatchObject({
      timeMin: 139.1,
      blocked: false,
      notes: ['Damp roads +15% time', 'Poor air +8% time'],
    });
    expect(cell(rows, 'cab')).toMatchObject({ timeMin: 110.2, notes: ['Rain +12% road time'] });
  });

  it('blocks metro on strike and respects custom thresholds', () => {
    const strike = buildDayTable(14, 19, clearDay, ['metro']);
    expect(cell(strike, 'metro')).toMatchObject({
      blocked: true, timeMin: 76, cost: 86, notes: ['Metro strike — service unavailable'],
    });
    const relaxed = buildDayTable(14, 19, { ...clearDay, rainProb: 75, aqi: 40 }, [], { rainBlockProb: 80, aqiBlock: 150, heatBlockC: 38 });
    expect(cell(relaxed, 'active')).toMatchObject({ blocked: false, timeMin: 128.8 });
    const cold = buildDayTable(14, 19, { ...clearDay, tempMax: 4 });
    expect(cell(cold, 'active')).toMatchObject({ blocked: true, notes: ['Cold 4°C — icy risk'] });
  });
});
```

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npx vitest run src/lib/dayTable.test.ts`
Expected: FAIL because `./dayTable` cannot be resolved.

- [ ] **Step 3: Implement `src/lib/dayTable.ts`**

Follow `docs/SPEC.md` section 6 exactly. `blockedModes` defaults to `[]`, `thresholds` defaults to `DEFAULT_THRESHOLDS`. Strike-blocked cells return immediately after base values with no weather notes. Blocked active cells keep base values, rounded. Notes order: rain, AQI, heat, cold. Time penalties for an allowed active cell apply rain first then air. Rounding: time 1 decimal, cost 2 decimals, CO2 3 decimals.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/dayTable.test.ts`
Expected: 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/dayTable.ts src/lib/dayTable.test.ts
git commit -m "feat: add per-day mode cells with weather and strike rules"
```

---

### Task 4: Exact weekly solver and Pareto frontier

**Files:**
- Create: `src/lib/solver.ts`, `src/lib/solver.test.ts`

**Interfaces:**
- Consumes: `MODE_IDS`, `SCHEDULE_COUNT`, `CRUNCH_SLACK_MIN`, `DEFAULT_THRESHOLDS` and mode metadata from `src/lib/modes.ts` (Task 2); `buildDayTable`, `ModeDayCell`, `round1`, `round2`, `round3` from `src/lib/dayTable.ts` (Task 3); `DayInput`, `ModeId`, `WeatherThresholds` from `src/lib/types.ts` (Task 1).
- Produces:
  - `FrontierPoint` `{ timeMin: number; cost: number; co2Kg: number; modes: ModeId[] }`
  - `SolveOptions` `{ corridor: Pick<Corridor, 'oneWayKm' | 'roadSpeedKmh'>; days: DayInput[]; budget: number; extraMinutes: number; thresholds?: WeatherThresholds; crunchSlackMin?: number; now?: () => number }`
  - `SolveResult` `{ evaluated: number; feasibleCount: number; frontier: FrontierPoint[]; best: FrontierPoint | null; fastestFeasible: FrontierPoint | null; maxAllowedTime: number | null; infeasibleReason: string | null; elapsedMs: number; dayTables: ModeDayCell[][]; dayFastestMin: number[] }`
  - `paretoFrontier(points: FrontierPoint[]): FrontierPoint[]`
  - `solveWeek(options: SolveOptions): SolveResult`

- [ ] **Step 1: Write the failing tests**

`src/lib/solver.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { paretoFrontier, solveWeek, type FrontierPoint } from './solver';
import type { DayInput, DayWeather } from './types';

const clearWeather: DayWeather = {
  weekday: 0, date: '2026-12-21', rainProb: 10, tempMax: 28, tempMin: 20, aqi: 60, weatherCode: 1, source: 'sample',
};
const corridor = { oneWayKm: 14, roadSpeedKmh: 19 };

function day(i: number, crunch = false): DayInput {
  return { weather: { ...clearWeather, weekday: i, date: `2026-12-${21 + i}` }, crunch, blockedModes: [] };
}

describe('solveWeek', () => {
  it('evaluates all 3,125 schedules and finds the Delhi best week', () => {
    const result = solveWeek({ corridor, days: [day(0), day(1), day(2), day(3), day(4)], budget: 1200, extraMinutes: 40 });
    expect(result.evaluated).toBe(3125);
    expect(result.elapsedMs).toBeGreaterThanOrEqual(0);
    expect(result.feasibleCount).toBeGreaterThan(0);
    expect(result.dayTables).toHaveLength(5);
    expect(result.dayFastestMin).toEqual([76, 76, 76, 76, 76]);
    expect(result.fastestFeasible).toMatchObject({ timeMin: 380, cost: 430, co2Kg: 2.17 });
    expect(result.maxAllowedTime).toBe(420);
    expect(result.best).toEqual({
      timeMin: 416, cost: 344, co2Kg: 1.736,
      modes: ['active', 'metro', 'metro', 'metro', 'metro'],
    });
  });

  it('returns the best plan for sample-like weather with a Thursday crunch', () => {
    const sample = [
      { rainProb: 10, aqi: 92, tempMax: 30 },
      { rainProb: 35, aqi: 118, tempMax: 31 },
      { rainProb: 75, aqi: 64, tempMax: 27 },
      { rainProb: 15, aqi: 88, tempMax: 32 },
      { rainProb: 20, aqi: 168, tempMax: 33 },
    ];
    const crunch = [false, false, false, true, false];
    const days: DayInput[] = sample.map((w, i) => ({
      weather: { ...clearWeather, ...w, weekday: i, date: `2026-12-${21 + i}` },
      crunch: crunch[i],
      blockedModes: [],
    }));
    const result = solveWeek({ corridor, days, budget: 1200, extraMinutes: 40 });
    expect(result.best).toEqual({
      timeMin: 416, cost: 344, co2Kg: 1.736,
      modes: ['active', 'metro', 'metro', 'metro', 'metro'],
    });
  });

  it('protects speed on crunch days', () => {
    const result = solveWeek({ corridor, days: [day(0, true), day(1), day(2), day(3), day(4)], budget: 1200, extraMinutes: 40 });
    expect(result.best?.modes).toEqual(['metro', 'active', 'metro', 'metro', 'metro']);
  });

  it('blocks active travel in a rainstorm', () => {
    const storm: DayWeather = { ...clearWeather, rainProb: 85, weatherCode: 63 };
    const days: DayInput[] = [0, 1, 2, 3, 4].map((i) => ({ weather: { ...storm, weekday: i }, crunch: false, blockedModes: [] }));
    const result = solveWeek({ corridor, days, budget: 1200, extraMinutes: 40 });
    expect(result.dayTables.flat().filter((c) => c.mode === 'active').every((c) => c.blocked)).toBe(true);
    expect(result.best?.modes).toEqual(['metro', 'metro', 'metro', 'metro', 'metro']);
  });

  it('respects the budget and reports when nothing fits', () => {
    const tight = solveWeek({ corridor, days: [day(0), day(1), day(2), day(3), day(4)], budget: 100, extraMinutes: 40 });
    expect(tight.best?.cost).toBeLessThanOrEqual(100);
    expect(tight.best?.modes).toEqual(['active', 'active', 'active', 'active', 'active']);

    const storm: DayWeather = { ...clearWeather, rainProb: 85 };
    const days: DayInput[] = [0, 1, 2, 3, 4].map((i) => ({ weather: { ...storm, weekday: i }, crunch: false, blockedModes: [] }));
    const none = solveWeek({ corridor, days, budget: 20, extraMinutes: 40 });
    expect(none.best).toBeNull();
    expect(none.feasibleCount).toBe(0);
    expect(none.infeasibleReason).toBe('No weekly plan fits a budget of ₹20. Raise the budget to unlock a schedule.');
  });

  it('lets a larger time allowance lower CO2', () => {
    const days = [day(0), day(1), day(2), day(3), day(4)];
    const strict = solveWeek({ corridor, days, budget: 1200, extraMinutes: 0 });
    const loose = solveWeek({ corridor, days, budget: 1200, extraMinutes: 40 });
    expect(strict.best?.modes).toEqual(['metro', 'metro', 'metro', 'metro', 'metro']);
    expect(strict.best?.co2Kg).toBe(2.17);
    expect(loose.best?.co2Kg).toBe(1.736);
  });

  it('returns a non-dominated sorted frontier of feasible weeks', () => {
    const result = solveWeek({ corridor, days: [day(0), day(1), day(2), day(3), day(4)], budget: 1200, extraMinutes: 40 });
    const frontier = result.frontier;
    expect(frontier.length).toBeGreaterThan(1);
    expect(frontier[0]).toEqual(result.best);
    for (const p of frontier) {
      expect(p.cost).toBeLessThanOrEqual(1200 + 1e-6);
      expect(p.timeMin).toBeLessThanOrEqual((result.maxAllowedTime ?? 0) + 1e-9);
    }
    for (const p of frontier) {
      for (const q of frontier) {
        if (p === q) continue;
        const le = q.cost <= p.cost && q.co2Kg <= p.co2Kg && q.timeMin <= p.timeMin;
        const strict = q.cost < p.cost || q.co2Kg < p.co2Kg || q.timeMin < p.timeMin;
        expect(le && strict).toBe(false);
      }
    }
    for (let i = 1; i < frontier.length; i++) {
      const a = frontier[i - 1];
      const b = frontier[i];
      const ordered = a.co2Kg < b.co2Kg || (a.co2Kg === b.co2Kg && (a.cost < b.cost || (a.cost === b.cost && a.timeMin <= b.timeMin)));
      expect(ordered).toBe(true);
    }
  });

  it('filters dominated and duplicate points directly', () => {
    const p = (timeMin: number, cost: number, co2Kg: number): FrontierPoint => ({ timeMin, cost, co2Kg, modes: ['metro', 'metro', 'metro', 'metro', 'metro'] });
    const out = paretoFrontier([p(10, 5, 5), p(20, 5, 5), p(20, 1, 5), p(10, 5, 5)]);
    expect(out.map((x) => [x.timeMin, x.cost, x.co2Kg])).toEqual([[20, 1, 5], [10, 5, 5]]);
  });
});
```

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npx vitest run src/lib/solver.test.ts`
Expected: FAIL because `./solver` cannot be resolved (and `./weather` is not built yet, which is fine; this task's tests run after Task 5? No: implement the solver against the `DayInput` types so only `./weather` import fails until Task 5 — see note).

- [ ] **Step 3: Implement `src/lib/solver.ts`**

Follow `docs/SPEC.md` section 7 exactly. Use `MODE_IDS` order for base-5 digits with `Math.floor(code / 5 ** d) % 5` for day `d` (day 0 changes fastest). Default `crunchSlackMin` to `CRUNCH_SLACK_MIN`, `thresholds` to `DEFAULT_THRESHOLDS`, `now` to `() => performance.now()`. `dayFastestMin[d]` is the minimum `timeMin` among not-blocked cells, or `Infinity`. Allowed on a crunch day: `timeMin <= dayFastestMin[d] + crunchSlackMin + 1e-9`. Budget filter: `cost <= budget + 1e-6`. Round totals before comparing, storing, and frontier work. `feasible` = candidates with `timeMin <= maxAllowedTime + 1e-9`. `best` = `frontier[0]`; if `feasible` is empty after the `maxAllowedTime` filter, return `infeasibleReason: 'No weekly plan fits the time limit. Raise the extra weekly time.'` with `best: null`.

`paretoFrontier`: dedupe by `` `${cost.toFixed(2)}|${co2Kg.toFixed(3)}|${timeMin.toFixed(1)}` `` keeping the first occurrence, remove any point dominated by another (`<=` on all three, `<` on at least one), then sort by `co2Kg` asc, `cost` asc, `timeMin` asc.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/solver.test.ts`
Expected: 8 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/solver.ts src/lib/solver.test.ts
git commit -m "feat: add exact 3,125-schedule weekly solver and Pareto frontier"
```

---

### Task 5: Weather, geocoding, sample week, and scenarios

**Files:**
- Create: `src/lib/weather.ts`, `src/lib/scenario.ts`, `src/lib/weather.test.ts`, `src/lib/scenario.test.ts`

**Interfaces:**
- Consumes: `DayWeather`, `ModeId`, `Scenario`, `GeoPlace` from `src/lib/types.ts` (Task 1).
- Produces:
  - `src/lib/weather.ts`: `WEEKDAY_LABELS: readonly string[]` (`['Mon','Tue','Wed','Thu','Fri']`), `toIsoDate(d: Date): string`, `pickNextWeekdays(today: Date): Date[]`, `sampleWeek(today?: Date): DayWeather[]`, `weatherInfo(code: number, rainProb: number): { icon: string; label: string }`, `aqiBand(aqi: number): { label: string; tone: 'good' | 'moderate' | 'sensitive' | 'unhealthy' | 'very-unhealthy' }`, `ForecastPayload`, `AirPayload`, `parseOpenMeteo(forecast: ForecastPayload, air: AirPayload, today: Date): DayWeather[]`, `fetchLiveWeek(latitude: number, longitude: number, fetchImpl?: typeof fetch, timeoutMs?: number): Promise<DayWeather[]>`, `loadWeek(latitude: number, longitude: number, fetchImpl?: typeof fetch, timeoutMs?: number): Promise<{ days: DayWeather[]; status: 'live' | 'sample' }>`, `geocodeCity(name: string, fetchImpl?: typeof fetch): Promise<GeoPlace | null>`.
  - `src/lib/scenario.ts`: `applyScenario(days: DayWeather[], scenario: Scenario): DayWeather[]`, `scenarioBlockedModes(scenario: Scenario, weekday: number): ModeId[]`.

- [ ] **Step 1: Write the failing tests**

`src/lib/weather.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  aqiBand, geocodeCity, loadWeek, parseOpenMeteo, pickNextWeekdays, sampleWeek, toIsoDate, weatherInfo,
} from './weather';

const today = new Date(2026, 11, 19); // Saturday

const forecast = {
  daily: {
    time: ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'],
    temperature_2m_max: [30, 31, null, 33, 34],
    temperature_2m_min: [20, 21, 22, 23, 24],
    precipitation_probability_max: [10, null, 70, 20, 30],
    weather_code: [1, 2, 3, 61, 0],
  },
};
const air = {
  hourly: {
    time: ['2026-12-21T09:00', '2026-12-22T09:00', '2026-12-22T12:00', '2026-12-23T00:00', '2026-12-23T03:00'],
    us_aqi: [90, null, 110, null, 60],
  },
};

describe('weather helpers', () => {
  it('picks the next five weekdays', () => {
    expect(pickNextWeekdays(today).map(toIsoDate)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']);
    expect(pickNextWeekdays(new Date(2026, 11, 16)).map(toIsoDate)).toEqual(['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-21', '2026-12-22']);
  });

  it('builds the fixed sample week', () => {
    const week = sampleWeek(today);
    expect(week.map((d) => d.date)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']);
    expect(week.map((d) => d.rainProb)).toEqual([10, 35, 75, 15, 20]);
    expect(week.map((d) => d.aqi)).toEqual([92, 118, 64, 88, 168]);
    expect(week.map((d) => d.tempMax)).toEqual([30, 31, 27, 32, 33]);
    expect(week.map((d) => d.tempMin)).toEqual([21, 22, 20, 23, 24]);
    expect(week.map((d) => d.weatherCode)).toEqual([1, 51, 63, 2, 1]);
    expect(week.every((d) => d.source === 'sample' && d.weekday === week.indexOf(d))).toBe(true);
  });

  it('labels weather codes and AQI bands', () => {
    expect(weatherInfo(0, 10)).toEqual({ icon: '☀️', label: 'Clear' });
    expect(weatherInfo(0, 50)).toEqual({ icon: '⛅', label: 'Bright spells' });
    expect(weatherInfo(63, 80)).toEqual({ icon: '🌧️', label: 'Rain' });
    expect(weatherInfo(95, 90)).toEqual({ icon: '⛈️', label: 'Thunderstorm' });
    expect(weatherInfo(45, 20)).toEqual({ icon: '🌫️', label: 'Fog' });
    expect(aqiBand(50)).toEqual({ label: 'Good', tone: 'good' });
    expect(aqiBand(100)).toEqual({ label: 'Moderate', tone: 'moderate' });
    expect(aqiBand(150)).toEqual({ label: 'Unhealthy for sensitive groups', tone: 'sensitive' });
    expect(aqiBand(200)).toEqual({ label: 'Unhealthy', tone: 'unhealthy' });
    expect(aqiBand(300)).toEqual({ label: 'Very unhealthy', tone: 'very-unhealthy' });
    expect(aqiBand(301)).toEqual({ label: 'Hazardous', tone: 'very-unhealthy' });
  });

  it('parses Open-Meteo payloads with fallbacks', () => {
    const week = parseOpenMeteo(forecast, air, today);
    expect(week.map((d) => d.date)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']);
    expect(week.map((d) => d.aqi)).toEqual([90, 110, 60, 60, 60]);
    expect(week.map((d) => d.rainProb)).toEqual([10, 20, 70, 20, 30]);
    expect(week.map((d) => d.tempMax)).toEqual([30, 31, 28, 33, 34]);
    expect(week.every((d) => d.source === 'live')).toBe(true);
    expect(() => parseOpenMeteo({}, {}, today)).toThrow('Forecast data missing');
  });

  it('loads live data or falls back to the sample week', async () => {
    const fakeFetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      return { ok: true, json: async () => (url.includes('air-quality-api') ? air : forecast) } as Response;
    }) as unknown as typeof fetch;
    const live = await loadWeek(28.6, 77.2, fakeFetch);
    expect(live.status).toBe('live');
    expect(live.days[0].source).toBe('live');
    expect(live.days[0].aqi).toBe(90);

    const failing = (async () => { throw new Error('network down'); }) as unknown as typeof fetch;
    const offline = await loadWeek(28.6, 77.2, failing);
    expect(offline.status).toBe('sample');
    expect(offline.days).toHaveLength(5);
    expect(offline.days.every((d) => d.source === 'sample')).toBe(true);
  });

  it('geocodes a city and handles missing or failed results', async () => {
    const geoFetch = (payload: unknown) => (async () => ({ ok: true, json: async () => payload })) as unknown as typeof fetch;
    const place = await geocodeCity('Pune', geoFetch({ results: [{ name: 'Pune', latitude: 18.52, longitude: 73.85, admin1: 'Maharashtra' }] }));
    expect(place).toEqual({ name: 'Pune', latitude: 18.52, longitude: 73.85, admin1: 'Maharashtra' });
    expect(await geocodeCity('Nowhere', geoFetch({ results: [] }))).toBeNull();
    const failing = (async () => { throw new Error('network down'); }) as unknown as typeof fetch;
    await expect(geocodeCity('Pune', failing)).rejects.toThrow('network down');
  });
});
```

`src/lib/scenario.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { applyScenario, scenarioBlockedModes } from './scenario';
import { sampleWeek } from './weather';

describe('scenarios', () => {
  const base = sampleWeek(new Date(2026, 11, 19));
  it('applies weather overrides', () => {
    expect(applyScenario(base, 'rainstorm').every((d) => d.rainProb === 85 && d.weatherCode === 63)).toBe(true);
    expect(applyScenario(base, 'aqi').every((d) => d.aqi === 185)).toBe(true);
    expect(applyScenario(base, 'heat').every((d) => d.tempMax === 41)).toBe(true);
    expect(applyScenario(base, 'live')).toEqual(base);
    expect(applyScenario(base, 'strike')).toEqual(base);
  });
  it('blocks metro only on Wednesday during a strike', () => {
    expect(scenarioBlockedModes('strike', 2)).toEqual(['metro']);
    expect(scenarioBlockedModes('strike', 1)).toEqual([]);
    expect(scenarioBlockedModes('rainstorm', 2)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npx vitest run src/lib/weather.test.ts src/lib/scenario.test.ts`
Expected: FAIL because `./weather` and `./scenario` cannot be resolved.

- [ ] **Step 3: Implement `src/lib/weather.ts` and `src/lib/scenario.ts`**

Follow `docs/SPEC.md` section 8 exactly. Use a private `fetchJson(url: URL, fetchImpl: typeof fetch, timeoutMs: number)` with `AbortController` and `clearTimeout` in `finally`; throw `new Error('Request failed: ' + res.status)` on non-OK. `fetchLiveWeek` calls forecast and air-quality in parallel, then uses `forecast.daily?.time?.[0]` as the local "today" date for `parseOpenMeteo`. `weatherInfo`, `aqiBand`, and `WEEKDAY_LABELS` follow section 8/9 copy.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/weather.test.ts src/lib/scenario.test.ts`
Expected: 8 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/weather.ts src/lib/scenario.ts src/lib/weather.test.ts src/lib/scenario.test.ts
git commit -m "feat: add Open-Meteo loading, sample fallback, and demo scenarios"
```

---

### Task 6: Summary math, app shell, controls bar, and day cards

**Files:**
- Create: `src/lib/summary.ts`, `src/lib/summary.test.ts`
- Create: `src/components/ControlsBar.tsx`, `src/components/DayCard.tsx`
- Modify: `src/App.tsx` (replace placeholder), `src/styles.css` (design tokens and layout)

**Interfaces:**
- Consumes: Tasks 1-5 modules: `solveWeek`, `ModeDayCell`, `FrontierPoint`; `applyScenario`, `scenarioBlockedModes`; `WEEKDAY_LABELS`, `weatherInfo`, `aqiBand`, `sampleWeek`, `loadWeek`, `geocodeCity`; `CORRIDORS`, `customCorridor`; `format*`; `DEFAULT_THRESHOLDS`.
- Produces:
  - `src/lib/summary.ts`: `BaselineTotals { timeMin: number; cost: number; co2Kg: number }`, `SavingsSummary { co2CutPct: number; costSaved: number; costCutPct: number; timeDeltaPerDay: number }`, `computeCabBaseline(dayTables: ModeDayCell[][]): BaselineTotals`, `summarizeSavings(plan: FrontierPoint, baseline: BaselineTotals): SavingsSummary`.
  - `ControlsBar` props: `{ corridors: readonly Corridor[]; location: Corridor; weatherStatus: WeatherStatus; onPickCorridor(corridor: Corridor): void; onPickPlace(place: GeoPlace): void }`.
  - `DayCard` props: `{ weather: DayWeather; crunch: boolean; onToggleCrunch(): void; chosen: ModeDayCell | null; activeBlockedNote: string | null }`.

- [ ] **Step 1: Write the failing summary tests**

`src/lib/summary.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { computeCabBaseline, summarizeSavings } from './summary';
import { buildDayTable } from './dayTable';
import type { DayWeather } from './types';
import type { FrontierPoint } from './solver';

const clear: DayWeather = {
  weekday: 0, date: '2026-12-21', rainProb: 10, tempMax: 28, tempMin: 20, aqi: 60, weatherCode: 1, source: 'sample',
};
const plan: FrontierPoint = {
  timeMin: 416, cost: 344, co2Kg: 1.736,
  modes: ['active', 'metro', 'metro', 'metro', 'metro'],
};

describe('summary', () => {
  it('sums the solo cab baseline from day tables', () => {
    const tables = [0, 1, 2, 3, 4].map((i) => buildDayTable(14, 19, { ...clear, weekday: i }));
    expect(computeCabBaseline(tables)).toEqual({ timeMin: 492, cost: 3000, co2Kg: 22.615 });
    expect(computeCabBaseline([])).toEqual({ timeMin: 0, cost: 0, co2Kg: 0 });
  });

  it('summarises savings against solo cab', () => {
    expect(summarizeSavings(plan, { timeMin: 492, cost: 3000, co2Kg: 22.615 })).toEqual({
      co2CutPct: 92, costSaved: 2656, costCutPct: 89, timeDeltaPerDay: -15.2,
    });
  });

  it('returns zero percentages when the baseline is empty', () => {
    const out = summarizeSavings(plan, { timeMin: 0, cost: 0, co2Kg: 0 });
    expect(out.co2CutPct).toBe(0);
    expect(out.costCutPct).toBe(0);
    expect(out.costSaved).toBe(0);
  });
});
```

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npx vitest run src/lib/summary.test.ts`
Expected: FAIL because `./summary` cannot be resolved.

- [ ] **Step 3: Implement `src/lib/summary.ts`**

`computeCabBaseline`: find the `mode === 'cab'` cell in each day table, sum, return rounded totals (time 1 dp, cost 2 dp, CO2 3 dp); empty input returns zeros. `summarizeSavings`: `co2CutPct = baseline.co2Kg > 0 ? Math.round((1 - plan.co2Kg / baseline.co2Kg) * 100) : 0`; `costCutPct = baseline.cost > 0 ? Math.round((1 - plan.cost / baseline.cost) * 100) : 0`; `costSaved = round2(baseline.cost - plan.cost)`; `timeDeltaPerDay = round1((plan.timeMin - baseline.timeMin) / 5)`.

- [ ] **Step 4: Run summary tests**

Run: `npx vitest run src/lib/summary.test.ts`
Expected: 3 tests PASS.

- [ ] **Step 5: Build `ControlsBar.tsx` and `DayCard.tsx`**

`ControlsBar`: keeps `query`, `searching`, `error` local state. On submit, calls `geocodeCity(query)`; on a place, calls `onPickPlace(place)` and clears the query; on `null`, shows "City not found. Check the spelling and try again."; on throw, shows "Lookup failed. Check your connection, or pick a preset." Renders preset pills (active pill styled with `aria-pressed`), the search form, the hint "Typed cities use a 12 km commute. Presets use real corridor lengths.", and a status chip: `loading` -> "Fetching live weather…", `live` -> "Live forecast · {location.city}", `sample` -> "Sample data (offline)".

`DayCard`: renders the weekday label from `WEEKDAY_LABELS[weather.weekday]`, `formatDateShort(weather.date)`, weather icon and label, `"{tempMax}°C · {rainProb}% rain"`, AQI chip with `aqiBand` label and `data-tone={tone}`, chosen mode icon/label and three stats (`formatDuration(timeMin)`, `formatCurrency(cost)`, `formatKg(co2Kg)`), chosen notes joined with " · ", the blocked-active line "🚲 Cycle blocked — {first note}" when `activeBlockedNote` is set, and a crunch toggle button with `aria-pressed={crunch}`. When chosen is null, show "No plan for this day" instead of stats.

- [ ] **Step 6: Wire `App.tsx` and write `styles.css`**

`App` state: `location` (`CORRIDORS[0]`), `days` (`sampleWeek()`), `weatherStatus` (`'loading'`), `crunch` (`[false, false, false, true, false]`), `budget` (`1200`), `extraMinutes` (`40`), `thresholds` (`DEFAULT_THRESHOLDS`), `scenario` (`'live'`), `adopted` (`null`).

Effect on `[location.latitude, location.longitude]`: set `weatherStatus('loading')`; call `loadWeek(...)`; if not cancelled, set `days` and `weatherStatus` from the result. Cleanup sets `cancelled = true`.

Derived with `useMemo`: `effectiveDays = applyScenario(days, scenario)`; `dayInputs` from effectiveDays, `crunch`, and `scenarioBlockedModes(scenario, i)`; `result = solveWeek({ corridor: location, days: dayInputs, budget, extraMinutes, thresholds })`. `cabBaseline = computeCabBaseline(result.dayTables)`. `plan = adopted ?? result.best`. For each day card, find the chosen cell by `plan.modes[d]` (or null) and the active cell's first blocked note.

Layout: header with brand "CommuteMix", tagline "Plan your whole commute week.", badge "SS2 · Greener Commute Planner"; `ControlsBar`; a five-card responsive grid (`grid-template-columns: repeat(auto-fit, minmax(200px, 1fr))`); a plan totals line "Your week: {formatDuration} · {formatCurrency} · {formatKg}" (or the infeasible reason when null). CSS tokens: warm paper background `#f4f1ea`, surface `#fffdf8`, ink `#18211b`, muted `#5c665e`, line `#dcd6c8`, green `#0e6b45`, green-soft `#e3f0e8`, amber `#b45309`, amber-soft `#fdf0d5`; display font `'Fraunces', Georgia, serif`, body font `'Inter', system-ui, sans-serif`. Visible `:focus-visible` outline (`2px solid var(--green)` with offset). Max width 1180px.

- [ ] **Step 7: Verify build and preview**

Run: `npm run build`
Expected: build succeeds with no TypeScript errors.
Then run `npm run dev` on 127.0.0.1, open the preview, and check: five day cards appear; typing "Pune" changes the city; typing "Nowhere" shows the city-not-found message and keeps the previous city; with devtools set to offline, the chip reads "Sample data (offline)" and cards still show a plan.

- [ ] **Step 8: Commit**

```bash
git add src/lib/summary.ts src/lib/summary.test.ts src/components src/App.tsx src/styles.css
git commit -m "feat: add weekday cards, corridor controls, and live/sample weather wiring"
```

---

### Task 7: Summary panel, sliders, weather rules, and scenarios

**Files:**
- Create: `src/components/SummaryPanel.tsx`
- Modify: `src/App.tsx` (pass state and handlers), `src/styles.css` (panel, sliders, scenario buttons)

**Interfaces:**
- Consumes: `summarizeSavings`, `BaselineTotals` (Task 6); `formatCurrency`, `formatDuration`, `formatKg`, `formatSignedMinutes`; `solveWeek` result types; `WeatherThresholds`, `Scenario` types; `DEFAULT_THRESHOLDS`.
- Produces: `SummaryPanel` props `{ plan: FrontierPoint | null; result: SolveResult; baseline: BaselineTotals; adopted: boolean; onResetAdopted(): void; budget: number; extraMinutes: number; thresholds: WeatherThresholds; scenario: Scenario; onBudgetChange(value: number): void; onExtraChange(value: number): void; onThresholdsChange(value: WeatherThresholds): void; onScenarioChange(value: Scenario): void }`.

- [ ] **Step 1: Build `SummaryPanel.tsx`**

Rendering rules (copy is fixed in `docs/SPEC.md` section 9):
- When `plan` is null: show `result.infeasibleReason` in a warning box and "Try a higher budget or press Live weather." Do not render tiles.
- When `plan` is not null: totals line "Your week: {formatDuration(plan.timeMin)} · {formatCurrency(plan.cost)} · {formatKg(plan.co2Kg)}" and three tiles from `summarizeSavings(plan, baseline)`: "CO₂ cut {co2CutPct}%", "Money saved {formatCurrency(costSaved)}/wk", "Time vs cab {formatSignedMinutes(timeDeltaPerDay)}/day".
- If `adopted`: show a chip "Adopted from frontier" and a "Back to best" button that calls `onResetAdopted`.
- Sliders: each `<label htmlFor>` + `<input type="range">` + value text. Budget: min 300, max 6000, step 50, value `formatCurrency(budget)`. Extra time: min 0, max 240, step 5, value `+{extraMinutes} min`.
- `<details>` titled "Weather rules (design defaults)" containing three sliders with labels and outputs: "Rain block" (min 20, max 80, step 5, value `{rainBlockProb}%`), "AQI block" (min 100, max 250, step 10), "Heat block" (min 30, max 45, step 1, value `{heatBlockC}°C`). Footnote exactly: "Defaults follow EPA AQI and NWS heat guidance. These are design rules, not official safety limits."
- Scenario buttons: "🌧 Rainstorm", "🌫 AQI spike", "🚇 Metro strike", "🔥 Heatwave"; each `aria-pressed={scenario === value}` and sets the scenario. When `scenario !== 'live'`, also show "↺ Live weather".

- [ ] **Step 2: Wire the panel into `App.tsx`**

Add `onThresholdsChange={(value) => setThresholds(value)}`, `onScenarioChange={setScenario}`, `onBudgetChange={setBudget}`, `onExtraChange={setExtraMinutes}`, `onResetAdopted={() => setAdopted(null)}`. Pass `adopted={adopted !== null}` and `plan={plan}`.

- [ ] **Step 3: Add styles**

Panel card styling, two-column grid at >= 900 px (cards left, summary right), sliders with `accent-color: var(--green)`, scenario buttons as soft pills with `aria-pressed` green state, warning box amber-soft with dark amber text meeting 4.5:1.

- [ ] **Step 4: Verify build and preview**

Run: `npm run build`
Expected: build succeeds.
In the preview check: dragging budget to ₹300 keeps a valid plan with cost <= ₹300; clicking "Rainstorm" turns all active cells blocked and changes the plan; clicking "Metro strike" blocks metro on Wednesday; dragging "AQI block" to 250 unblocks cycling on a day with AQI 168 in sample data; moving "Extra weekly time" to 0 changes the plan to all metro on clear sample days.

- [ ] **Step 5: Commit**

```bash
git add src/components/SummaryPanel.tsx src/App.tsx src/styles.css
git commit -m "feat: add summary panel with sliders, weather rules, and scenario buttons"
```

---

### Task 8: Pareto frontier chart with click-to-adopt

**Files:**
- Create: `src/components/ParetoChart.tsx`
- Modify: `src/App.tsx` (render chart, `adopted` state, reset on input change), `src/styles.css` (chart card, tooltip)

**Interfaces:**
- Consumes: `FrontierPoint` (Task 4), `formatCurrency`, `formatDuration`, `formatKg` (Task 1).
- Produces: `ParetoChart` props `{ frontier: FrontierPoint[]; best: FrontierPoint | null; plan: FrontierPoint | null; onAdopt(point: FrontierPoint): void }`.

- [ ] **Step 1: Build `ParetoChart.tsx`**

SVG with `viewBox="0 0 640 320"`, padding `{ left: 56, right: 20, top: 20, bottom: 44 }`. Map x = weekly time (`minT`..`maxT`), y = weekly CO₂ (`minC`..`maxC`), with a fallback span of 1 when all values are equal. Four ticks per axis; x tick labels in minutes (`"{n} min"`), y tick labels in kg (`n.toFixed(1)`). Grid lines in `var(--line)`. Axis titles: "Weekly time (min)" and "Weekly CO₂ (kg)".

Each frontier point is a `<g>` with `role="button"`, `tabIndex={0}`, `aria-label="Adopt plan: {duration}, {cost}, {kg} CO₂"`, `onClick={() => onAdopt(point)}`, and `onKeyDown` handling Enter and Space. Circle radius 5, fill interpolated from `#0e6b45` (lowest cost) to `#d97706` (highest cost); best point gets radius 7 and a ring; `plan` gets a dark ink ring. Hover sets a tooltip state shown near the point (clamped inside the viewBox). If `frontier` is empty, render a bordered box with "No feasible week to plot. Raise the budget or clear the scenario."

Caption and headings exactly as in `docs/SPEC.md` section 9. Add a small legend: green dot "Low cost", amber dot "High cost", ring "Best".

- [ ] **Step 2: Wire adoption in `App.tsx`**

Add `useEffect(() => { setAdopted(null); }, [location, effectiveDays, crunch, budget, extraMinutes, thresholds, scenario]);`. Render `<ParetoChart frontier={result.frontier} best={result.best} plan={plan} onAdopt={setAdopted} />` in a card below the plan area. `onResetAdopted` is already wired from Task 7.

- [ ] **Step 3: Verify build and preview**

Run: `npm run build`
Expected: build succeeds.
In the preview check: the chart shows dots with the best dot ringed; clicking a non-best dot changes the day cards and shows the "Adopted from frontier" chip; dragging any slider or changing a scenario clears the adoption and the chip; keyboard Tab reaches dots and Enter adopts one; folding the viewport to 390 px width keeps the chart readable with no horizontal scroll.

- [ ] **Step 4: Commit**

```bash
git add src/components/ParetoChart.tsx src/App.tsx src/styles.css
git commit -m "feat: add interactive Pareto frontier chart with adopt and reset"
```

---

### Task 9: Math drawer, attribution, and accessibility pass

**Files:**
- Create: `src/components/MathDrawer.tsx`
- Modify: `src/App.tsx` (render drawer and footer attribution), `src/components/ControlsBar.tsx` (attribution link under the weather chip), `src/styles.css` (drawer and footer styles)

**Interfaces:**
- Consumes: `SolveResult` (Task 4), `MODES`, `MODE_BY_ID`, `baseTimeMin`, `baseCost`, `DEFAULT_THRESHOLDS` (Task 2), `formatCurrency`, `formatDuration` (Task 1), `WeatherThresholds`, `Corridor` types.
- Produces: `MathDrawer` props `{ result: SolveResult; plan: FrontierPoint | null; corridor: Corridor; thresholds: WeatherThresholds }`. Footer attribution link: `<a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>`.

- [ ] **Step 1: Build `MathDrawer.tsx`**

`<details>` with `<summary>Inspect the solver math</summary>`. Content:
- Four telemetry tiles: "3,125 schedules evaluated", "{result.feasibleCount} feasible", "{result.frontier.length} on frontier", "{result.elapsedMs.toFixed(1)} ms solve time".
- Fastest feasible week line when present: "Fastest feasible week: {formatDuration(timeMin)} · {formatCurrency(cost)} · {formatKg(co2Kg)} — time cap {result.maxAllowedTime} min".
- Factors table with one row per mode from `MODES`: label, base time for the corridor (`baseTimeMin` rounded to 1 dp + " min"), base cost (`formatCurrency(baseCost(...))`), "CO₂ {co2 g/pass-km}" (`co2KgPerPassengerKm * 1000` to 1 dp), and `fareNote`.
- Rules list: objective (lowest weekly CO₂, then cost, then time); budget cap; time cap = fastest feasible week + extra minutes; crunch rule (only modes within 8 min of the day's fastest available mode); active blocks using `thresholds` values; road rain penalties (30% -> +12%, 60% -> +25%); metro unaffected by weather; weather rules are design defaults, not official safety limits; emission factors are DEFRA 2026 UK proxies (average factors; marginal transit savings may be larger); data by Open-Meteo CC BY 4.0.

- [ ] **Step 2: Add attribution and accessibility fixes**

Add the attribution link in the controls bar next to the weather chip and in the app footer (footer copy: "CC BY 4.0 · Emission factors: DEFRA 2026 UK proxies"). Ensure every slider has an id and matching `htmlFor`; ensure all icon-only or toggle controls have accessible names; add `:focus-visible` styles for links, buttons, sliders, dots, and `<summary>`; confirm text and chip contrast against `--surface` and soft backgrounds meets 4.5:1.

- [ ] **Step 3: Verify build and preview**

Run: `npm run build`
Expected: build succeeds.
In the preview check: the drawer opens by keyboard; telemetry tiles show 3,125 and a feasible count; table lists all five modes; the Open-Meteo link appears next to the weather chip and in the footer; tab through the whole page with no unreachable control; check contrast of muted text and chips.

- [ ] **Step 4: Commit**

```bash
git add src/components/MathDrawer.tsx src/components/ControlsBar.tsx src/App.tsx src/styles.css
git commit -m "feat: add solver math drawer, Open-Meteo attribution, and accessibility polish"
```

---

### Task 10: Final QA, deployment, and demo freeze

**Files:**
- Modify: `src/App.tsx`, `src/styles.css` only if a QA check finds a defect.
- Modify: `README.md` only if a command or link changed.

**Interfaces:**
- Consumes: everything above.
- Produces: a deployed production URL, a frozen code state, and a recorded 60-second backup video.

- [ ] **Step 1: Run the full check**

Run: `npm test && npm run build`
Expected: all test files PASS; build succeeds with no warnings or TypeScript errors.

- [ ] **Step 2: Run the acceptance checklist in a preview of the production build**

Run: `npm run preview`, open `http://127.0.0.1:4173`, and verify each line of `docs/SPEC.md` section 10:
1. Default Delhi state shows a feasible week; with sample weather the best week is 1 active day + 4 metro days.
2. Rainstorm blocks active travel on all five days and the best week uses no active day.
3. Budget 20 with rainstorm shows "No weekly plan fits a budget of ₹20. Raise the budget to unlock a schedule." and no tiles.
4. Searching "Nowhere" shows the not-found message and keeps the previous corridor and plan.
5. With the network blocked, the app loads the sample week and shows "Sample data (offline)".
6. Clicking a frontier dot adopts a week; changing any input clears the adoption.
7. Keyboard-only use can reach search, presets, crunch toggles, sliders, scenario buttons, chart dots, and both `<details>` panels.
8. At 390 px width there is no horizontal scroll and long city names wrap.
9. The Open-Meteo attribution link is visible next to the weather chip.

- [ ] **Step 3: Deploy the static build**

Deploy the repository with Vercel (Hobby, non-commercial) or Netlify. Build command: `npm run build`; output directory: `dist`. Open the production URL in a fresh browser window and repeat checks 1, 2, 5, and 9.

- [ ] **Step 4: Record the backup video and freeze**

Record a 60-second screen capture of this exact path: open app -> point at five day cards -> toggle crunch -> Rainstorm -> drag extra time -> click a frontier dot -> Back to best -> open math drawer. Freeze the deploy. Rehearse the 2-minute pitch from `README.md`.

- [ ] **Step 5: Commit and tag**

```bash
git add -A
git commit -m "chore: final QA fixes and demo freeze"
git tag v1.0.0
```
