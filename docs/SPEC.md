# Verdant Voyage — Today-Only Commute and Monthly Dashboard Specification

**Status:** Ready for implementation
**Supersedes:** the weekly CommuteMix planner
**Related docs:** [Pollution-aware navigation concept](research/pollution-aware-navigation.md), [Implementation plan](superpowers/plans/2026-12-20-today-commute-monthly.md)

## 1. Goal

Show the user only today's weather and air quality, one best commute option based on real routes and real fares, and a monthly dashboard of CO₂ cut, reduction rate, money saved, distance, and active days. First-time visitors complete a Get Started page, then a setup page with a primary-vehicle dropdown. A privacy policy explains local storage and third-party requests.

## 2. Non-goals

- No weekly plan, Mon–Sun list, crunch days, scenarios, weekly budget slider, weekly time slider, or Pareto chart.
- No backend, accounts, login, database, API keys, analytics, cookies, or dark mode.
- No fabricated sample weather, sample fares, or invented national statistics.
- No flight or ship modes.

## 3. Today-only weather

- `DayWeather` holds `date`, `rainProb`, `tempMax`, `tempMin`, `aqi`, `pm25`, `weatherCode`, and `source: 'live'`. Every value except `date` and `source` can be `null`.
- Open-Meteo forecast request: `forecast_days=1`, `timezone=auto`, `daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code`.
- Open-Meteo air request: `forecast_days=1`, `timezone=auto`, `current` and `hourly` for `us_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone`.
- AQI uses CPCB breakpoints from current pollutant concentrations, converted to sub-indices and taking the maximum. Carbon monoxide is converted from µg/m³ to mg/m³. If CPCB cannot be computed, use US AQI from the same current/hourly data. If neither exists, AQI is `null`.
- If current air data is missing, use hourly data for the same date only (09:00, 12:00, 15:00, then the first entry for that date). Never borrow another date.
- Missing temperature, rain, weather code, AQI, or PM2.5 stays `null`. UI shows "Unavailable" or "—".
- Any fetch failure or timeout returns `{ weather: null, status: 'error' }`. There is no sample fallback.
- Timeout: 7000 ms. Show the Open-Meteo CC BY 4.0 link where weather or AQI appears.

## 4. Modes and safety

Five modes in tie-break order: `walk`, `cycle`, `bus`, `metro`, `cab`.

| Mode | Label | Icon | kg CO₂/passenger-km | Active |
|---|---|---|---:|---|
| walk | Walk | 🚶 | 0 | yes |
| cycle | Cycle | 🚲 | 0 | yes |
| bus | Bus | 🚌 | 0.10151 | no |
| metro | Metro | 🚇 | 0.01549 | no |
| cab | Car / taxi | 🚕 | 0.16152 | no |

- Emission factors are DEFRA 2026 UK proxies. Round-trip CO₂ is `round3(2 × one-way km × factor)`.
- Safety defaults: `{ rainBlockProb: 50, aqiBlock: 150, heatBlockC: 38 }`.
- Active block order: missing rain, rain ≥ threshold, missing AQI, AQI ≥ threshold, missing temperature, heat ≥ threshold, cold ≤ 5°C. Block messages are exact:
  - `Rain forecast unavailable — active travel blocked`
  - `Rain {rainProb}% — unsafe to walk or cycle`
  - `Air quality unavailable — active travel blocked`
  - `AQI {aqi} — unhealthy to breathe hard`
  - `Temperature unavailable — active travel blocked`
  - `Heat {tempMax}°C — heat risk`
  - `Cold {tempMax}°C — icy risk`

## 5. Verified fares

Fares come only from `src/data/fares.ts` or a provider response. Each quote includes amount, operator, source URL, and verification date `2026-12-20`. Walking and cycling cost ₹0.

