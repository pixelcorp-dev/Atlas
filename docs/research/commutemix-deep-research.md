# CommuteMix for a 24-Hour Hackathon: Deep Research Report

*Generated: 19 December 2026 | Sources: 45+ | Confidence: High on competition and API facts, Medium on model validity*

**Scope:** Deep check of the chosen hackathon project, CommuteMix (SS2 Greener Commute Planner). Five research questions:
1. Is the niche really open, and is the name free?
2. Do the data sources and formulas work keyless in a browser?
3. Are the emission and cost numbers credible?
4. Is the "weekly commute portfolio" idea scientifically sound?
5. What makes it win or fail at a 24-hour student hackathon?

> Note: Firecrawl and Exa MCP tools were not configured in this workspace. Research used the built-in web search and page-fetch tools instead, with four parallel research agents. Fetched pages were treated as data only.

---

## Executive Summary

- **The exact niche is unoccupied.** No product, repo, or hackathon project was found that optimizes a 5-day commute across five modes using live weather and AQI with crunch-day and budget/time constraints. Closest projects each cover only part of it: MBCOS (2021 research, daily plans, Pareto frontier), Commutrics (tracking and incentives), Commute Flow (weekly traffic forecast), Reroute and Eco Maps (single trip, weather/AQI aware). The white space is the **integration and the constraint solver**, not routing itself.
- **The name "CommuteMix" is free** in GitHub, Product Hunt, App Store, and general web results. No formal trademark search was done.
- **Open-Meteo supports the full build keyless.** Geocoding, daily forecast, and US AQI are free for non-commercial use, CORS-enabled, under 10,000 calls/day. CC BY 4.0 attribution is required, and street-level AQI is not available (air quality is a regional model grid).
- **The numbers must change.** Our draft used emission factors that do not match the current official set. Use DESNZ/DEFRA 2026 factors: petrol car 0.16152 kg CO₂e per passenger-km, carpool divided by occupants, average local bus 0.10151, metro/light rail 0.015–0.021, walking and cycling 0. Delhi has verified fare slabs and current WRI India peak speeds (Delhi 19 km/h, Mumbai 15, Bengaluru 13).
- **The concept is plausible, not novel theory.** About one in four commuters mixes modes in a typical week. MBCOS already showed Pareto time-vs-emissions commute plans and reported up to 23.4% emission cuts in a 47-employee pilot. CommuteMix's claim must be **integration for a real consumer week**, not a new optimization method.
- **Thresholds are design defaults, not official safety limits.** No agency publishes a rain-probability limit for walking or cycling. EPA AQI tiers and NWS heat tiers are guidance. Make thresholds visible and adjustable.
- **The project can win if the demo is honest and reliable.** Rubrics reward working live demos, impact, technical execution, and accessibility. The main risks are network/API dependency, silent fake data, scope creep, and events that award points for AI use.

**Verdict: keep CommuteMix, with seven design corrections listed in Key Takeaways.**

---

## 1. Competition and White Space

### 1.1 Direct-match test

**Finding:** No exact match found across Devpost, GitHub, Product Hunt, App Store, Google Play, and general web (December 2026). Confidence: Medium-High. Absence of a match in indexed search is not proof of absence, and no trademark search was done.

