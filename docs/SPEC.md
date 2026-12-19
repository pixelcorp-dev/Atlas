# CommuteMix Specification

**Track:** SS2 — Greener Commute Planner (hackathon problem statement, 24 hours)
**Status:** Ready for implementation
**Related docs:** [Research report](research/commutemix-deep-research.md), [Implementation plan](superpowers/plans/2026-12-19-commutemix.md)

---

## 1. Goal

Build a static web app that plans a five-day (Mon-Fri) commute week. For each day it picks one of five transport modes. It uses live weather and air quality, protects user-marked crunch days, respects a weekly budget and a weekly time limit, and shows the lowest-CO2 week that fits. It also shows the Pareto frontier over time, cost, and CO2.

## 2. Problem and user

- **Brief:** commuters choose routes by travel time only and overlook cost and carbon. The app must compare options on travel time, cost, and carbon emissions.
- **User:** a student or office worker with a fixed weekday commute of 9-14 km each way who wants to cut cost and carbon without ruining important days.
- **Positioning:** "Every commute app plans one trip. CommuteMix plans the whole week." The novelty is the integration and the weekly constraint solver, not a new routing or optimization theory.

## 3. Functional requirements

| ID | Requirement |
|---|---|
| FR1 | Pick a preset corridor or search any city by name. Presets: Delhi, Mumbai, Bengaluru. |
| FR2 | Fetch live 5-day weekday weather (rain probability, max/min temperature, WMO code) and US AQI from Open-Meteo, keyless, in the browser. |
| FR3 | On any fetch failure or timeout, show a fixed sample week and label it "Sample data (offline)". Never show sample data as live. |
| FR4 | Show five day cards (Mon-Fri) with weather, rain chance, AQI band, chosen mode, time, cost, CO2, notes, and a crunch toggle. |
| FR5 | Weekly budget slider and extra weekly time slider. |
| FR6 | Adjustable weather rules: rain block %, AQI block, heat block C. Defaults 50, 150, 38. |
| FR7 | Scenario buttons: Rainstorm, AQI spike, Metro strike (Wednesday), Heatwave, Live weather. |
| FR8 | Exact solver over all 3,125 weekly schedules. Show best week totals and savings against "solo cab every day". |
| FR9 | Pareto frontier chart over weekly time, cost, and CO2. Click a dot to adopt that week; a button returns to the best week. |
| FR10 | Math drawer with solver telemetry, factor table, fare/time models, and weather rules. |
| FR11 | Open-Meteo CC BY 4.0 attribution link visible next to weather data. |
| FR12 | Keyboard-operable controls, visible focus, WCAG AA text contrast (4.5:1), readable on a phone width and on a projector. |

## 4. Non-goals

- No backend, accounts, login, database, or analytics.
- No AI or randomness in the solver.
- No map, live traffic routing, timetable pull, or turn-by-turn directions.
- No dark mode.
- No commercial use. Open-Meteo free host is non-commercial only.
- No payment or booking.

## 5. Domain model (exact values)

### 5.1 Modes

`MODE_IDS = ['cab', 'carpool', 'metro', 'bus', 'active']` in that order. This order is the base-5 digit order for the solver.

| ModeId | Label | Icon | isActive | isRoad | CO2 kg/passenger-km | Detour | Occupancy |
|---|---|---|---|---:|---:|---:|
| cab | Solo Cab / Car | 🚕 | false | true | 0.16152 | 1.0 | 1 |
| carpool | Carpool (2 riders) | 🚗 | false | true | 0.16152 | 1.08 | 2 |
| metro | Metro / Rail | 🚇 | false | false | 0.01549 | 1.0 | 1 |
| bus | City Bus | 🚌 | false | true | 0.10151 | 1.0 | 1 |
| active | Walk / Cycle | 🚲 | true | false | 0 | 1.0 | 1 |

All values are per day, round trip (2 legs).

### 5.2 Fares and speeds

- `delhiMetroFare(km)`: km <= 2 -> 11; <= 5 -> 21; <= 12 -> 32; <= 21 -> 43; <= 32 -> 54; else 64.
- `delhiBusFare(km)`: km <= 4 -> 5; <= 10 -> 10; else 15.
- Petrol price 102.12 Rs/L; car efficiency 15 km/L; carpool occupants 2.
- Metro line-haul 35 km/h; bus 18 km/h; cycle 15 km/h.
- Corridor road speed (peak): Delhi 19, Mumbai 15, Bengaluru 13, custom 18 km/h.