| City | Mode | Operator | One-way adult fare |
|---|---|---|---|
| Delhi | bus | DTC ordinary city bus | ≤4 km ₹5; >4–10 ₹10; >10 ₹15 |
| Delhi | metro | Delhi Metro (DMRC) | Mon–Sat: 0–2 ₹10; 2–5 ₹20; 5–12 ₹30; 12–21 ₹40; 21–32 ₹50; >32 ₹60. Sunday: 0–2 ₹10; 2–5 ₹10; 5–12 ₹20; 12–21 ₹30; 21–32 ₹40; >32 ₹50 |
| Delhi | cab | Delhi AC taxi | first 1 km ₹40, then ₹20/km |
| Mumbai | bus | BEST non-AC bus | ≤5 ₹10; ≤10 ₹15; ≤15 ₹20; ≤20 ₹30; +₹5 per 5 km through 50 (max ₹60); beyond 50 km ₹60 + ₹5 × ceil((km − 50)/5) |
| Mumbai | cab | Mumbai black-and-yellow taxi (non-AC) | first 1.5 km ₹33, then ₹21.90/km |

- Round each one-way fare to the nearest rupee. Round-trip fare is `2 ×` the rounded one-way fare.
- Delhi Metro journey time and fare may come from the DMRC API response. Its fare is one-way and is doubled for the round trip.
- No fare table exists for Mumbai metro or for other cities. Paid modes without a verified quote are excluded.

## 6. Real routing providers

- OSRM at `routing.openstreetmap.de`: `routed-car`, `routed-bike`, `routed-foot`. Request `steps=true`, `overview=full`, `geometries=geojson`; `alternatives=0` for car and `alternatives=2` for bike and foot. Timeout 8000 ms. Parse distance in km, duration in minutes, geometry, step midpoints, and step names. If no route, throw `No route found`.
- Bus: Reclaim Transit API `https://api.reclaim.city/transit/v1/plan` with `system=delhi|mumbai`, `from=lat,lon`, `to=lat,lon`, `time=HH:MM` in Asia/Kolkata. Use the `Best` option. Summary joins bus numbers with ` → `. Timeout 10000 ms. Failure or no journey returns `null`.
- Delhi Metro: DMRC API `https://dmrc-rest-api.vercel.app/api/v2/journeys/plan` with nearest station codes from `src/data/dmrc-stations.json`, generated by `scripts/build-dmrc-stations.mjs`. Only use metro when both nearest stations are within 3 km of origin/destination. Require `service_available === true`. Timeout 10000 ms. Failure returns `null`.
- Overpass: one query with `way(around:25,lat,lon)["highway"]` for sampled route points, `out tags geom`. Try `overpass-api.de`, then `overpass.kumi.systems`. Missing road class uses multiplier 1.00. Failure returns multipliers of 1 and `available: false`. Timeout 9000 ms.
- Public OSRM and Overpass services are best-effort. Cache OSRM results for 10 minutes in memory.

## 7. Pollution-aware active routing

- Road multipliers: `trunk`/`primary` 1.45; `secondary` 1.20; `tertiary`/`unclassified` 1.00; `residential`/`living_street` 0.80; `cycleway`/`footway`/`path`/`park` 0.65; unknown/null 1.00.
- Ventilation rates (m³/min): walk 0.015; cycle 0.035. No slope adjustment.
- Sample each route geometry at up to 20 evenly spaced points. Inhaled dose: `pm25 × mean(multipliers) × ventilation × durationMin`.
- Fastest route is the first OSRM route. Consider alternative routes with `durationMin ≤ fastest.durationMin × 1.25`. Pick the lowest dose; ties go to lower duration.
- Suppress the detour and keep the fastest route when the dose cut is under 10% or the fastest dose is 0.
- If PM2.5 is null, there is only one route, or Overpass is unavailable, return the fastest route with `confidence: 'fastest-only'` and `doseUg: null`.
- Otherwise return `confidence: 'road-type-model'`, `reductionPct = round1((1 − bestDose / fastestDose) × 100)`, and `extraMin = round1(best.durationMin − fastest.durationMin)`.
- The math drawer states that PM2.5 is a regional Open-Meteo grid value, not a street sensor, and that ventilation uses flat rates without slope.

## 8. Best-option rule

