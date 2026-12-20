# Verdant Voyage — Today-Only Commute and Monthly Dashboard Specification

**Status:** Ready for implementation
**Supersedes:** the weekly CommuteMix planner
**Related docs:** [Pollution-aware navigation concept](research/pollution-aware-navigation.md), [Implementation plan](superpowers/plans/2026-12-20-today-commute-monthly.md)

## 1. Goal

Show the user only today's weather and air quality, one best commute option based on real routes and real fares, an AQI-colored map with AQI-aware routes, and a monthly dashboard of CO₂ cut, reduction rate, money saved, distance, and active days. The map is the main feature: it is always visible at the top, and origin and destination are picked on the map. There is no city selector. First-time visitors complete a Get Started page, then a setup page with a preferred-vehicle dropdown. The vehicle choice is a preference only. A privacy policy explains local storage and third-party requests.

## 2. Non-goals

- No weekly plan, Mon–Sun list, crunch days, scenarios, weekly budget slider, weekly time slider, or Pareto chart.
- No backend, accounts, login, database, API keys, analytics, cookies, or dark mode.
- No fabricated sample weather, sample fares, or invented national statistics.
- No flight or ship modes.

## 3. Today-only weather

- `DayWeather` holds `date`, `rainProb`, `tempMax`, `tempMin`, `aqi`, `pm25`, `weatherCode`, and `source: 'live'`. Every value except `date` and `source` can be `null`.
- Open-Meteo forecast request: `forecast_days=1`, `timezone=auto`, `daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code`.
- Open-Meteo air request: `forecast_days=1`, `timezone=auto`, `current` and `hourly` for `us_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone`.
- AQI uses CPCB breakpoints from current pollutant concentrations, converted to sub-indices and taking the maximum. Carbon monoxide is converted from µg/m³ to mg/m³. Decimal concentrations in a table gap use the next band's lower concentration bound; negative or non-finite values are ignored. US AQI is never mixed with CPCB bands. If CPCB cannot be computed, AQI is `null`.
- If current air data is missing, use hourly data for the same date only (09:00, 12:00, 15:00, then the first entry for that date). Never borrow another date.
- Missing temperature, rain, weather code, AQI, or PM2.5 stays `null`. UI shows "Unavailable" or "—".
- AQI map palette: Good ≤50 `#bae6fd`; Satisfactory ≤100 `#7dd3fc`; Moderate ≤200 `#fde047`; Poor ≤300 `#ef4444`; Very poor ≤400 `#b91c1c`; Severe >400 `#7f1d1d`. Low AQI is light blue; high AQI (Poor and above) is red.
- AQI map grid: 4×4 cells around origin and destination bounds, padded by 20% of each span with at least 0.05° padding. Open-Meteo grid values are estimates, not street sensors.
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
- No fare table exists for Mumbai metro. For origins without a fare table, the cab route is still shown with real distance and time, but its fare is shown as "No verified fare"; bus and metro are not available there.
- The fare city comes from the map origin coordinates: Delhi NCR bounds (`28.0–29.1` lat, `76.6–77.9` lon) use `delhi`, Mumbai bounds (`18.8–19.5` lat, `72.6–73.4` lon) use `mumbai`, and other origins use `null`.

## 6. Real routing providers

- OSRM at `routing.openstreetmap.de`: `routed-car`, `routed-bike`, `routed-foot`. Request `steps=true`, `overview=full`, `geometries=geojson`, and `alternatives=2` for car, bike, and foot. Timeout 8000 ms. Parse distance in km, duration in minutes, geometry, step midpoints, and step names. If no route, throw `No route found`.
- AQI grid: one batched Open-Meteo request to `https://air-quality-api.open-meteo.com/v1/air-quality` with comma-separated `latitude` and `longitude` for the 16 cell centers, `current=pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone`, `timezone=auto`, timeout 8000 ms. Parse by response index; compute CPCB AQI only, never US AQI. Failure returns `null`.
- Bus: Reclaim Transit API `https://api.reclaim.city/transit/v1/plan` with `system=delhi|mumbai`, `from=lat,lon`, `to=lat,lon`, `time=HH:MM` in Asia/Kolkata. Use the `Best` option. Summary joins bus numbers with ` → `. Timeout 10000 ms. Failure or no journey returns `null`.
- Delhi Metro: DMRC API `https://dmrc-rest-api.vercel.app/api/v2/journeys/plan` with nearest station codes from `src/data/dmrc-stations.json`, generated by `scripts/build-dmrc-stations.mjs`. Only use metro when both nearest stations are within 3 km of origin/destination. Require `service_available === true`. Timeout 10000 ms. Failure returns `null`.
- Overpass: one query with `way(around:25,lat,lon)["highway"]` for sampled route points, `out tags geom`. Try `overpass-api.de`, then `overpass.kumi.systems`. Missing road class uses multiplier 1.00. Failure returns multipliers of 1 and `available: false`. Timeout 9000 ms.
- Public OSRM and Overpass services are best-effort. Cache OSRM results for 10 minutes in memory.

