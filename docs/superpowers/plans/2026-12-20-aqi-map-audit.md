# AQI Map, AQI Routing, and Copy/Math Audit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Audit every component's text against its math/logic, add an AQI-colored map (light blue for low AQI, red for high AQI) with AQI-aware routes, and make the onboarding vehicle choice a preference only.

**Architecture:** Keep the Vite + React + TypeScript single-page app with no backend. Add one pure module (`aqiGrid.ts`) that builds a 4×4 AQI grid around origin + destination, parses batched Open-Meteo data, and resolves cell colors/nearest PM2.5 values. Extend the existing exposure model to use spatial PM2.5 from that grid, and reuse the same grid in Leaflet for the colored overlay, legend, and cleaner-route selection. UI copy is derived from tested helper functions where money/CO₂ copy is calculated.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Leaflet loaded as `window.L`, Open-Meteo Air Quality/Forecast/Geocoding APIs, OSRM, Overpass, Reclaim, DMRC, Photon. No new dependencies.

**Spec:** `docs/SPEC.md` (updated in Task 1; this plan's values override the previous primary-vehicle and single-PM2.5 rules).

## Global Constraints

- No backend, accounts, API keys, analytics, cookies, or fabricated data.
- Real routes and verified fares only. Never draw a route line that a provider did not return.
- All trip values are round trip: `2 × one-way`. One-way distance must be labeled "each way" or "one way".
- Mode tie-break order: `['walk', 'cycle', 'bus', 'metro', 'cab']`. Preference breaks ties only after CO₂, fare, and duration are equal; it never overrides the best option.
- Local storage keys stay `vv:profile`, `vv:location`, `vv:destination`, `vv:trips`. Keep the stored field name `primaryMode` for profile compatibility; all user-facing copy says "Preferred vehicle" / "preference".
- AQI map palette: Good ≤50 `#bae6fd`; Satisfactory ≤100 `#7dd3fc`; Moderate ≤200 `#fde047`; Poor ≤300 `#ef4444`; Very poor ≤400 `#b91c1c`; Severe >400 `#7f1d1d`. Low AQI is light blue; high AQI (Poor and above) is red.
- AQI grid: 4×4 cells, 20% padding around origin/destination bounds, minimum padding 0.05° latitude and longitude. Open-Meteo grid estimates are not street sensors and must be labeled as estimates.
- Active routes use area PM2.5 from the grid when every sampled point resolves; otherwise they fall back to the regional Open-Meteo PM2.5 value with road multipliers, and otherwise to fastest-only. No mixed claim.
- Do not push or deploy. Use conventional local commits only.
- `npm test`, `npm run typecheck`, and `npm run build` must pass.

## Review Focus

- A partial Open-Meteo grid response or missing `current` block: a user expects those map cells to stay uncolored and null-aware, with no invented value. Test in Task 5.
- AQI grid fetch failure or all-null grid: a user expects transit/weather to still work, active routes to keep the fastest route, and copy not to claim an area-AQI comparison. Tests in Tasks 5 and 6.
- Spatial PM2.5 makes a detour cleaner, but the detour is over 25% slower or cuts dose under 10%: a user expects the fastest route to stay. Tests in Task 6.
- Decimal CPCB pollutant values on band boundaries (PM2.5 `30.5`, `60.5`; CO `1.05`): a user expects a valid AQI, not `null` from the old integer range gaps. Test in Task 2.
- Cab route distance differs from the best option's distance (metro): a user expects CO₂ savings against the real cab option's round-trip CO₂, not a cab covering only the metro distance. Test in Task 3.

---

## File Structure

| File | Responsibility |
|---|---|
| `docs/SPEC.md` | Updated authoritative spec for AQI map, routing, preference, copy, and math rules |
| `src/lib/weather.ts` | CPCB math (gap fix), no mixed US-AQI fallback, AQI palette helpers |
| `src/lib/aqiGrid.ts` | **New.** Build grid cells, parse/fetch batched Open-Meteo AQI, nearest PM2.5, grid color helpers |
| `src/lib/exposure.ts` | Spatial PM2.5 dose, area-AQI confidence, clean active route, clean cab route, badge copy |
| `src/lib/recommend.ts` | Baseline cab CO₂ from the usable cab option; preference remains final tie-break |
| `src/lib/planTrip.ts` | Pass AQI grid to active/cab route selection; use selected cab route for fare/CO₂ |
| `src/lib/routing/osrm.ts` | Request 2 alternatives for car as well as bike/foot |
| `src/lib/copy.ts` | **New.** Tested savings sentence shared by card and dialog |
| `src/components/Onboarding.tsx` | Preferred-vehicle preference copy and label |
| `src/components/PrivacyPolicy.tsx` | Truthful storage, Photon, OSM tiles, and AQI grid disclosures |
| `src/components/RecommendationCard.tsx` | Exact round-trip/one-way labels, shared savings/exposure copy |
| `src/components/Co2ImpactDialog.tsx` | Formatted distance, savings copy, source attribution by actual mode |
| `src/components/MathDrawer.tsx` | Correct formula, conditional fallback text, round-trip fare label |
| `src/components/MonthlyDashboard.tsx` | Round-trip distance label, walk/cycle days copy, accurate hint |
| `src/components/ControlsBar.tsx` | Provider-fare hint matches actual fare sources |
| `src/components/MapPicker.tsx` | AQI overlay + legend, route casing, destination restore, route notice |
| `src/App.tsx` | Shared AQI grid fetch/state, clear stale routes, map props, source list |
| `src/styles.css` | AQI legend styles |

---

### Task 1: Update the specification to the audited contract

**Files:**
- Modify: `docs/SPEC.md`

**Interfaces:**
- Consumes: current `docs/SPEC.md` sections 1–12.
- Produces: authoritative rules used by Tasks 2–8.

- [ ] **Step 1: Update `docs/SPEC.md` with the exact new rules**

Copy these rules into the matching sections:

- Section 3 (weather/AQI): CPCB concentration gaps use the next band's lower bound; non-finite or negative concentrations return `null`; remove US-AQI fallback (AQI is `null` when CPCB cannot be computed). Add the AQI map palette and 4×4 grid rule from Global Constraints.
- Section 6 (providers): OSRM requests `alternatives=2` for car, bike, and foot. Add batched Open-Meteo grid request: `latitude` and `longitude` comma-separated for all 16 cell centers, `current=pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone`, `timezone=auto`, timeout 8000 ms; parse by response index, using CPCB AQI only.
- Section 7 (pollution model): replace the single-PM2.5 formula with `Dose = ventilation rate × durationMin × mean(PM2.5 at each sample point × road multiplier at that point)`. `confidence` is `'area-aqi-model'` when every sampled route point has grid PM2.5, `'road-type-model'` when regional weather PM2.5 is used instead, and `'fastest-only'` when neither source or Overpass is available. Cab alternatives use `durationMin × mean(PM2.5)` with the same 1.25× detour cap and 10% cut; no ventilation claim for cab.
- Section 8 (best option): baseline cab CO₂ is the usable cab option's round-trip CO₂, or `round3(2 × best one-way km × 0.16152)` when no cab option exists. Preference wording: "Preferred vehicle breaks ties only after CO₂, fare, and time." Keep stored `primaryMode`.
- Section 9 (monthly): labels "Round-trip distance" and "walking or cycling days"; hint "Based on the last best option saved for each day."
- Section 10 (onboarding/privacy): setup copy "Pick the vehicle you prefer to travel with. This is only a preference: it breaks ties only when options have the same CO₂, fare, and time." Label "Preferred vehicle". Privacy lists Photon (search/reverse geocoding), `tile.openstreetmap.org` (map tiles), and Open-Meteo grid requests.
- Section 11 (honesty): map colors use Open-Meteo grid AQI, not street sensors; bus/metro have no mapped route line and the map says so.
- Section 12 (acceptance): add criteria for light-blue low-AQI/red high-AQI cells, AQI-aware active/cab route choice, preference tie-break only, and no stale route line while planning.

- [ ] **Step 2: Verify the spec contains the new terms**

Run: `grep -n "area-aqi-model\|#bae6fd\|#991b1b\|Preferred vehicle\|alternatives=2" docs/SPEC.md`
Expected: at least one match for each term.

- [ ] **Step 3: Commit**

```bash
git add docs/SPEC.md
git commit -m "docs: update spec for AQI map and copy audit"
```

---

### Task 2: Fix CPCB AQI math and remove the mixed-scale fallback

**Files:**
- Modify: `src/lib/weather.ts`
- Test: `src/lib/weather.test.ts`

**Interfaces:**
- Consumes: existing `cpcbAqiFromPollutants`, `parseTodayWeather`.
- Produces: same public signatures. `AirPayload` drops unused `us_aqi`; CPCB never returns null for a non-negative finite concentration in a gap.

- [ ] **Step 1: Write the failing tests**

Add to `src/lib/weather.test.ts`:

```ts
it('interpolates decimal CPCB values across band gaps', () => {
  expect(cpcbAqiFromPollutants({ pm2_5: 30.5 })).toBe(51);
  expect(cpcbAqiFromPollutants({ pm2_5: 60.5 })).toBe(101);
  expect(cpcbAqiFromPollutants({ co: 1.05 })).toBe(51);
  expect(cpcbAqiFromPollutants({ pm2_5: -1 })).toBeNull();
});

it('does not label US AQI with CPCB bands', () => {
  const day = parseTodayWeather(
    forecast,
    { current: { time: '2026-12-20T09:00', us_aqi: 150 } as never },
    '2026-12-20',
  );
  expect(day.aqi).toBeNull();
});
```

Remove `us_aqi` from the existing hourly fixture passed directly to `parseTodayWeather`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/lib/weather.test.ts`
Expected: FAIL — decimal values return `null`; current US-only fixture returns `150`.

- [ ] **Step 3: Fix `cpcbSubIndex` and remove the fallback**

In `cpcbSubIndex`, return `null` for `!Number.isFinite(conc) || conc < 0`; for the first band with `conc <= chi`, clamp `const c = Math.max(conc, clo)` and interpolate `((ahi - alo) / (chi - clo)) * (c - clo) + alo` then round. Keep the `> last chi` → `500` rule. In `parseTodayWeather`, delete both `us_aqi` fallback branches and remove `us_aqi` from `AirPayload` and the air-quality query string; keep hourly fallback through CPCB only.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run src/lib/weather.test.ts && npm run typecheck`
Expected: PASS, then exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/lib/weather.ts src/lib/weather.test.ts
git commit -m "fix: correct CPCB AQI interpolation and remove US AQI fallback"
```

---

### Task 3: Fix cab baseline math and add tested exposure-badge copy

**Files:**
- Modify: `src/lib/recommend.ts`, `src/lib/exposure.ts`, `src/lib/types.ts`
- Test: `src/lib/recommend.test.ts`, `src/lib/exposure.test.ts`

**Interfaces:**
- Consumes: `ModeOption`, `ExposureResult`, `co2RoundTrip`.
- Produces:
  - `ExposureResult.confidence: 'area-aqi-model' | 'road-type-model' | 'fastest-only'`
  - `exposureBadgeText(exposure: Pick<ExposureResult, 'confidence' | 'reductionPct' | 'extraMin'>): string`
  - `recommend` baseline cab CO₂ uses `cabOption.co2KgRoundTrip` when a usable cab exists.

- [ ] **Step 1: Write the failing tests**

In `src/lib/recommend.test.ts`, extend the helper to accept distance (`option(mode, durationMin, fare, co2)` keeps `distanceKm: 14`; add a fifth optional distance argument), then add:

```ts
it('uses the real cab option CO2 when cab and best distances differ', () => {
  const cab = { ...option('cab', 60, 700, 6.46), distanceKm: 20 };
  const metro = { ...option('metro', 75, 80, 0.434), distanceKm: 14 };
  const rec = recommend([cab, metro], { weather: clear, primaryMode: 'metro' });
  expect(rec?.baseline.co2Kg).toBe(6.46);
  expect(rec?.savedCo2Kg).toBe(6.026);
  expect(rec?.savedFare).toBe(620);
});

it('falls back to best-option distance when no cab option exists', () => {
  const bus = { ...option('bus', 30, 30, 1.2), distanceKm: 10 };
  const rec = recommend([bus], { weather: clear, primaryMode: 'bus' });
  expect(rec?.baseline).toEqual({ co2Kg: 3.23, fare: null });
  expect(rec?.savedCo2Kg).toBe(2.03);
});
```

In `src/lib/exposure.test.ts`, add badge tests:

```ts
it('describes the exposure confidence honestly', () => {
  expect(exposureBadgeText({ confidence: 'fastest-only', reductionPct: 0, extraMin: 0 }))
    .toBe('Fastest active route · area AQI comparison unavailable');
  expect(exposureBadgeText({ confidence: 'area-aqi-model', reductionPct: 0, extraMin: 0 }))
    .toBe('Fastest low-AQI route · no cleaner alternative');
  expect(exposureBadgeText({ confidence: 'road-type-model', reductionPct: 0, extraMin: 0 }))
    .toBe('Fastest route · no cleaner alternative');
  expect(exposureBadgeText({ confidence: 'area-aqi-model', reductionPct: 36.6, extraMin: 3 }))
    .toBe('+3 min · −36.6% inhaled PM2.5');
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/recommend.test.ts src/lib/exposure.test.ts`
Expected: FAIL — new tests fail; `exposureBadgeText` is missing.

- [ ] **Step 3: Implement the fixes**

In `recommend.ts`, compute `baselineCo2` as `cabOption ? cabOption.co2KgRoundTrip : co2RoundTrip('cab', best.distanceKm)` and keep `baselineFare = cabOption?.fareQuote?.amount ?? null`. In `types.ts`, widen `ExposureResult.confidence`. In `exposure.ts`, export `exposureBadgeText` returning the four strings above; for `reductionPct > 0` use `${extraMin >= 0 ? '+' : '−'}${Math.abs(extraMin)} min · −${reductionPct}% inhaled PM2.5`.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run src/lib/recommend.test.ts src/lib/exposure.test.ts && npm run typecheck`
Expected: all pass, exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/lib/recommend.ts src/lib/recommend.test.ts src/lib/exposure.ts src/lib/exposure.test.ts src/lib/types.ts
git commit -m "fix: use real cab distance for CO2 savings and expose honest exposure copy"
```

---

### Task 4: Align component copy, labels, popups, privacy, and preference wording

**Files:**
- Create: `src/lib/copy.ts`, `src/lib/copy.test.ts`
- Modify: `src/components/Onboarding.tsx`, `src/components/PrivacyPolicy.tsx`, `src/components/RecommendationCard.tsx`, `src/components/Co2ImpactDialog.tsx`, `src/components/MathDrawer.tsx`, `src/components/MonthlyDashboard.tsx`, `src/components/ControlsBar.tsx`, `src/App.tsx`

**Interfaces:**
- Consumes: `formatCurrency`, `formatKg`, `exposureBadgeText`.
- Produces: `savingsText(savedCo2Kg: number, savedFare: number | null): string`.

- [ ] **Step 1: Write the failing copy-helper tests**

Create `src/lib/copy.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { savingsText } from './copy';

describe('savings copy', () => {
  it('matches the card and dialog math', () => {
    expect(savingsText(0.43, 520)).toBe('Saves 0.43 kg CO₂ and ₹520 vs a solo cab');
    expect(savingsText(0.43, null)).toBe('Saves 0.43 kg CO₂ vs a solo cab');
    expect(savingsText(0, 520)).toBe('Saves ₹520 vs a solo cab');
    expect(savingsText(0, 0)).toBe('Same CO₂ and cost as a solo cab');
    expect(savingsText(0, null)).toBe('Same CO₂ and cost as a solo cab');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/lib/copy.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `savingsText` and update copy**

Create `src/lib/copy.ts` using `formatCurrency` and `formatKg`: include only parts greater than zero (`savedCo2Kg > 0`, `savedFare != null && savedFare > 0`), join with `' and '`, prefix `'Saves '` and suffix `' vs a solo cab'`; when no parts return `'Same CO₂ and cost as a solo cab'`.

Apply these exact component changes:

- **Onboarding:** setup paragraph `Pick the vehicle you prefer to travel with. This is only a preference: it breaks ties only when options have the same CO₂, fare, and time.` Label `Preferred vehicle`. Keep options and storage field unchanged.
- **PrivacyPolicy:** `vv:profile` description uses "your preferred vehicle". Replace the outgoing-data intro with: `Your origin and destination coordinates, and any search text you enter, are sent to these services so the app can show the map, weather, routes, fares, and road classes:` List Open-Meteo (weather, air quality, AQI map grid, city search), Photon (`photon.komoot.io` — destination search and naming the origin area), `openstreetmap.org` (map tiles), OSRM, Reclaim, DMRC proxy, and Overpass. Add Photon and OpenStreetMap links in Data sources.
- **RecommendationCard:** labels `Round-trip time`, `Each way`, `Round-trip cost`, `Round-trip CO₂`. Replace savings JSX with `<p className="best-option__savings">{savingsText(recommendation.savedCo2Kg, recommendation.savedFare)}.</p>`. Use `exposureBadgeText(exposure)` instead of inline badge logic.
- **Co2ImpactDialog:** title `Best option today · {formatKm(best.distanceKm)} each way`. Savings line `{savingsText(recommendation.savedCo2Kg, recommendation.savedFare)}.`. Replace attribution: always Open-Meteo; add `Route by OSRM / OpenStreetMap.` only for walk/cycle/cab; add `Bus journey by Reclaim.` for bus; add `Metro journey and fare by DMRC.` for metro; add `Road classes by Overpass.` only when `exposure` confidence is not `fastest-only`.
- **MathDrawer:** best-option line uses `round-trip fare` instead of `fare`; exposure line uses `exposureBadgeText`; add line `Tie-breaks: lower CO₂, lower round-trip fare, shorter round-trip time, preferred vehicle, then mode order.` Keep the pollution formula update for Task 6. Add Photon to the Data sources line.
- **MonthlyDashboard:** tile label `Round-trip distance` and matching aria-label; active line `{summary.activeDays} walking or cycling days`; hint `Based on the last best option saved for each day.`
- **ControlsBar:** hint `Routes use your origin and destination. Fares are shown only where a verified table or provider fare exists.`
- **App:** add a `Photon` item to `Live data sources` linking `https://photon.komoot.io/` with text `— destination search.`

- [ ] **Step 4: Run tests, typecheck, and copy checks**

Run: `npx vitest run src/lib/copy.test.ts && npm run typecheck && grep -rn "Primary vehicle\|equally green\|It only breaks ties" src || true`
Expected: copy tests pass, typecheck exits 0, and the grep prints no matches.

- [ ] **Step 5: Commit**

```bash
git add src/lib/copy.ts src/lib/copy.test.ts src/components/Onboarding.tsx src/components/PrivacyPolicy.tsx src/components/RecommendationCard.tsx src/components/Co2ImpactDialog.tsx src/components/MathDrawer.tsx src/components/MonthlyDashboard.tsx src/components/ControlsBar.tsx src/App.tsx
git commit -m "fix: align component copy and privacy text with actual logic"
```

---

### Task 5: Add the AQI grid module and map color helpers

**Files:**
- Create: `src/lib/aqiGrid.ts`, `src/lib/aqiGrid.test.ts`
- Modify: `src/lib/weather.ts`, `src/lib/weather.test.ts`

**Interfaces:**
- Consumes: `cpcbAqiFromPollutants`, `LatLng`.
- Produces:
```ts
export interface AqiCell {
  latitude: number; longitude: number;
  south: number; west: number; north: number; east: number;
  aqi: number | null; pm25: number | null;
}
export const AQI_GRID_SIDE = 4;
export function buildAqiGrid(origin: LatLng, destination: LatLng | null, side?: number): AqiCell[];
export function parseAqiGrid(cells: AqiCell[], payload: unknown): AqiCell[];
export async function fetchAqiGrid(origin: LatLng, destination: LatLng | null, fetchImpl?: typeof fetch, timeoutMs?: number): Promise<AqiCell[] | null>;
export function pm25At(cells: readonly AqiCell[], point: LatLng): number | null;
```
  In `weather.ts`: `AQI_MAP_LEGEND` and `aqiMapColor(aqi: number | null): string | null`.

- [ ] **Step 1: Write the failing tests**

Create `src/lib/aqiGrid.test.ts` with assertions:

```ts
const origin = { latitude: 28.63, longitude: 77.21 };

it('builds a padded 4x4 grid around origin and destination', () => {
  const cells = buildAqiGrid(origin, null);
  expect(cells).toHaveLength(16);
  expect(cells[0].south).toBeCloseTo(28.58, 5);
  expect(cells[0].north).toBeCloseTo(28.605, 5);
  expect(cells[0].latitude).toBeCloseTo(28.5925, 5);
  expect(cells[0].west).toBeCloseTo(77.16, 5);
  expect(cells[0].east).toBeCloseTo(77.185, 5);
});

it('parses CPCB AQI and PM2.5 per cell and keeps missing cells null', () => {
  const cells = buildAqiGrid(origin, null, 2);
  const payload = [
    { current: { pm2_5: 30.5, pm10: 60 } },
    { current: { us_aqi: 200 } },
  ];
  const out = parseAqiGrid(cells, payload);
  expect(out[0].pm25).toBe(30.5);
  expect(out[0].aqi).toBe(60); // PM10 60 -> 60, PM2.5 30.5 -> 51
  expect(out[1]).toMatchObject({ aqi: null, pm25: null });
});

it('fetches one batched request and returns null on failure', async () => {
  let seen = '';
  const okFetch = (async (input: RequestInfo | URL) => {
    seen = String(input);
    return { ok: true, json: async () => Array.from({ length: 16 }, () => ({ current: { pm2_5: 40, pm10: 60 } })) } as Response;
  }) as unknown as typeof fetch;
  const cells = await fetchAqiGrid(origin, null, okFetch);
  expect(cells).toHaveLength(16);
  expect(seen).toContain('latitude=28.5925');
  expect(seen).not.toContain('us_aqi');
  const fail = (async () => ({ ok: false, status: 503 }) as Response) as unknown as typeof fetch;
  expect(await fetchAqiGrid(origin, null, fail)).toBeNull();
});

it('finds the nearest grid PM2.5 and maps colors from light blue to red', () => {
  const cells = [
    { ...baseCell(28.63, 77.21), pm25: 40 },
    { ...baseCell(28.63, 77.22), pm25: 150 },
  ];
  expect(pm25At(cells, { latitude: 28.63, longitude: 77.219 })).toBe(150);
  expect(pm25At([{ ...cells[0], pm25: null }], origin)).toBeNull();
  expect(aqiMapColor(null)).toBeNull();
  expect(aqiMapColor(30)).toBe('#bae6fd');
  expect(aqiMapColor(297)).toBe('#ef4444');
  expect(aqiMapColor(350)).toBe('#b91c1c');
  expect(aqiMapColor(450)).toBe('#7f1d1d');
  expect(AQI_MAP_LEGEND.map((b) => b.label)).toEqual(['Good', 'Satisfactory', 'Moderate', 'Poor', 'Very poor', 'Severe']);
});
```

Define `baseCell(lat, lng)` in the test as an `AqiCell` with ±0.01 bounds, `aqi: 100`, `pm25: null`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/aqiGrid.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement palette helpers and `aqiGrid.ts`**

In `weather.ts`, define one band table with `{ max, label, tone, mapColor }`; derive `aqiBand` (same return shape) and export `aqiMapColor` and `AQI_MAP_LEGEND = bands.map(({ max, label, mapColor }) => ({ max, label, color: mapColor }))`. Tests for existing `aqiBand` must still pass.

In `aqiGrid.ts`:
- `buildAqiGrid`: bounds from origin and destination when present; `pad = Math.max(span * 0.2, 0.05)` per axis; divide into `side × side` cells; return row-major cells with centers and bounds. Default side `AQI_GRID_SIDE = 4`.
- `parseAqiGrid`: use response array index; compute CPCB with `cpcbAqiFromPollutants` from `current` values (CO divided by 1000); `pm25` from finite `current.pm2_5`; never use `us_aqi`; missing/non-finite stays `null`.
- `fetchAqiGrid`: request `https://air-quality-api.open-meteo.com/v1/air-quality` with comma-separated `latitude`/`longitude` to 4 decimals, `current=pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone`, `timezone=auto`; 8000 ms abort; return `null` on non-OK/network/parse failure or non-array payload.
- `pm25At`: nearest cell center among cells with finite `pm25`; `null` when none.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run src/lib/aqiGrid.test.ts src/lib/weather.test.ts && npm run typecheck`
Expected: PASS, exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/lib/aqiGrid.ts src/lib/aqiGrid.test.ts src/lib/weather.ts src/lib/weather.test.ts
git commit -m "feat: add AQI grid data and map color palette"
```

---

### Task 6: Make active and cab routes AQI-aware

**Files:**
- Modify: `src/lib/exposure.ts`, `src/lib/planTrip.ts`, `src/lib/routing/osrm.ts`, `src/components/MathDrawer.tsx`
- Test: `src/lib/exposure.test.ts`, `src/lib/planTrip.test.ts`, `src/lib/routing/osrm.test.ts`

**Interfaces:**
- Consumes: `AqiCell`, `pm25At`, `exposureBadgeText`, `selectCleanCabRoute`.
- Produces:
```ts
export interface CleanRouteInput { pm25: number | null; aqiGrid: AqiCell[] | null; }
export function routeDoseUg(route: RouteResult, pm25Points: number[], mode: 'walk' | 'cycle', multipliers: number[]): number;
export function selectCleanRoute(mode: 'walk' | 'cycle', routes: RouteResult[], pm25ByRoute: number[][], multipliersByRoute: number[][], confidence: 'area-aqi-model' | 'road-type-model'): ExposureResult;
export function selectCleanCabRoute(routes: RouteResult[], aqiGrid: AqiCell[] | null): { route: RouteResult; aqiRoute: boolean };
export async function computeCleanRoute(mode: 'walk' | 'cycle', routes: RouteResult[], input: CleanRouteInput, fetchImpl?: typeof fetch, timeoutMs?: number): Promise<ExposureResult>;
```
  `PlanTripArgs` adds `aqiGrid?: AqiCell[] | null`.

- [ ] **Step 1: Write the failing tests**

Update `exposure.test.ts` signatures and add:

```ts
it('uses point PM2.5 values in the dose mean', () => {
  expect(routeDoseUg(route(20), [50, 150], 'walk', [1, 1])).toBeCloseTo(30, 5);
});

it('picks a low-AQI alternative and marks area-aqi-model', () => {
  const clean = selectCleanRoute('walk', [route(20), route(22)], [[140, 150], [40, 40]], [[1, 1], [1, 1]], 'area-aqi-model');
  expect(clean.route.durationMin).toBe(22);
  expect(clean.reductionPct).toBe(69.7);
  expect(clean.confidence).toBe('area-aqi-model');
});

it('picks a cleaner cab alternative within the detour cap', () => {
  const fast = routeWithGeometry(20, [[77.21, 28.63], [77.2101, 28.63]]);
  const alt = routeWithGeometry(23, [[77.21, 28.63], [77.22, 28.63]]);
  const grid = [aqiCell(28.63, 77.21, 150), aqiCell(28.63, 77.22, 50)];
  expect(selectCleanCabRoute([fast, alt], grid)).toMatchObject({ route: alt, aqiRoute: true });
  expect(selectCleanCabRoute([fast, routeWithGeometry(27, alt.geometry.coordinates as [number, number][])], grid).route).toBe(fast);
});

it('falls back without claiming area AQI', async () => {
  const noNetwork = (async () => { throw new Error('should not fetch'); }) as unknown as typeof fetch;
  const out = await computeCleanRoute('walk', [route(20), route(22)], { pm25: null, aqiGrid: null }, noNetwork);
  expect(out.confidence).toBe('fastest-only');
});
```

Also update the existing 2-route exposure tests to pass `[100, 100]` arrays, and `routeDoseUg(route(20), [100, 100], ...)`. In `osrm.test.ts`, change the car expectation from `alternatives=0` to `alternatives=2` and rename the test to `requests alternatives for cars too`.

In `planTrip.test.ts`, add:

```ts
it('passes the AQI grid to active route selection', async () => {
  const deps = baseDeps();
  const grid = [aqiCell(28.63, 77.21, 150), aqiCell(28.66, 77.21, 50)];
  await planTrip(
    { origin: nearOrigin, destination: nearDestination, fareCity: null, weather, primaryMode: 'walk', aqiGrid: grid },
    deps as never,
  );
  expect(deps.computeCleanRoute).toHaveBeenCalledWith(
    'walk', expect.anything(), expect.objectContaining({ aqiGrid: grid }), expect.anything(),
  );
});

it('uses the selected lower-AQI cab route for fare and CO2', async () => {
  const deps = baseDeps();
  const cabDestination = { latitude: 28.63, longitude: 77.22 };
  const fast = { ...route(14, 45), geometry: { type: 'LineString' as const, coordinates: [[77.21, 28.63], [77.2101, 28.63]] as [number, number][] } };
  const alt = { ...route(14.4, 48), geometry: { type: 'LineString' as const, coordinates: [[77.21, 28.63], [77.22, 28.63]] as [number, number][] } };
  deps.fetchOsrmRoutes.mockImplementation(async (profile: 'car' | 'bike' | 'foot') => profile === 'car' ? [fast, alt] : []);
  deps.fetchBusJourney.mockResolvedValue(null as never);
  deps.fetchMetroJourney.mockResolvedValue(null as never);
  const rec = await planTrip(
    { origin, destination: cabDestination, fareCity: 'delhi', weather, now: new Date(2026, 11, 21, 9, 0), primaryMode: 'cab',
      aqiGrid: [aqiCell(28.63, 77.21, 150), aqiCell(28.63, 77.22, 50)] },
    deps as never,
  );
  expect(rec?.best.mode).toBe('cab');
  expect(rec?.best.distanceKm).toBe(14.4);
});
```

Use test helpers `aqiCell(lat, lng, pm25)` (bounds ±0.01, `aqi: 100`) and `routeWithGeometry(durationMin, coordinates)` in the test files.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/exposure.test.ts src/lib/planTrip.test.ts src/lib/routing/osrm.test.ts`
Expected: FAIL — signature mismatches and missing `selectCleanCabRoute`.

- [ ] **Step 3: Implement spatial exposure and cab routing**

- `exposure.ts`: return fastest-only immediately when there is fewer than one route or, for active comparison, fewer than two routes. `routeDoseUg` averages `pm25Points[i] * multipliers[i]` over `n = min(lengths)`, then multiplies by `VENTILATION_M3_PER_MIN[mode] * route.durationMin`; empty arrays return 0. `selectCleanRoute` keeps the 1.25× cap, picks lowest dose (ties lower duration), keeps fastest when reduction <10%, returns passed confidence; fastest-only when inputs are empty. `selectCleanCabRoute`: return fastest immediately if fewer than 2 routes or no grid; sample each route; if any sampled point lacks a grid PM2.5, return fastest; otherwise pick lowest `durationMin × mean(pm25Points)` within the cap and only when the cut is ≥10%; `aqiRoute` is true only when a non-fastest route is chosen. `computeCleanRoute`: sample routes; if every sampled point has a grid PM2.5, use those arrays with confidence `'area-aqi-model'`; else if `input.pm25 != null`, use constant arrays with confidence `'road-type-model'`; else return fastest-only before any network call. Only then fetch Overpass multipliers; if unavailable return fastest-only. Pass arrays to `selectCleanRoute`.
- `planTrip.ts`: accept `aqiGrid?: AqiCell[] | null`; select car route with `selectCleanCabRoute(carRoutes, aqiGrid ?? null)`; set cab summary to `'Taxi meter · lower-AQI route'` when `aqiRoute`, else `'Taxi meter'`; call `computeCleanRoute(mode, routes, { pm25: weather?.pm25 ?? null, aqiGrid: aqiGrid ?? null }, fetchImpl)`; set active summary to `'Fastest route'` when `reductionPct === 0`, otherwise `'Low-AQI route'` for `area-aqi-model` or `'Low-pollution route'` for `road-type-model`.
- `osrm.ts`: always request `alternatives=2`.
- `MathDrawer.tsx`: change the formula line to `Dose = ventilation rate × duration × mean(PM2.5 × road multiplier at sample points)`. Add: `PM2.5 values come from Open-Meteo grid cells along the route. If the grid is unavailable, the app uses one regional Open-Meteo PM2.5 value with road multipliers. Map colors use the same grid AQI.` For active best options only, add conditional text: when `!exposure || exposure.confidence === 'fastest-only'` show `Fastest route only; area AQI or road-type comparison unavailable.`; when confidence is `'road-type-model'` show `Area AQI grid unavailable; road-type model used regional PM2.5.` For a cab best option show `Cab alternatives compare average area AQI; no ventilation dose is shown for cars.` Remove the unconditional “Fastest route only; road-type model unavailable.” line.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run src/lib/exposure.test.ts src/lib/planTrip.test.ts src/lib/routing/osrm.test.ts && npm run typecheck`
Expected: PASS, exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/lib/exposure.ts src/lib/exposure.test.ts src/lib/planTrip.ts src/lib/planTrip.test.ts src/lib/routing/osrm.ts src/lib/routing/osrm.test.ts src/components/MathDrawer.tsx
git commit -m "feat: route active and cab trips using area AQI"
```

---

### Task 7: Wire the AQI map overlay, legend, and clean map states

**Files:**
- Modify: `src/App.tsx`, `src/components/MapPicker.tsx`, `src/styles.css`

**Interfaces:**
- Consumes: `fetchAqiGrid`, `AqiCell`, `AQI_MAP_LEGEND`, `aqiMapColor`, `pm25At` grid output via App, `MODE_BY_ID`.
- Produces: `MapPicker` props `{ origin; destination: Destination | null; onOriginChange?; onDestination; routeGeometry?; aqiCells: readonly AqiCell[]; aqiStatus: 'idle' | 'loading' | 'ready' | 'error'; routeNotice?: string | null }`.

- [ ] **Step 1: Add App AQI state and clear stale routes**

In `App.tsx`, add `aqiCells` (`AqiCell[] | null`) and `aqiStatus` state. Add an effect on `profile`, origin coordinates, and destination coordinates that sets `aqiStatus('loading')`, calls `fetchAqiGrid(origin, destination)`, stores cells + `'ready'` only when `cells.some((c) => c.aqi != null)`, else stores `null` + `'error'`; ignore results after cancellation. Update the `planTrip` effect to:
- clear `recommendation` and set `'loading'` when a destination exists and weather or AQI is loading;
- clear `recommendation` at the start of each new plan request so old routes never stay on the map;
- pass `aqiGrid: aqiCells` to `planTrip`;
- keep the monthly logging effect unchanged (it logs only a ready recommendation).

Import `MODE_BY_ID` from `./lib/modes`. Pass `destination`, `aqiCells ?? []`, `aqiStatus`, and a route notice to `MapPicker`. Route notice: when `mapOpen`, a destination exists, and `recommendation?.best.route == null`, show `{MODE_BY_ID[best.mode].label} does not provide route geometry; only the destination and AQI areas are shown.`

- [ ] **Step 2: Add overlay, legend, route casing, and destination restore**

In `MapPicker.tsx`:
- Create a Leaflet pane `aqiPane` with `zIndex` 350 during map creation. Add an effect on `aqiCells` that clears a layer group and adds non-interactive rectangles for cells with non-null `aqi`: bounds `[[south, west], [north, east]]`, `fillColor: aqiMapColor(cell.aqi)`, `fillOpacity: 0.38`, `stroke: false`, pane `'aqiPane'`.
- Render the route with a white casing polyline (`#ffffff`, weight 8, opacity 0.95) under an ink polyline (`#111827`, weight 5). Remove both on geometry changes/cleanup and fit bounds to the route.
- Add an effect on `destination` that draws/updates/removes the destination flag from the saved prop, including when the map is opened again with an already-saved destination.
- Render a legend below the map: heading `Air quality map`, gradient bar or swatches using `AQI_MAP_LEGEND`, labels `Low AQI` (light blue side) and `High AQI` (red side), and hint `Colors use Open-Meteo grid AQI, not street sensors.` Show `Loading air quality map…` while loading and `Air quality map unavailable.` when `aqiStatus === 'error'` or no cell has AQI. Add `role="status"` / `aria-live="polite"` on the loading/error text.
- Render `routeNotice` when provided.

- [ ] **Step 3: Add focused legend styles**

Add `.aqi-legend`, `.aqi-legend__title`, `.aqi-legend__scale`, `.aqi-legend__swatches`, and `.aqi-legend__swatch` styles to `src/styles.css`, matching the existing card border/ink tokens. No layout overflow at 390 px.

- [ ] **Step 4: Run unit tests, typecheck, and build**

Run: `npm test && npm run typecheck && npm run build`
Expected: all tests pass, typecheck exits 0, build exits 0.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/components/MapPicker.tsx src/styles.css
git commit -m "feat: show AQI map colors and AQI-aware routes on the map"
```

---

### Task 8: Whole-branch verification

**Files:**
- Verify only; fix failures in the owning files if found.

**Interfaces:**
- Consumes: all earlier tasks.
- Produces: passing checks and live UI confirmation.

- [ ] **Step 1: Run the full checks**

Run: `npm test && npm run typecheck && npm run build`
Expected: all tests pass, typecheck exits 0, build exits 0.

- [ ] **Step 2: Verify live UI at 1280 px and 390 px**

Start `npm run dev -- --host 127.0.0.1`, open the app, and check:
1. Get Started → setup shows `Preferred vehicle`, the preference-only sentence, and all five choices; Start is disabled until a choice is made.
2. Main app loads live weather/AQI; map opens with the AQI legend and colored cells (light blue for low AQI, red for high AQI; `AQI_MAP_LEGEND` covers the bands), no console errors, no horizontal overflow.
3. Set a destination. While planning, the previous route line and recommendation are gone. When ready, the selected route line is drawn with a white casing; a bus/metro result shows the no-geometry notice instead of a fake line.
4. Reopen the map: the saved destination flag appears. Pan/zoom keeps AQI cells behind the route and markers.
5. CO₂ dialog, card, and MathDrawer show the same savings sentence and round-trip/one-way wording; no “Fastest route only; road-type model unavailable” when grid/road data exists.
6. Privacy page lists Photon, OSM tiles, and AQI grid requests; no “Primary vehicle” copy remains.

If a check fails, fix the cause, re-run the smallest focused check, and commit the fix. Do not push or deploy.
