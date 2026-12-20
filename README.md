# 🌿 Verdant Voyage

> Today-only commute planner with a map-first UI, AQI-aware routing, verified fares, and green coin rewards.

Built for hackathon track **SS2 — Greener Commute Planner**.

[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Vitest](https://img.shields.io/badge/Tests-85_passing-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![License](https://img.shields.io/badge/License-MIT-black)](#)

---

## ✨ What it does

- 🗺️ **Map-first UI** — the map is always at the top. No city selector. Origin and destination are picked on the map.
- 🌤️ **Today's weather and AQI** — live values from Open-Meteo. Missing values show as unavailable, never fake data.
- 🚶 🚲 🚌 🚇 🚕 **All modes compared** — walk, cycle, bus, metro, and cab, including blocked modes with reasons.
- 🛡️ **Safety rules** — active travel blocks for rain, heat, cold, and poor AQI. Short trips of 3 km or less can walk or cycle in any AQI.
- 💰 **Verified fares** — fares come from verified tables or provider responses. Cab shows "No verified fare" when no table exists.
- 🛣️ **Real routing** — OSRM, bus, and metro providers. No fake routes or geometry.
- 🌫️ **AQI-aware routing** — routes use area AQI and road classes when available.
- 🪙 **Green coins** — each arrival grants 50 green coins. A counter at the top persists across visits.
- 📊 **History and charts** — clicking the counter opens a history popup with a weekly or monthly bar chart. The chart can be downloaded as a PNG image.
- 🎯 **Automatic arrival** — GPS detects arrival within 100 m. A manual "I have arrived" button also exists.
- 📈 **Monthly dashboard** — round-trip distance, CO₂ cut, reduction, money saved, and active days.

---

## 🚀 Quick start

**Requirements:** Node.js 18+ and npm.

```bash
npm install
npm run dev      # dev server → http://127.0.0.1:5173
npm test         # unit tests (Vitest)
npm run typecheck
npm run build    # type-check + production build
npm run preview  # serve the production build locally
```

---

## 🗂️ Project structure

```
Atlas/
├── README.md
├── package.json
├── AI-LOG.md
├── Verdant-Voyage-Pitch.pdf
├── Verdant-Voyage-Detailed.pdf
├── docs/
│   └── SPEC.md
├── public/
└── src/
    ├── main.tsx · App.tsx · styles.css
    ├── components/
    │   ├── MapPicker · RecommendationCard · TodayCard
    │   ├── ArrivalDialog · Co2ImpactDialog · MathDrawer
    │   ├── MonthlyDashboard · Onboarding · PrivacyPolicy
    │   └── ui/
    └── lib/
        ├── types · format · modes · safety · recommend
        ├── planTrip · weather · aqiGrid · exposure
        ├── fares · monthly · storage · onboarding
        └── *.test.ts   (85 tests)
```

---

## 🌐 Data sources

- Weather and AQI: [Open-Meteo](https://open-meteo.com/) — CC BY 4.0.
- Routing: OSRM.
- Bus: Reclaim Transit API.
- Delhi Metro: DMRC API.
- Road classes: Overpass.
- Destination search and origin naming: Photon.

No API key and no backend are required. The app is a non-commercial hackathon prototype.

---

## 📚 Documentation

- [Spec](docs/SPEC.md) — full requirements and formulas
- [AI log](AI-LOG.md) — prompts and changes
- [One-page pitch](Verdant-Voyage-Pitch.pdf)
- [Detailed submission](Verdant-Voyage-Detailed.pdf)

---

## ⚠️ Known limitations

- Public OSRM, Overpass, Reclaim, and DMRC services are best-effort.
- AQI is a regional model grid, not street-level air.
- Emission factors are DEFRA 2026 UK proxies.
- Fare tables cover Delhi NCR and Mumbai only; other origins show "No verified fare" for cab.

---

## 🛠️ Tech stack

`React 19` · `TypeScript (strict)` · `Vite 8` · `Vitest` · `Plain CSS` · `Open-Meteo` · `OSRM`

Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Hackathon prototype, non-commercial use. 🌱