## 7. Pollution-aware active and cab routing

- Road multipliers: `trunk`/`primary` 1.45; `secondary` 1.20; `tertiary`/`unclassified` 1.00; `residential`/`living_street` 0.80; `cycleway`/`footway`/`path`/`park` 0.65; unknown/null 1.00.
- Ventilation rates (m³/min): walk 0.015; cycle 0.035. No slope adjustment.
- Sample each route geometry at up to 20 evenly spaced points. Inhaled dose: `ventilation × durationMin × mean(PM2.5 at each sample point × road multiplier at that point)`.
- Use the nearest AQI grid cell's PM2.5 for each sampled point when every sampled point along every candidate route resolves. Otherwise use one regional Open-Meteo PM2.5 value for all points, or return fastest-only when both sources are unavailable.
- Fastest route is the first OSRM route. Consider alternative routes with `durationMin ≤ fastest.durationMin × 1.25`. Pick the lowest dose; ties go to lower duration. Suppress the detour when the dose cut is under 10% or the fastest dose is 0.
- Confidence: `'area-aqi-model'` when every sampled point used grid PM2.5; `'road-type-model'` when regional PM2.5 was used; `'fastest-only'` when there is fewer than two routes, both PM2.5 sources are missing, or Overpass is unavailable. Fastest-only returns `doseUg: null`.
- Otherwise return `reductionPct = round1((1 − bestDose / fastestDose) × 100)` and `extraMin = round1(best.durationMin − fastest.durationMin)`.
- Cab alternatives compare `durationMin × mean(PM2.5)` with the same 1.25× detour cap and 10% cut. No ventilation dose is shown for cars.
- The math drawer states that PM2.5 is an Open-Meteo grid estimate, not a street sensor, and that ventilation uses flat rates without slope. It shows fallback copy only when the matching fallback applies.

## 8. Best-option rule

- Distance limits: walk ≤ 3 km one-way; cycle ≤ 15 km one-way; bus, metro, and cab any positive distance.
- To avoid unnecessary requests, fetch foot routes only when straight-line distance ≤ 4.5 km and bike routes only when ≤ 22.5 km.
- A paid option needs a fare quote. Active options need today's weather and no active block reason.
- Round trips: option duration is `2 × one-way duration`; fare is `2 × one-way fare`; CO₂ is `round3(2 × one-way km × factor)`.
- Fastest = lowest duration. Green window = options within `fastest + 15 minutes`.
- Best = lowest CO₂ in the green window; tie-break lower fare, lower duration, preferred vehicle first, then mode order `walk, cycle, bus, metro, cab`. The stored profile field stays `primaryMode`, but the UI calls it a preference.
- Baseline cab CO₂ is the usable cab option's round-trip CO₂, or `round3(2 × best one-way km × 0.16152)` when no cab option exists. Baseline cab fare is the usable cab option's quote, or `null`.
- Savings: CO₂ = `round3(max(0, baseline CO₂ − best CO₂))`; fare = `round2(max(0, baseline fare − best fare))` or `null`.
- Show only the best option in the UI.

## 9. Monthly dashboard

- Each time a recommendation is ready, save or replace today's local-date entry in `vv:trips`.
- Entry fields: date, one-way distance km, mode, round-trip duration, round-trip fare (or null), round-trip cab fare (or null), round-trip CO₂, round-trip cab CO₂, exposure dose (or null).
- Month summary for `YYYY-MM`: entries whose date starts with that month, sorted ascending. Total distance is round trip (`2 × one-way km`, 1 decimal). CO₂ totals and saved CO₂ are 3 decimals. Reduction percent = `Math.round((saved / cabCO₂) × 100)`, or 0 when cab CO₂ is 0. Money saved sums `max(0, cabFare − fare)` where both are non-null, rounded to 2 decimals. Active days count walk and cycle.
- Dashboard tiles: Round-trip distance, CO₂ cut, Reduction, Money saved. Show walking or cycling days and the hint "Based on the last best option saved for each day." Empty state: "No trips logged this month yet."