### 5.3 Base time (minutes per day, unrounded)

| Mode | Formula |
|---|---|
| cab | `2 * ((km / roadSpeedKmh) * 60) + 10` |
| carpool | `2 * ((km * 1.08 / roadSpeedKmh) * 60) + 14` |
| metro | `2 * ((km / 35) * 60 + 14)` |
| bus | `2 * ((km / 18) * 60 + 14)` |
| active | `2 * ((km / 15) * 60)` |

### 5.4 Base cost (Rs per day, unrounded)

| Mode | Formula |
|---|---|
| cab | `2 * (40 + 20 * max(0, km - 1))` |
| carpool | `2 * (km * 1.08) * (102.12 / 15) / 2` |
| metro | `2 * delhiMetroFare(km)` |
| bus | `2 * delhiBusFare(km)` |
| active | `0` |

### 5.5 Base CO2 (kg per day, unrounded)

| Mode | Formula |
|---|---|
| cab | `2 * km * 0.16152` |
| carpool | `2 * km * 0.16152 * 1.08 / 2` |
| metro | `2 * km * 0.01549` |
| bus | `2 * km * 0.10151` |
| active | `0` |

### 5.6 Corridors

| id | city | name | oneWayKm | latitude | longitude | roadSpeedKmh |
|---|---|---|---:|---:|---:|---:|
| delhi-cp-noida | Delhi NCR | Connaught Place ↔ Noida Sec 62 | 14 | 28.6315 | 77.2167 | 19 |
| mumbai-andheri-bkc | Mumbai | Andheri ↔ BKC | 9 | 19.1136 | 72.8697 | 15 |
| bengaluru-whitefield | Bengaluru | Whitefield ↔ MG Road | 12 | 12.9716 | 77.5946 | 13 |

Custom city: `id: 'custom'`, `city: place.name`, `name: "{name}{', ' + admin1 if present} — 12 km default"`, `oneWayKm: 12`, latitude/longitude from place, `roadSpeedKmh: 18`.

### 5.7 Weather thresholds

```ts
interface WeatherThresholds { rainBlockProb: number; aqiBlock: number; heatBlockC: number; }
DEFAULT_THRESHOLDS = { rainBlockProb: 50, aqiBlock: 150, heatBlockC: 38 };
CRUNCH_SLACK_MIN = 8;
```

Blocked-today modes passed to the solver (strike): metro on weekday index 2 (Wednesday) only.

## 6. Day-cell rules (`buildDayTable`)

Inputs: `oneWayKm`, `roadSpeedKmh`, `weather`, `blockedModes = []`, `thresholds = DEFAULT_THRESHOLDS`.

1. Compute base time, cost, CO2 for each mode from section 5.
2. If `blockedModes` includes the mode: cell is `blocked: true`, keep base values, note is `'Metro strike — service unavailable'` for metro, otherwise `'{label} unavailable today'`. No further rule runs for that cell.
3. Active mode, otherwise:
   - `rainProb >= thresholds.rainBlockProb` -> blocked, note `Rain {rainProb}% — unsafe to walk or cycle`
   - `aqi >= thresholds.aqiBlock` -> blocked, note `AQI {aqi} — unhealthy to breathe hard`
   - `tempMax >= thresholds.heatBlockC` -> blocked, note `Heat {tempMax}°C — heat risk`
   - `tempMax <= 5` -> blocked, note `Cold {tempMax}°C — icy risk`
   - If not blocked: `rainProb >= 25` -> time x 1.15, note `Damp roads +15% time`; `aqi >= 100` -> time x 1.08, note `Poor air +8% time`.
4. Road modes (cab, carpool, bus) when not strike-blocked:
   - `rainProb >= 60` -> time x 1.25, note `Heavy rain +25% road time`
   - else `rainProb >= 30` -> time x 1.12, note `Rain +12% road time`
5. Metro: no weather penalty.
6. Rounding: `timeMin` 1 decimal, `cost` 2 decimals, `co2Kg` 3 decimals. Blocked cells keep base values, rounded.

