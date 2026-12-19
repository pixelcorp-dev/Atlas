# CommuteMix

**A 5-day commute portfolio optimizer.** Built for hackathon track **SS2 — Greener Commute Planner**.

> Every commute app plans one trip. CommuteMix plans your whole week: five days, five modes, 3,125 possible schedules, live rain and air quality, your crunch days, and one greenest week that fits your budget and time limit.

## The problem

The SS2 brief says commuters pick routes by travel time only and ignore cost and carbon. Real commuters also skip green modes on days with rain, bad air, a heatwave, or an important exam or meeting.

## What it does

- **Live weather and air quality.** Type any city or pick a preset Indian corridor. Weather and US AQI come from Open-Meteo with no API key and no backend.
- **Five day cards (Mon to Fri).** Each card shows weather, rain chance, AQI band, and the chosen mode with its time, cost, and CO2 for that day.
- **Crunch days.** Mark any day as a crunch day. The solver then only allows modes within 8 minutes of that day's fastest available mode.
- **Your limits.** Drag two sliders: weekly budget and extra weekly commute time (against the fastest feasible week).
- **Weather rules.** Rain, AQI, and heat block walking and cycling by default. The three thresholds sit in the "Weather rules" panel and are adjustable.
- **Exact solver.** Checks all 5^5 = 3,125 weekly schedules in about 1 ms. It picks the week with the lowest CO2, then lowest cost, then lowest time.
- **Pareto frontier chart.** Every best trade-off between weekly time, cost, and CO2. Click any dot to adopt that week.
- **Math drawer.** Shows the solver count, emission factors, fares, speeds, and weather rules on screen.
- **Stress tests.** One click to simulate a rainstorm, AQI spike, metro strike, heatwave, or return to live weather.
- **Honest offline mode.** If the network fails, the app shows a fixed sample week and says "Sample data" clearly. It never fakes live data.

## 2-minute demo flow

1. Open the app. It loads live weather and AQI for Delhi (Connaught Place to Noida Sec 62).
2. Point out the five day cards and the best week: cycle Monday, metro Tuesday to Friday.
3. Click "Crunch day" on Thursday. The plan protects speed that day.
4. Click "Simulate rainstorm". Walk and cycle are blocked. The plan falls back to metro and bus, never cab first.
5. Drag the extra-time slider. Watch the Pareto frontier and the plan change.
6. Click a dot on the Pareto chart to adopt another week, then click "Back to best".
7. Open "Inspect the solver math": 3,125 schedules, feasible count, frontier size, solve time in ms, and every factor used.

## Quick start

Requirements: Node.js 18 or newer and npm.

```bash
npm install
npm run dev      # local dev server on http://127.0.0.1:5173
npm test         # unit tests (Vitest)
npm run build    # type-check and production build
npm run preview  # serve the production build locally
```

## How the solver works

| Mode | Time per day (round trip) | Cost per day | CO2 factor (kg per passenger-km) |
|---|---|---|---|
| Solo Cab / Car | 2 x (km / road speed x 60) + 10 min | 2 x (Rs 40 first km + Rs 20/km) | 0.16152 |
| Carpool (2 riders) | 2 x (km x 1.08 / road speed x 60) + 14 min | Fuel only: 2 x km x 1.08 x (Rs 102.12/L / 15 km/L) / 2 | 0.16152 x 1.08 / 2 |
| Metro / Rail | 2 x (km / 35 km/h x 60 + 14 min) | 2 x Delhi Metro weekday slab | 0.01549 |
| City Bus | 2 x (km / 18 km/h x 60 + 14 min) | 2 x Delhi ordinary bus slab | 0.10151 |
| Walk / Cycle | 2 x (km / 15 km/h x 60) | 0 | 0 |

- **Road speed** comes from the corridor: Delhi 19 km/h, Mumbai 15 km/h, Bengaluru 13 km/h, custom city 18 km/h.
- **Hard constraints:** weekly cost <= budget; weekly time <= fastest feasible week + extra minutes; crunch days only allow modes within 8 min of the day's fastest; blocked modes are never chosen.
- **Weather rules (defaults):** walking and cycling are blocked when rain chance >= 50%, AQI >= 150, temperature >= 38 C, or temperature <= 5 C. Damp roads add 15% time to active travel; poor air (AQI >= 100) adds 8%. Road modes add 12% time when rain >= 30% and 25% when rain >= 60%. Metro is unaffected by weather.
- **Objective:** lowest weekly CO2, tie-break by lowest cost, then lowest time. The chart plots the non-dominated set over time, cost, and CO2.

## Numbers, sources, and honesty

- **Emission factors:** DESNZ/DEFRA 2026 UK factors, used as proxies. They are average factors, not marginal factors, so real mode-shift savings may be larger. Bus factor is already per passenger-km and is not divided again.
- **Fares:** Delhi notified slabs for AC taxi, ordinary bus, and metro. The same fare model is applied to all corridors as a proxy.
- **Speeds:** WRI India 2026 peak road speeds. Metro line-haul 35 km/h plus 14 minutes of station access and wait per leg.
- **Rain, AQI, and heat thresholds** are design defaults based on EPA AQI guidance and NWS heat guidance. They are not official safety limits. The UI says so.
- **Fallback behavior:** when active travel is blocked, the CO2 objective chooses metro or bus, not a cab.

## Data and attribution

- Weather forecast, air quality, and city search: [Open-Meteo](https://open-meteo.com/). Data is CC BY 4.0. The app shows the attribution link next to the weather data.
- Open-Meteo's free host is for non-commercial use. This project is a non-commercial hackathon prototype. It needs no API key, no backend, and no login.
- AQI is a regional model grid (about 45 km globally), not street-level air.

## Project structure

```
Atlas/
├── README.md
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
├── docs/
│   ├── SPEC.md                       # requirements and exact model values
│   ├── research/
│   │   └── commutemix-deep-research.md
│   └── superpowers/plans/
│       └── 2026-12-19-commutemix.md  # implementation plan and 24-hour roadmap
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── styles.css
    ├── components/
    │   ├── ControlsBar.tsx
    │   ├── DayCard.tsx
    │   ├── SummaryPanel.tsx
    │   ├── ParetoChart.tsx
    │   └── MathDrawer.tsx
    └── lib/
        ├── types.ts
        ├── format.ts
        ├── modes.ts
        ├── corridors.ts
        ├── dayTable.ts
        ├── solver.ts
        ├── weather.ts
        ├── scenario.ts
        ├── summary.ts
        └── *.test.ts
```

## Documentation

- [Spec](docs/SPEC.md) — requirements, exact formulas, UI copy, acceptance criteria
- [Implementation plan and 24-hour roadmap](docs/superpowers/plans/2026-12-19-commutemix.md)
- [Deep research report](docs/research/commutemix-deep-research.md) — competition, APIs, science, hackathon strategy

## Known limitations

- Days are treated as independent in the weekly model.
- The plan uses a 7-day forecast, so it assumes weekly foresight and does not re-plan mid-week.
- Emission factors are UK proxies (DEFRA 2026), and app-cab pricing is an estimate.
- AQI is regional, not a street-level inhaled dose.
- Exact enumeration (3,125 schedules) is small and fast. The project does not claim a new optimization theory.

---

Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Hackathon prototype, non-commercial use.