## 10. Onboarding and privacy

- Local storage keys: `vv:profile`, `vv:location` (origin coordinates and label), `vv:destination`, `vv:trips`. All access is wrapped in `try/catch`.
- No profile: show the Get Started page with a short privacy summary, "Read privacy policy", and "Get started".
- Get Started opens the setup page: heading "Set up your commute", copy "Pick the vehicle you prefer to travel with. This is only a preference: it breaks ties only when options have the same CO₂, fare, and time.", label "Preferred vehicle", a `<select>` with Walking, Cycling, Bus, Metro, Car / taxi, a placeholder "Choose one", and "Start using Verdant Voyage" disabled until a choice is made.
- Saving the profile stores `{ primaryMode, onboardedAt }` in `vv:profile` and opens the main app. Later visits skip onboarding.
- The app has no city presets, city dropdown, or city search field. The map is always open at the top and is the main feature. The origin starts at Connaught Place, Delhi when no saved origin exists, and changes when the user clicks "Use my location" or picks an origin point on the map. Destination search and clicking the map in destination mode set the destination.
- Privacy policy page sections: what stays in the browser, what leaves the browser, what is not collected, how to delete data, and data-source links. It lists Open-Meteo (weather, air quality, AQI map grid), Photon (`photon.komoot.io` for destination search and origin naming), `openstreetmap.org` map tiles, OSRM, Reclaim, DMRC through the same-origin proxy, and Overpass.
- The preferred vehicle breaks ties only after CO₂, fare, and time are equal.

## 11. Data honesty and attribution

- Never show sample data as live. Missing weather, routes, or fares show "Unavailable" or omit the mode.
- Map cells use Open-Meteo grid AQI estimates, not street sensors. Low AQI is light blue and high AQI is red, with a legend.
- Only draw route geometry returned by OSRM. Bus and metro do not return route geometry, so the map shows the destination and a notice instead of a fake line.
- Show source links for fares and weather. Footer links: Open-Meteo, OpenStreetMap, OSRM, Reclaim Transit API, DMRC API, Overpass API, and the privacy policy. Live data sources also list Photon.
- No AI, no randomness. All choices are deterministic.

## 12. Acceptance criteria

1. `npm test`, `npm run typecheck`, and `npm run build` pass.
2. No weekly list, solver, Pareto chart, crunch controls, scenarios, budget slider, or weekly summary remains.
3. First visit shows Get Started and privacy policy; Get Started shows the Preferred vehicle dropdown and preference-only sentence; the choice persists after reload.
4. Today card shows only today's date and live values; network failure shows no fake numbers.
5. High AQI, rain, heat, cold, or missing weather blocks active modes and picks the best remaining option.
6. A Delhi NCR destination shows one best mode with a real route time, fare source link, CO₂, and savings versus a solo cab.
7. Origins without a fare table still show car routes with real distance and time, with the fare shown as "No verified fare" instead of a guessed amount; bus and metro are not offered there.
8. Active and cab routes use area AQI and road classes when they exist; active routes fall back to regional PM2.5, then to the fastest route, with truthful copy.
9. Monthly dashboard shows the current month's round-trip distance, CO₂ cut, reduction percent, money saved, and walking or cycling days, and survives reload.
10. Keyboard-only use reaches onboarding, privacy policy, setup, map controls, destination search, and the CO₂ impact dialog.
11. The map shows light-blue low-AQI cells and red high-AQI cells with a legend, and routes use the lower-AQI alternative when it passes the detour and savings rules.
12. Changing the destination clears the old route line and old recommendation while the new route plans; reopening the map restores the saved destination flag.
13. The vehicle preference never overrides a lower-CO₂, lower-fare, or faster option; component, dialog, and drawer copy match the calculated round-trip and one-way values.
14. The app has no city presets, city dropdown, or city search field. The map is always visible at the top, origin and destination can be set on it, and the fare city is derived from the origin coordinates.