Notes are in the order listed above. Cost and CO2 are not changed by weather.

## 7. Solver semantics (`solveWeek`)

Inputs: corridor `{ oneWayKm, roadSpeedKmh }`, `days: DayInput[5]`, `budget`, `extraMinutes`, `thresholds?`, `crunchSlackMin?` (default 8), `now?`.

1. Build `dayTables` (5 arrays of 5 cells, in `MODE_IDS` order).
2. `dayFastestMin[d]` = minimum time among not-blocked cells for day d, else `Infinity`. Allowed cell on day d: not blocked, and if `days[d].crunch`, `timeMin <= dayFastestMin[d] + crunchSlackMin + 1e-9`.
3. Enumerate `code = 0..3124`. For day `d = 0..4`, mode index = `floor(code / 5**d) % 5`, mode id = `MODE_IDS[index]`. The digit order means day 0 changes fastest. Skip a schedule if any day's mode is not allowed, or if weekly cost > budget + 1e-6.
4. Sum cells; round totals: time 1 decimal, cost 2 decimals, CO2 3 decimals. Every combination is checked, so `evaluated` is always 3125.
5. If no candidate: return `best: null`, `feasibleCount: 0`, `frontier: []`, `fastestFeasible: null`, `maxAllowedTime: null`, `infeasibleReason: 'No weekly plan fits a budget of ₹{Math.round(budget)}. Raise the budget to unlock a schedule.'`.
6. `fastestFeasible` = candidate with lowest time; ties by lowest cost, then lowest CO2.
7. `maxAllowedTime = round1(fastestFeasible.timeMin + max(0, extraMinutes))`.
8. `feasible` = candidates with `timeMin <= maxAllowedTime + 1e-9`.
9. `frontier = paretoFrontier(feasible)`, sorted by `co2Kg` asc, then `cost` asc, then `timeMin` asc. `best = frontier[0]`.
10. `elapsedMs` = rounded to 2 decimals from `now()` delta.
11. `paretoFrontier(points)`: dedupe by key `cost.toFixed(2)|co2Kg.toFixed(3)|timeMin.toFixed(1)` (keep first); a point is removed if another point is `<=` in all three and `<` in at least one.

## 8. Weather, geocoding, scenarios

- `pickNextWeekdays(today)`: next 5 dates that are Monday-Friday, starting from today (local time), scanning at most 7 days.
- Forecast request: `https://api.open-meteo.com/v1/forecast` with `latitude`, `longitude`, `daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code`, `forecast_days=7`, `timezone=auto`.
- Air request: `https://air-quality-api.open-meteo.com/v1/air-quality` with `latitude`, `longitude`, `hourly=us_aqi`, `forecast_days=7`, `timezone=auto`.
- Geocoding request: `https://geocoding-api.open-meteo.com/v1/search` with `name`, `count=1`, `language=en`, `format=json`.
- Timeout 7000 ms via `AbortController`. HTTP non-OK throws.
- `parseOpenMeteo(forecast, air, today)`: throws `Error('Forecast data missing')` when `forecast.daily.time` is missing or empty. For each of the 5 weekdays: find the daily index by ISO date, else `min(i, len-1)`; rain default 20, tempMax default 28, tempMin default 20, weatherCode default 0; AQI from hourly: try `T09:00`, `T12:00`, `T15:00`, then the first non-null value of that date, else 60. Clamp rain to 0-100. Round temps and AQI. `source: 'live'`.
- `loadWeek(lat, lon, fetchImpl?, timeoutMs?)` returns `{ days, status: 'live' | 'sample' }`. Any thrown error returns `{ days: sampleWeek(), status: 'sample' }`.
- `sampleWeek(today = new Date())`: dates from `pickNextWeekdays(today)`, `source: 'sample'`:
  - rainProb `[10, 35, 75, 15, 20]`
  - aqi `[92, 118, 64, 88, 168]`
  - tempMax `[30, 31, 27, 32, 33]`
  - tempMin `[21, 22, 20, 23, 24]`
  - weatherCode `[1, 51, 63, 2, 1]`
