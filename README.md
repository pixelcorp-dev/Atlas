# 🌿 Verdant Voyage

> **Plan your whole commute week — not just one trip.**
>
> Five days · Five modes · 3,125 schedules · Live rain & air quality · One greenest week that fits your budget and time.

[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Vitest](https://img.shields.io/badge/Tests-35_passing-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![License](https://img.shields.io/badge/License-MIT-black)](#)
[![Hackathon](https://img.shields.io/badge/Track-SS2_Greener_Commute_Planner-ffe600?labelColor=000)](#)

Built for hackathon track **SS2 — Greener Commute Planner**.

---

## ✨ Why CommuteMix?

Every commute app plans **one trip**. Real life is five days, five modes, and a budget.
CommuteMix plans the **whole week** in one click:

- 🌦️ **Live weather + air quality** — type any city or pick a preset corridor. Open-Meteo, no API key, no backend.
- 📅 **Five day cards (Mon → Fri)** — weather, rain chance, AQI band, and the chosen mode with time, cost, and CO₂.
- ⚡ **Crunch days** — mark a day as crunch; the solver only allows modes within 8 min of that day's fastest.
- 🎚️ **Your limits** — drag two sliders: weekly budget and extra weekly commute time.
- 🧮 **Exact solver** — checks all `5⁵ = 3,125` weekly schedules in ~1 ms.
- 📈 **Pareto frontier** — every best trade-off of time, cost, and CO₂. Click a dot to adopt it.
- 🧪 **Stress tests** — simulate a rainstorm, AQI spike, metro strike, or heatwave in one click.
- 🌐 **Honest offline mode** — if the network fails, it shows a sample week and says so. Never fakes live data.

---

## 🚀 Quick start

**Requirements:** Node.js 18+ and npm.

```bash
npm install
npm run dev      # dev server → http://127.0.0.1:5173
npm test         # unit tests (Vitest)
npm run build    # type-check + production build
npm run preview  # serve the production build locally
```

---

## 🎬 2-minute demo flow

1. Open the app. It loads live weather and AQI for Delhi (Connaught Place → Noida Sec 62).
2. Point out the five day cards and the best week: **cycle Monday, metro Tue–Fri**.
3. Click **Crunch day** on Thursday — the plan protects speed that day.
4. Click **Simulate rainstorm** — walk/cycle block, the plan falls back to metro/bus, never cab first.
5. Drag the **extra-time** slider — watch the Pareto frontier and the plan change.
6. Click a dot on the chart to adopt another week, then **Back to best**.
7. Open **Inspect the solver math** — 3,125 schedules, feasible count, frontier size, solve time in ms, and every factor used.

---

## 🧠 How the solver works

| Mode | Time / day (round trip) | Cost / day | CO₂ (kg per passenger-km) |
|---|---|---|---|
| 🚕 Solo Cab / Car | `2 × (km / speed × 60) + 10 min` | `2 × (₹40 + ₹20/km)` | `0.16152` |
| 🚗 Carpool (2 riders) | `2 × (km × 1.08 / speed × 60) + 14 min` | Fuel only, split by 2 | `0.16152 × 1.08 / 2` |
| 🚇 Metro / Rail | `2 × (km / 35 × 60 + 14 min)` | Delhi Metro weekday slab | `0.01549` |
| 🚌 City Bus | `2 × (km / 18 × 60 + 14 min)` | Delhi ordinary bus slab | `0.10151` |
| 🚴 Walk / Cycle | `2 × (km / 15 × 60)` | `0` | `0` |

**Hard constraints**
- Weekly cost ≤ budget
- Weekly time ≤ fastest feasible week + extra minutes
- Crunch days only allow modes within 8 min of that day's fastest
- Blocked modes are never chosen

**Weather rules (defaults)** — walking & cycling block when rain ≥ 50%, AQI ≥ 150, temp ≥ 38 °C, or temp ≤ 5 °C. Damp roads add 15% time; poor air (AQI ≥ 100) adds 8%. Road modes add 12% (rain ≥ 30%) or 25% (rain ≥ 60%). Metro is weather-proof.

**Objective:** lowest weekly CO₂ → tie-break lowest cost → then lowest time. The chart plots the non-dominated set over time, cost, and CO₂.

---

## 📊 Numbers, sources & honesty

- **Emission factors:** DESNZ/DEFRA 2026 UK factors used as proxies. Average factors, not marginal — real mode-shift savings may be larger. Bus factor is already per passenger-km.
- **Fares:** Delhi notified slabs (AC taxi, ordinary bus, metro). Same fare model applied to all corridors as a proxy.
- **Speeds:** WRI India 2026 peak road speeds. Metro line-haul 35 km/h + 14 min station access/wait per leg.
- **Thresholds** are design defaults based on EPA AQI and NWS heat guidance — **not** official safety limits. The UI says so.
- **Fallback:** when active travel is blocked, the CO₂ objective picks metro or bus, never a cab first.

---

## 🌐 Data & attribution

- Weather, air quality, city search: [Open-Meteo](https://open-meteo.com/) — CC BY 4.0. Attribution link shown next to the data.
- Open-Meteo's free host is for non-commercial use. This is a non-commercial hackathon prototype: **no API key, no backend, no login**.
- AQI is a regional model grid (~45 km), not street-level air.

---

## 🗂️ Project structure

```
Atlas/
├── README.md
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
├── docs/
│   ├── SPEC.md
│   ├── research/commutemix-deep-research.md
│   └── superpowers/plans/2026-12-19-commutemix.md
└── src/
    ├── main.tsx · App.tsx · styles.css
    ├── components/
    │   ├── ControlsBar · DayCard · SummaryPanel
    │   ├── ParetoChart · MathDrawer
    │   └── CountUp · SplitFlapText
    └── lib/
        ├── types · format · modes · corridors
        ├── dayTable · solver · weather · scenario · summary
        └── *.test.ts   (35 tests)
```

---

## 📚 Documentation

- [Spec](docs/SPEC.md) — requirements, exact formulas, UI copy, acceptance criteria
- [Implementation plan & 24-hour roadmap](docs/superpowers/plans/2026-12-19-commutemix.md)
- [Deep research report](docs/research/commutemix-deep-research.md) — competition, APIs, science, strategy

---

## ⚠️ Known limitations

- Days are treated as independent in the weekly model.
- The plan uses a 7-day forecast (weekly foresight); no mid-week re-planning.
- Emission factors are UK proxies (DEFRA 2026); app-cab pricing is an estimate.
- AQI is regional, not a street-level inhaled dose.
- Exact enumeration (3,125 schedules) is small and fast — no new optimization theory claimed.

---

## 🛠️ Tech stack

`React 19` · `TypeScript (strict)` · `Vite 8` · `Vitest` · `Plain CSS (neo-brutalism)` · `Open-Meteo API`

---

Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Hackathon prototype, non-commercial use. 🌱
