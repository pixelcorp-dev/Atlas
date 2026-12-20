# AI Log — Verdant Voyage

Hackathon theme: **Prompt to Product** — turning prompts into a working product with AI assistance.

This log records the changes made with AI assistance. It is built from the Git history of the project and the working notes of this chat.

## How AI was used

- The AI assistant (Buffy / Freebuff) planned, wrote, and edited code based on short natural-language prompts.
- Each feature was requested in plain English. The AI then:
  1. Inspected the codebase.
  2. Proposed a plan.
  3. Edited or created files.
  4. Ran type checks, tests, and builds.
  5. Reported what changed and what could not be verified.
- No AI-generated code was accepted without a passing `npm run typecheck`, `npm test`, and `npm run build`.
- All data shown in the app comes from real providers or verified fare tables. No fake routes, fares, or weather values were added.

## Prompts and outcomes (high level)

1. "Build a commute planner." → Initial app with weekly planner, charts, and UI.
2. "Make it today-only." → Removed weekly planner; added today's weather and safety rules.
3. "Add real routing." → OSRM car/bike/foot, bus (Reclaim), metro (DMRC), fare tables.
4. "Add best option recommendation." → Recommender with CO2, fare, time, safety, and savings.
5. "Add monthly tracking." → Local trip log and monthly dashboard.
6. "Add onboarding and privacy." → Get Started flow and privacy policy.
7. "Add map." → Map-based origin/destination picker with persisted locations.
8. "Add AQI map and audit." → AQI grid overlay, exposure model, math drawer.
9. "Make map primary." → Map became section 01; removed city selector and corridors.
10. "Fix origin moving." → Origin now stays fixed until the user changes it.
11. "Add tracking." → Mobile compass/GPS direction pointer and tracking toggle.
12. "Compare options." → All modes shown with a selectable detail view.
13. "Merge to main for Vercel." → Branch merged and pushed for deploy.
14. "Make a pitch PDF." → One-page pitch generated.
15. "Show all transport modes." → Compare section now lists every mode with reasons.
16. "Add destination popup and green coins." → Arrival popup with coins and graph.
17. "Auto-detect arrival." → GPS-based arrival detection with manual fallback.
18. "Green coin counter and history." → Header badge, history popup, weekly/monthly chart, PNG download.
19. "Award 50 tokens per arrival." → Each arrival grants 50 green coins.

## Change log (by commit)

### 2026-12-19 — Initial product
- `af4b3c1` Initial commit
- `5302e61` Initial
- `efa8ba8` commute
- `b481e06` APP
- `97f4a63` Refresh commute planner UI and charts
- `d5474c1` Refresh styles with neo-brutalist design
- `380c6de` Simplify commute planning interface
- `eaa6e9c` Revamp CommuteMix README
- `cb42916` Ignore Vercel project files
- `4cbc569` Add shadcn UI and Tailwind styling
- `8048126` Improve compact timetable styles
- `ba8527e` Add laser-flow lighting to the summary board
- `7e1b1d3` Refine the mobile timetable layout
- `02f1f44` Remove an extra blank line in App
- `1918b90` Separate the summary board from the LaserFlow surface
- `2f42984` Remove the LaserFlow effect from the summary panel
- `cd02e5f` Enlarge and restyle the masthead title
- `41b5f71` Adjust adopted-state declaration formatting
- `121be88` Add an interactive 3D blob cursor to the planner
- `88c8579` Improve responsive layout and typography
- `b38be8e` Polish mobile layout and branding
- `e73ba14` Expand commute options and refresh chart UI
- `139faeb` Rebrand CommuteMix as Verdant Voyage
- `f6f6532` Replace site logo with compass artwork
- `bc2e6f9` Hide cursor beneath desktop blob
- `42f249d` Add map-based destination picker
- `c32f0ee` Persist map locations and fix click handler

### 2026-12-20 — Post-deploy features
- `d87b5a7` docs: add AI log for hackathon
- `7a05043` Add Verdant Voyage pitch materials
- `3ff42bb` feat: show all transport modes including blocked ones
- `aa0be5a` feat: make all transport mode buttons selectable with reasons
- `d78d281` feat: add destination reached popup with green coins and graph
- `5f09b0d` fix: short trips can walk or cycle regardless of AQI; popup only on arrival
- `75191f6` feat: auto-detect arrival via geolocation with manual fallback
- `7f8be26` feat: add green coin counter in header
- `2775824` style: make green coin badge green
- `cd5f4bb` feat: show green coin history on badge click
- `e10444e` feat: add weekly/monthly green coin chart with PNG download
- `9c2f8e9` feat: award 50 green coins per arrival

### 2026-12-20 — Today-only commute planner
- `a1c765d` Expand travel planner to seven days
- `5849796` refactor: remove weekly planner and add today-only weather and safety rules
- `754ab98` Create fares.test.ts
- `ec5d446` feat: add verified Delhi and Mumbai fare tables
- `d3abd55` Create osrm.test.ts
- `8df0b41` feat: add real OSRM routing for car, bike, and foot
- `1a88712` feat: add real bus and Delhi Metro journey providers
- `b2642b1` fix: keep commas in Reclaim plan query
- `bf300a6` feat: add Overpass road classes and inhaled-dose model
- `2c3e756` feat: add best-option recommender with safety and savings
- `76078da` feat: orchestrate real providers into one best-option recommendation
- `9aef016` feat: add monthly trip log and local storage
- `ded6f80` feat: add Get Started setup flow and privacy policy
- `29da35c` feat: rebuild app around today's best commute and monthly dashboard
- `4818ac6` feat: add route map, CO2 impact dialog, and method drawer
- `038a938` fix: parse DMRC HH:MM:SS times and add footer source links
- `0a663f2` feat: add AQI map and audit commute math and copy
- `85f648e` fix: color Poor and higher AQI cells red
- `c616da5` Make map the primary location control
- `981df68` Add map tracking and unpriced cab routes
- `5c1e742` feat: add compare options to commute card

## Major files changed

- `src/App.tsx` — main app state, weather/AQI/route effects, layout.
- `src/components/MapPicker.tsx` — map, origin/destination, tracking, Recentre.
- `src/components/RecommendationCard.tsx` — best option and compare options.
- `src/components/MathDrawer.tsx` — method, sources, fares.
- `src/lib/planTrip.ts` — provider orchestration.
- `src/lib/recommend.ts` — best-option selection logic.
- `src/lib/fares.ts`, `src/data/fares.ts` — verified fare tables.
- `src/lib/routing/*` — OSRM, bus, metro, Overpass.
- `src/lib/exposure.ts`, `src/lib/aqiGrid.ts` — pollution exposure and AQI grid.
- `src/lib/monthly.ts`, `src/components/MonthlyDashboard.tsx` — trip log.
- `src/components/Onboarding.tsx`, `src/components/PrivacyPolicy.tsx`.

## Testing and checks

- `npm run typecheck` — 0 errors.
- `npm test` — 85 tests passed.
- `npm run build` — successful production build.

## Deployment

- Feature branch merged into `main` with a fast-forward.
- Pushed to `origin/main` so Vercel auto-deploys.

## Notes

- The AI log is a summary. Detailed prompts and intermediate drafts live in the chat history.
- All changes were reviewed by running the project's checks before commit.