- Scenarios (`applyScenario`): `rainstorm` sets all days `rainProb: 85, weatherCode: 63`; `aqi` sets all days `aqi: 185`; `heat` sets all days `tempMax: 41`; `live` and `strike` return days as-is. `scenarioBlockedModes(scenario, weekday)`: `['metro']` when `strike` and weekday === 2, else `[]`.

## 9. UI and copy

- **Header:** "CommuteMix", tagline "Plan your whole commute week.", badge "SS2 · Greener Commute Planner".
- **Controls bar:** preset pills, city search form (placeholder "Try any city — e.g. Pune", button "Go"), weather status chip: "Fetching live weather…" / "Live forecast · {city}" / "Sample data (offline)". City search error: "City not found. Check the spelling and try again." or "Lookup failed. Check your connection, or pick a preset." Hint: "Typed cities use a 12 km commute. Presets use real corridor lengths."
- **Day card:** weekday label, short date ("21 Dec"), weather icon and label, "30°C · 10% rain", AQI band chip, chosen mode icon and label, three stats (time, cost, CO2), note line, blocked-active line when active is blocked ("🚲 Cycle blocked — {first note}"), crunch button with `aria-pressed` and text "Crunch day", crunch hint "Speed protected: within 8 min of the day's fastest mode".
- **Summary panel:** plan totals line "Your week: {duration} · {cost} · {co2}". Three tiles: "CO2 cut {pct}%", "Money saved {money}/wk", "Time vs cab {signed min}/day". Infeasible: show `infeasibleReason` and "Try a higher budget or press Live weather." Adopted state: "Adopted from frontier" plus "Back to best" button.
- **Sliders:** "Weekly budget" range 300-6000 step 50, default 1200, value shown as "₹1,200". "Extra weekly time" range 0-240 step 5, default 40, value shown as "+40 min".
- **Weather rules panel** (`<details>` titled "Weather rules (design defaults)"): rain block 20-80 step 5; AQI block 100-250 step 10; heat block 30-45 step 1. Footnote: "Defaults follow EPA AQI and NWS heat guidance. These are design rules, not official safety limits."
- **Scenario buttons:** "Rainstorm", "AQI spike", "Metro strike", "Heatwave", and "Live weather" when a scenario is active.
- **Pareto chart:** title "Time vs CO2 frontier", caption "Each dot is a non-dominated week. Colour shows weekly cost (green = low, amber = high). Click a dot to adopt it." Axes: weekly time (min) on x, weekly CO2 (kg) on y. Best dot has a ring and label "Best".
- **Math drawer** (`<details>` "Inspect the solver math"): tiles "3,125 schedules evaluated", "{feasibleCount} feasible", "{frontier.length} on frontier", "{elapsedMs} ms". Factors table, weather rules list, attribution link.
- **Footer:** `<a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>` + "CC BY 4.0 · Emission factors: DEFRA 2026 UK proxies".
- **Formatting:** currency `₹` + `toLocaleString('en-IN')` rounded; duration "6h 56m" or "45 min"; CO2 2 decimals under 10 kg, 1 decimal at 10 kg or more; signed minutes use the minus sign "−"; dates via `en-GB` short day-month ("21 Dec").
- **Default state:** corridor `delhi-cp-noida`, budget 1200, extraMinutes 40, crunch `[false, false, false, true, false]`, scenario `live`, thresholds default. Adopted point resets to null whenever corridor, effective weather, crunch, budget, extraMinutes, thresholds, or scenario changes.

## 10. Acceptance criteria

1. `npm test` passes all unit tests; `npm run build` passes with TypeScript strict.
2. Default Delhi live or sample state shows a feasible week with best plan = 1 active day + 4 metro days when sample weather is used.
3. Rainstorm blocks active travel on all five days; the best week uses no active day.
4. Budget 20 with rainstorm shows the infeasible message and no day plan; the app does not crash.
5. Unknown city shows the error message and keeps the previous corridor and plan.
6. With network blocked, the app loads the sample week and shows the "Sample data (offline)" badge.
7. Clicking a frontier dot adopts that week; changing any input clears the adoption.
8. Keyboard-only use can reach search, presets, crunch buttons, sliders, scenario buttons, chart dots, and the two `<details>` panels. Text contrast meets 4.5:1.
9. The Open-Meteo attribution link is visible where weather data is shown.