- Distance limits: walk ≤ 3 km one-way; cycle ≤ 15 km one-way; bus, metro, and cab any positive distance.
- To avoid unnecessary requests, fetch foot routes only when straight-line distance ≤ 4.5 km and bike routes only when ≤ 22.5 km.
- A paid option needs a fare quote. Active options need today's weather and no active block reason.
- Round trips: option duration is `2 × one-way duration`; fare is `2 × one-way fare`; CO₂ is `round3(2 × one-way km × factor)`.
- Fastest = lowest duration. Green window = options within `fastest + 15 minutes`.
- Best = lowest CO₂ in the green window; tie-break lower fare, lower duration, primary mode first, then mode order `walk, cycle, bus, metro, cab`.
- Baseline cab CO₂ is `round3(2 × best one-way km × 0.16152)`. Baseline cab fare is the usable cab option's quote, or `null`.
- Savings: CO₂ = `round3(max(0, baseline CO₂ − best CO₂))`; fare = `round2(max(0, baseline fare − best fare))` or `null`.
- Show only the best option in the UI.

## 9. Monthly dashboard

- Each time a recommendation is ready, save or replace today's local-date entry in `vv:trips`.
- Entry fields: date, one-way distance km, mode, round-trip duration, round-trip fare (or null), round-trip cab fare (or null), round-trip CO₂, round-trip cab CO₂, exposure dose (or null).
- Month summary for `YYYY-MM`: entries whose date starts with that month, sorted ascending. Total distance is round trip (`2 × one-way km`, 1 decimal). CO₂ totals and saved CO₂ are 3 decimals. Reduction percent = `Math.round((saved / cabCO₂) × 100)`, or 0 when cab CO₂ is 0. Money saved sums `max(0, cabFare − fare)` where both are non-null, rounded to 2 decimals. Active days count walk and cycle.
- Dashboard tiles: Distance, CO₂ cut, Reduction, Money saved. Show active-mode days and that values come from the best option saved each day the app was opened. Empty state: "No trips logged this month yet."

## 10. Onboarding and privacy

- Local storage keys: `vv:profile`, `vv:location`, `vv:destination`, `vv:trips`. All access is wrapped in `try/catch`.
- No profile: show the Get Started page with a short privacy summary, "Read privacy policy", and "Get started".
- Get Started opens the setup page: heading "Set up your commute", label "Primary vehicle", a `<select>` with Walking, Cycling, Bus, Metro, Car / taxi, a placeholder "Choose one", and "Start using Verdant Voyage" disabled until a choice is made.
- Saving the profile stores `{ primaryMode, onboardedAt }` in `vv:profile` and opens the main app. Later visits skip onboarding.
- Privacy policy page sections: what stays in the browser, what leaves the browser, what is not collected, how to delete data, and data-source links.
- Primary mode only breaks exact recommendation ties.

## 11. Data honesty and attribution

- Never show sample data as live. Missing weather, routes, or fares show "Unavailable" or omit the mode.
- Show source links for fares and weather. Footer links: Open-Meteo, OpenStreetMap, OSRM, Reclaim Transit API, DMRC API, Overpass API, and the privacy policy.
- No AI, no randomness. All choices are deterministic.

## 12. Acceptance criteria

1. `npm test`, `npm run typecheck`, and `npm run build` pass.
2. No weekly list, solver, Pareto chart, crunch controls, scenarios, budget slider, or weekly summary remains.
3. First visit shows Get Started and privacy policy; Get Started shows the primary-vehicle dropdown; the choice persists after reload.
4. Today card shows only today's date and live values; network failure shows no fake numbers.
5. High AQI, rain, heat, cold, or missing weather blocks active modes and picks the best remaining option.
6. A Delhi NCR destination shows one best mode with a real route time, fare source link, CO₂, and savings versus a solo cab.
7. Cities without a fare table show only walk and cycle options, never a guessed bus, metro, or taxi fare.
8. Active routes use the pollution model when PM2.5 and road classes exist; otherwise they keep the fastest route and say so.
9. Monthly dashboard shows the current month's distance, CO₂ cut, reduction percent, money saved, and active-mode days, and survives reload.
10. Keyboard-only use reaches onboarding, privacy policy, setup, city controls, map controls, destination search, and the CO₂ impact dialog.