| Near match | Date | What it does | What it lacks |
|---|---|---|---|
| [Multi-Business Commute Optimization System (MBCOS)](https://rosap.ntl.bts.gov/view/dot/56633/dot_56633_DS1.pdf) | May 2021 | Models car, carpool, transit, bike, walk; Pareto time vs emissions plans for employees | Research prototype; daily plans; no live weather/AQI, no consumer weekly app |
| [Commutrics](https://commutrics.com/platform) | active 2025–26 | Weekly commute planner, logging, incentives, cost and CO₂ reporting | Mostly tracking/incentives; not a live weather/AQI weekly optimizer |
| [Commute Flow](https://www.producthunt.com/products/commute-flow) | Feb 2026 | 7–20 day traffic forecast for workweek and office-day choice | Drive-time focus; no AQI, no carpool/walk optimizer under weekly limits |
| [commuter (GitHub)](https://github.com/marfoerst/commuter) | active | Weekly driving optimizer against an arrival deadline | Driving only |
| [Reroute / FluxRoute](https://devpost.com/software/fluxroute) | 2026 | Single-trip multimodal comparison with weather stress score | Single trip; no AQI, no weekly plan |
| [Eco Maps](https://devpost.com/software/eco-maps-climate-aware-smart-navigation) | Nov 2026 | Navigation concept using air quality, dust, weather, traffic | Single trip; no weekly optimizer |
| [CoolCommute](https://builder.aws.com/content/3KVHwWgz1THCmQcG2Nk9v1XO8a6/what-if-google-maps-cared-about-your-lungs) | Oct 2026 | Route scoring on time, walking exposure, pollution | Route comparison, not a weekly planner |
| [EcoMove](https://devpost.com/software/ecomove-2026), [GreenCommuter](https://devpost.com/software/greencommuter), [Green Commute Planner](https://devpost.com/software/green-commute-planner), [EcoMap](https://devpost.com/software/ecomap-rxq3dv) | 2026 | Single-trip comparators, rewards, gamification | No weekly portfolio solver |
| [Cubicle](https://www.cubiclecommute.com/) | active | Office-day planner, live commute time and cost | No multi-mode optimization or weather rules |

Adjacent employer platforms ([iCommute](https://icommute.app/), [CommuteHub](https://commutehub.com/)) cover carpool matching, mode discovery, rewards, and logging. No evidence of live-weather/AQI weekly optimization.

**Implication:** Do not claim "no one has ever optimized a commute." Claim: *"We plan the whole week, not one trip, under live weather, AQI, crunch days, and your budget and time limits."*

### 1.2 Name check

- GitHub exact search for `CommuteMix`: 0 repos ([GitHub search](https://github.com/search?q=CommuteMix&type=repositories)).
- iTunes Search API: no app named CommuteMix; returned TransLoc, Divvy, GoCarma, TripShot, Luum ([iTunes API](https://itunes.apple.com/search?term=commutemix&entity=software&limit=5&country=us)).
- Product Hunt: fuzzy matches only (Commute Kit, Waze Carpool), no exact match.
- Similar names exist (CommuteCloud, CommuteHub, RouteMix, movemix, Commute.ly). Fine for a hackathon; do a real trademark/domain check before launching a product.

---

## 2. Data and API Feasibility

### 2.1 Open-Meteo (verified December 2026)

| API | Endpoint and key parameters | Free rules |
|---|---|---|
| Geocoding | `GET https://geocoding-api.open-meteo.com/v1/search?name=<city>&count=1&language=en&format=json` | Same terms as weather APIs |
| Daily forecast | `GET https://api.open-meteo.com/v1/forecast?latitude=&longitude=&daily=weather_code,temperature_2m_max,precipitation_probability_max&forecast_days=7&timezone=auto` | Keyless, CORS `*`, approx. 10,000 calls/day, 5,000/hour, 600/minute |
| Air quality | `GET https://air-quality-api.open-meteo.com/v1/air-quality?latitude=&longitude=&hourly=us_aqi&current=us_aqi&forecast_days=7&timezone=auto` | Same |

- Sources: [Geocoding docs](https://open-meteo.com/en/docs/geocoding-api), [Forecast docs](https://open-meteo.com/en/docs), [Air quality docs](https://open-meteo.com/en/docs/air-quality-api), [GitHub README](https://github.com/open-meteo/open-meteo/blob/main/README.md), [Terms](https://open-meteo.com/en/terms), [Licence](https://open-meteo.com/en/licence), [cors.dev weather test](http://cors.dev/guides/free-weather-api), [cors.dev AQI test](https://cors.dev/guides/free-air-quality-api).
- **Timezone:** `timezone=auto` works; set it explicitly when `daily` is requested.
- **Air quality resolution:** CAMS-based grid, 11 km over Europe and 45 km globally. It is **not street-level**. Do not present AQI as "the air on your street".
- **Licence:** data is CC BY 4.0. Show the attribution link next to displayed data: `<a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>`. The hosted free API is **non-commercial only**; an ad-supported or paid product needs a key on `customer-api.open-meteo.com`.
- **Rate limit sharing:** limits are per IP and per application. At a large venue, many judges behind one NAT IP could share an IP allowance. 300 teams × 4 calls is still far below 10,000/day.

### 2.2 Emission factors (DESNZ/DEFRA 2026, total direct CO₂e)

Sources: [2026 publication](https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2026), [methodology report](https://assets.publishing.service.gov.uk/media/6a2940543b15d05a7ce3202e/2026-GHG-conversion-factors-methodology-report.pdf), [Bus & Coach tables](https://www.busandcoach.travel/en/green), [GreenCalculus transcription](https://greencalculus.com/data/defra-emission-factors/).

| Mode | kg CO₂e per passenger-km | How to use it |
|---|---:|---|
| Petrol car, driver alone | 0.16152 | Solo cab/car baseline; per vehicle-km = per passenger-km |
| Carpool | 0.16152 ÷ occupants | 2 riders = 0.08076; 3 = 0.05384; 4 = 0.04038 |
| Average local bus | 0.10151 | Already per passenger-km; **do not divide again** |
| London Underground | 0.01549 | Electric metro proxy |
| Light rail and tram | 0.02121 | Urban rail proxy |
| National rail | 0.03092 | Mainline rail proxy |
| Walking / cycling | 0 | Direct operational emissions |
| Cycling (lifecycle, optional) | 0.016–0.050 | Consumption-based estimate ([Our World in Data](https://ourworldindata.org/travel-carbon-footprint)) |

**Caveats to show on screen:**
- These are **UK fleet and electricity-mix proxies**, not India-specific values. The metro factor likely understates an Indian metro because the grid is more carbon-intensive ([CEA grid factor FY 2025-26: 0.675 kg CO₂/kWh](https://cea.nic.in/wp-content/uploads/baseline/2026/09/User_Guide__Version_22.0.pdf)).
- The India GHG Program 2015 paper gives 0.01516 kg CO₂/passenger-km for intracity buses ([WRI India](https://shaktifoundation.in/wp-content/uploads/2017/06/WRI-2015-India-Specific-Road-Transport-Emission-Factors.pdf)). It is old and CO₂-only; label it as an optional alternative, not the default.
- **Average vs marginal factors:** using average factors overstates (or understates) mode-shift benefits. Bigazzi (2019) finds transit marginal factors about 50% lower than average in urban travel ([Applied Energy](https://www.sciencedirect.com/science/article/pii/S030626191930580X); see also [Sustainability review](https://www.mdpi.com/2071-1050/14/17/10652)). For a hackathon, state the assumption plainly: "Average factors used for comparison; marginal transit savings may be larger."

### 2.3 Indian fares and speeds (use in preset corridors)

**Delhi (verified official):**
- Auto: ₹30 first 1.5 km + ₹11/km. AC taxi: ₹40 first 1 km + ₹20/km ([Delhi Transport Department](https://transport.delhi.gov.in/transport/fare-chargeable-operators-auto-rickshaw-and-taxi-black-yellow-top-national-capital), [tariff PDF](https://transport.delhi.gov.in/sites/default/files/Transport/circulars-orders/output.pdf)).
- Ordinary bus: ₹5 up to 4 km, ₹10 for 4–10 km, ₹15 above 10 km. AC bus: ₹10/15/20/25 by slabs ([Delhi Tourism](https://delhitourism.gov.in/transport/city_bus.html)).
- Metro weekday slabs: 0–2 km ₹11; 2–5 ₹21; 5–12 ₹32; 12–21 ₹43; 21–32 ₹54; >32 ₹64 ([DMRC](https://www.delhimetrorail.com/fare)).

**Mumbai (secondary source, September 2026):** auto ₹27 first 1.5 km + ₹18.22/km; taxi ₹33 first 1.5 km + ₹21.90/km ([Indian Express](https://indianexpress.com/article/cities/mumbai/auto-taxi-tariff-card-maharashtra-fare-hike-minimum-rates-september-1-10857022)). Official card was not retrieved.

**Petrol:** Delhi ₹102.12/L on 16 Dec 2026 ([PPAC](https://ppac.gov.in/uploads/page-images/1797399962_PP_9_a_DailyPriceMSHSD_Metro_16.12.2026.pdf)). With 15 km/L and 2 riders: about ₹3.40 per passenger-km, fuel only.

**Peak road speeds (WRI India, reported 2026):** Delhi 19 km/h, Mumbai 15, Bengaluru 13, Kolkata 11, Hyderabad 15 ([Hindustan Times](https://www.hindustantimes.com/ht-explainers/delhi-traffic-mumbai-bengaluru-chennai-kolkata-indian-cities-rush-hour-roads-network-wri-india-report-101786883508748.html)).
**Metro:** line-haul about 35 km/h; access/egress overhead about 16 min; median station access 10 min in Delhi and Bengaluru ([IIT Delhi white paper](https://tripc.iitd.ac.in/assets/publication/Urban-Transport-Project-White-Paper.pdf), [WRI India metro access](https://wri-india.org/sites/default/files/Improving%20metro%20access%20in%20India_%20Working%20Paper.pdf)).

**Unverified:** app-cab (Ola/Uber/Rapido) per-km rates are dynamic and not regulated. Use a clear stated assumption, for example ₹22/km sedan equivalent, and label it as an estimate.

---

## 3. Scientific Soundness

### 3.1 Weekly mode mixing is real behavior

- About **one in four commuters mixes driving alone with other modes in a typical week** ([Commute mode choice dynamics, EJTIR](https://journals.open.tudelft.nl/ejtir/article/view/3167)). Another study finds about one in five varies commute mode across a week ([Heinen & Chatterjee](https://eprints.whiterose.ac.uk/id/eprint/92397/1/The%20same%20mode%20again.pdf)).
- Multi-day mode choice correlation exists, and **one week is an appropriate panel length** for mode-choice modeling ([Transportation Research A](https://www.sciencedirect.com/science/article/pii/S0965856416304116)).

**Use in pitch:** "A weekly plan is not a gimmick. About 1 in 4 commuters already mix modes each week. We just compute the best mix."

### 3.2 Closest academic and research work

- **MBCOS (2021):** Pareto-optimal commute plans across drive, carpool, transit, bike, walk, minimizing GHG/air pollution social cost and time. A 47-employee pilot reported up to 23.4% emission reduction ([MBCOS](https://rosap.ntl.bts.gov/view/dot/56633/dot_56633_DS1.pdf)). CommuteMix is the **student/consumer, live-weather/AQI, 5-day version**.
- "Portfolio" is an existing transport term (route-choice portfolio theory), so use the word with care ([route portfolio paper](https://www.sciencedirect.com/science/article/pii/S0968090X13000545)). A true portfolio model would carry uncertainty and correlations; ours is a deterministic weekly schedule.
- The time-vs-emissions conflict is well established; the fastest option is not always the lowest-emission option ([TR-D 2014](https://www.sciencedirect.com/science/article/abs/pii/S1361920914001023)).

### 3.3 Thresholds are defaults, not official limits

| Rule | Evidence | Recommended handling |
|---|---|---|
| Rain blocks walking/cycling | No official probability limit exists for active travel. Perceived action thresholds average about 53–58% probability of rain ([Morss et al.](https://rmets.onlinelibrary.wiley.com/doi/10.1002/met.196)) | Default 50%, user-adjustable, label "design rule" |
| AQI ≥ 150 blocks cycling | EPA: 101–150 sensitive groups reduce prolonged/heavy exertion; 151–200 sensitive groups avoid; 201–300 everyone avoids prolonged/heavy ([AirNow](https://www.airnow.gov/aqi/aqi-basics/), [activity guidance](https://www.airnow.gov/aqi/aqi-basics/using-air-quality-index/)) | Default 150 for vigorous cycling; make it adjustable; walking may use 200 |
| Heat ≥ 38°C blocks active | NWS heat index danger starts at 103°F (39.4°C); no CDC limit for walking/cycling ([NWS Heat Tools 2026](https://www.weather.gov/media/safety/Heat-Tools-2026.pdf), [CDC](https://www.cdc.gov/heat-health/risk-factors/heat-and-athletes.html)) | Label "heat caution rule"; adjustable |
| Rain and pollution change mode choice | Rainy days: +1.42pp car, −0.49pp walking ([Belloc 2025](https://onlinelibrary.wiley.com/doi/full/10.1111/jors.12764)). Pollution information in a Zhengzhou experiment: active commuting −8.4pp, car +14.7pp ([ERL 2021](https://iopscience.iop.org/article/10.1088/1748-9326/abecfd)) | Behavior shifts are real. Pollution alerts can push people to cars, so when active is blocked the solver should pick metro/bus, not cab |

**Key design insight:** when weather or AQI blocks walking/cycling, minimizing CO₂ naturally picks metro or bus. That avoids the backfire effect seen in the pollution-information experiment.

### 3.4 Model limitations to disclose honestly

1. **Days are treated as independent.** Real mode choice is correlated across days.
2. **Perfect weekly foresight.** A weekly plan is chosen from the 7-day forecast; real users adapt daily.
3. **Average emission factors.** Mode-shift CO₂ savings are approximate; marginal factors are lower for transit.
4. **Regional AQI.** AQI is a daily/regional index, not near-road inhaled dose.
5. **Exact enumeration is trivial.** 5⁵ = 3,125 schedules, solved in about 1 ms. Do not call it "exponential"; call it **exact and exhaustive**, which guarantees the true best plan under the model.

These do not break the hackathon demo. They turn weak spots into evidence of mature thinking when a judge asks.

---

## 4. Hackathon Judging and Demo Reliability

### 4.1 Common rubric signals

- Frequently used criteria: **working demo, brief fit, technical quality, originality, impact, presentation** ([Devpost](https://info.devpost.com/blog/understanding-hackathon-submission-and-judging-criteria), [Onward Scout](https://onwardscout.com/blog/hackathons/how-are-hackathons-judged), [AngelHack](https://angelhack.com/blog/hackathon-judging-criteria)).
- Example weights: Neighborhood Hacks (community relevance 25, impact 20, technical 20, creativity 15, presentation 10, accessibility 10) ([rubric](https://neighborhoodhacks.org/judging)); Cosmo Hacks equal 20s across five criteria ([rubric](https://www.cosmohacks.com/judging.html)).
- Accessibility is its own scored line at some events. Check contrast (WCAG AA 4.5:1 for normal text), keyboard use, and labels ([WCAG 2.2](https://www.w3.org/TR/WCAG22/)).
- **AI requirement risk:** some 2026 events award points for AI use (HAI 20 points, ITKAN 25%). This event's problem statement does not state an AI requirement, and all topics use the same rubric. **Check the official event rubric before the event.** If AI is scored, add one honest AI feature only where it does real work; otherwise stay deterministic.
- Deterministic projects can win when AI is not mandated ([UQCS Showcase](https://uqcs.org/showcase)).

### 4.2 Demo resilience checklist

| Risk | Mitigation |
|---|---|
| Venue Wi-Fi or Open-Meteo outage | 6–8 s timeout with abort; sample-week fallback; **visible** "Live / Sample" badge with timestamp; core solver runs locally so 99% of the app works offline |
| Silent fake data | Never swap live data silently. Judges punish fake data ([rehearsal guidance](https://stavleak.hashnode.dev/how-to-rehearse-a-hackathon-demo-without-internet-access)) |
| First-load stall | Static site on Vercel/Netlify; pre-warm URL before judging |
| Last-minute push breaks demo | Freeze deploy 1 hour before judging; record a 60 s backup video ([AWS Builder Center](https://builder.aws.com/content/3LaPI5SJzOw6kOXlLV7FnAVmENU/make-your-hackathon-demo-look-production-ready-custom-domains-https-and-safe-deploys-on-aws)) |
| Scope creep | Freeze features at hour 18–20; one primary flow, one stress-test flow ([Rise In](https://www.risein.com/guide/hackathon-demo-day)) |
| Projector contrast or small text | High-contrast light theme; large tabular numbers; test on phone |
| Venue rate limit | Client-side calls hit per-user IPs; still low versus 10k/day |

### 4.3 Hosting limits

- **Vercel Hobby:** non-commercial, personal use only; 100 GB transfer/month, 1M edge requests ([Vercel Hobby](https://vercel.com/docs/plans/hobby)). Fine for a student demo; not for a commercial launch.
- **Netlify Free:** plan terms differ by account age; public blog says 100 GB bandwidth, current credit docs imply about 15 GB on newer accounts ([Netlify credit plans](https://docs.netlify.com/manage/accounts-and-billing/billing-for-credit-based-plans/credit-based-pricing-plans), [Netlify blog](https://www.netlify.com/blog/introducing-netlify-free-plan)). A static Vite bundle is far below either limit.

---

## 5. Key Takeaways: Seven Corrections Before Building

1. **Use DEFRA 2026 factors:** petrol car 0.16152 kg/passenger-km; carpool divided by occupants (2.0 default); average local bus 0.10151 (do not divide again); metro 0.01549–0.02121; walking/cycling 0. Label them as UK proxies in the math drawer.
2. **Use verified Indian inputs:** Delhi fare slabs (auto, taxi, bus, metro), WRI peak speeds per city (Delhi 19, Mumbai 15, Bengaluru 13 km/h), metro line-haul 35 km/h plus 10–16 min station access. Label app-cab rates as an assumption.
3. **Make thresholds adjustable design rules, not safety facts:** rain 50%, AQI 150 (cycling) with a 200 walking tier, heat 38°C. Add a footnote with the EPA/NWS basis.
4. **Blocked active travel must fall back to metro or bus, never cab.** The CO₂-minimizing objective does this; state it as a deliberate design choice and cite the pollution-backfire evidence.
5. **Show data honesty:** badge "Live forecast" or "Sample data (offline)" with a timestamp, plus the Open-Meteo CC BY link next to displayed data. Never silently fake live data.
6. **Pitch the integration, not a new theory:** "MBCOS (2021) proved Pareto commute plans for employers. CommuteMix brings that to a student's phone: live weather, live AQI, crunch days, no login, no key."
7. **Check the event rubric for AI points.** If AI is required or scored, add one honest AI layer; if not, win on determinism, explainability, accessibility, and reliability.

### Final positioning sentence

> Every commute app plans one trip. CommuteMix plans the whole week: five days, five modes, 3,125 schedules checked exactly, using live rain, live AQI, and your crunch days, and shows the greenest week that fits your budget and time.

---

## 6. Open Questions / Not Verified

- No formal trademark or domain search for CommuteMix.
- Official event rubric for this hackathon (AI weighting, accessibility weighting, presentation limits) was not available in the problem statement.
- Current official fare charts for Bengaluru, Chennai, Hyderabad, Kolkata, and Pune.
- Current India-specific official per-passenger CO₂e factors for metro and bus; DEFRA proxies used.
- Exact official Netlify free-plan allowance for the user's future account.
- No peer-reviewed validation of CommuteMix itself; validity rests on MBCOS and travel-behavior literature.

---

## 7. Methodology

- Multi-source search across web, Devpost, GitHub, Product Hunt, App Store, and academic indexes.
- Four parallel research agents:
  - Competition and name scan
  - Open-Meteo APIs, emission factors, Indian fares and speeds
  - Science: multi-day mode choice, weather/AQI thresholds, emission-factor critique
  - Hackathon judging rubrics, demo risk, hosting limits
- Deep-read anchors: Open-Meteo docs and terms, DEFRA 2026 methodology, MBCOS report, EPA/NWS guidance, WRI India traffic and metro-access papers, Delhi official tariff pages, 2026 hackathon rubrics.
- Every claim is cited inline. Where only one source supports a claim, it is flagged or treated as unverified.

### Selected sources

1. [MBCOS report (2021)](https://rosap.ntl.bts.gov/view/dot/56633/dot_56633_DS1.pdf) — closest research analogue, Pareto commute plans
2. [Commutrics platform](https://commutrics.com/platform) — weekly commute planner with tracking and rewards
3. [Commute Flow (Product Hunt)](https://www.producthunt.com/products/commute-flow) — weekly traffic forecast and office-day choice
4. [Reroute / FluxRoute (Devpost)](https://devpost.com/software/fluxroute) — single-trip weather-stress route picker
5. [Eco Maps (Devpost)](https://devpost.com/software/eco-maps-climate-aware-smart-navigation) — AQI/weather-aware navigation concept
6. [Open-Meteo README](https://github.com/open-meteo/open-meteo/blob/main/README.md) — keyless, CORS, non-commercial terms
7. [Open-Meteo Forecast docs](https://open-meteo.com/en/docs) — daily parameters and forecast_days
8. [Open-Meteo Air Quality docs](https://open-meteo.com/en/docs/air-quality-api) — US AQI and forecast days
9. [Open-Meteo licence](https://open-meteo.com/en/licence) — CC BY 4.0 attribution
10. [DEFRA 2026 conversion factors](https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2026) — official 2026 set
11. [DEFRA 2026 methodology](https://assets.publishing.service.gov.uk/media/6a2940543b15d05a7ce3202e/2026-GHG-conversion-factors-methodology-report.pdf) — bus and car occupancy basis
12. [Bigazzi (2019), Applied Energy](https://www.sciencedirect.com/science/article/pii/S030626191930580X) — average vs marginal emission factors
13. [Delhi Transport Department fares](https://transport.delhi.gov.in/transport/fare-chargeable-operators-auto-rickshaw-and-taxi-black-yellow-top-national-capital) — auto and taxi rates
14. [DMRC fare table](https://www.delhimetrorail.com/fare) — Delhi metro slabs
15. [Hindustan Times / WRI India (2026)](https://www.hindustantimes.com/ht-explainers/delhi-traffic-mumbai-bengaluru-chennai-kolkata-indian-cities-rush-hour-roads-network-wri-india-report-101786883508748.html) — peak road speeds
16. [WRI India metro access](https://wri-india.org/sites/default/files/Improving%20metro%20access%20in%20India_%20Working%20Paper.pdf) — station access time
17. [EJTR commute mode choice dynamics](https://journals.open.tudelft.nl/ejtir/article/view/3167) — 1 in 4 commuters mix modes
18. [Transportation Research A multi-day mode choice](https://www.sciencedirect.com/science/article/pii/S0965856416304116) — weekly panel suitability
19. [AirNow AQI basics](https://www.airnow.gov/aqi/aqi-basics/) — US AQI categories and active-travel guidance
20. [NWS Heat Tools 2026](https://www.weather.gov/media/safety/Heat-Tools-2026.pdf) — heat risk and activity caveats
21. [Belloc (2025), Journal of Regional Science](https://onlinelibrary.wiley.com/doi/full/10.1111/jors.12764) — rain and heat shift commuters to cars
22. [Environmental Research Letters (2021)](https://iopscience.iop.org/article/10.1088/1748-9326/abecfd) — pollution information can increase car use
23. [Devpost judging guide](https://info.devpost.com/blog/understanding-hackathon-submission-and-judging-criteria) — common criteria
24. [Neighborhood Hacks 2026 rubric](https://neighborhoodhacks.org/judging) — accessibility-weighted example
25. [Vercel Hobby limits](https://vercel.com/docs/plans/hobby) — free hosting limits
26. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) — accessibility contrast requirements
