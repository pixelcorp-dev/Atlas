# System Design & Implementation Guide: Pollution-Aware Active Navigation (Web App)

## 1. System Overview & Architecture
The goal of pollution-aware active navigation (walking and cycling) is to minimize a user's **cumulative inhaled pollutant dose** without imposing unreasonable detours. Unlike vehicles, pedestrians and cyclists breathe **2x to 5x more air per minute** and can freely utilize low-traffic greenways, parks, and residential streets.

### High-Level Data Flow
1. **Environmental Ingestion Worker (Async / Cron):** Fetches real-time air quality (PM2.5, NO2, O3) and weather (wind speed/direction) every 15–30 minutes.
2. **Spatial Enrichment Engine:** Interpolates sparse sensor readings onto a street network graph and applies **micro-environment multipliers** based on road classification, tree canopy, and slope.
3. **Multi-Criteria Routing API (FastAPI / Valhalla):** Computes three candidate paths (`Fastest`, `Balanced`, `Cleanest`) using a normalized cost function with a strict detour cap.
4. **Interactive Map Frontend (MapLibre GL JS):** Renders color-coded route geometries, pollution heatmaps, and clear health/time trade-off metrics.

---

## 2. Data Ingestion & Spatial Modeling

### A. Data Sources
* **Air Quality Feeds:** OpenAQ API, AQICN, or Google Maps Air Quality API for station-level PM2.5 and NO2.
* **Street & Land-Use Graph:** OpenStreetMap (OSM) filtered for `walk` and `bike` networks (`cycleway`, `footway`, `path`, `residential`, `tertiary`, `primary`).
* **Elevation / DEM:** SRTM or Open-Elevation data to calculate road grade (`slope %`), which directly impacts cyclist breathing rates.

### B. Micro-Environment Adjustment (Crucial for Active Modes)
City-wide AQI monitors sit kilometers apart and miss hyper-local tailpipe exhaust. Apply a road-type multiplier ($M_{\text{road}}$) to the interpolated ambient concentration ($C_{\text{ambient}}$) for every graph edge $e$:

| OSM `highway` / Tag | Multiplier ($M_{\text{road}}$) | Rationale |
| :--- | :--- | :--- |
| `trunk` / `primary` | `1.45` | Heavy motor traffic, canyon effect, high NO2/BC |
| `secondary` | `1.20` | Moderate traffic flow |
| `tertiary` / `unclassified` | `1.00` | Baseline urban ambient level |
| `residential` / `living_street` | `0.80` | Low vehicle volume, dispersed emissions |
| `cycleway` / `footway` / `park` | `0.65` | Separated from tailpipes, vegetative filtering |

---

## 3. Mathematical Exposure & Routing Model

### Step 1: Segment Inhaled Dose ($\text{Dose}_e$)
Rather than summing raw AQI numbers, calculate physical exposure across each street segment $e$:

$$\text{Dose}_e = C_{\text{ambient}, e} \times M_{\text{road}, e} \times V_{\text{mode}}(\text{grade}_e) \times t_e$$

* $C_{\text{ambient}, e}$: Interpolated pollutant concentration (ug/m3) via Inverse Distance Weighting (IDW).
* $V_{\text{mode}}(\text{grade}_e)$: Minute ventilation rate (m3/min):
  * **Walking:** ~0.015 m3/min (scales slightly uphill).
  * **Cycling:** ~0.035 m3/min flat, scaling up to 0.060 m3/min when $\text{grade}_e > 3\%$.
* $t_e$: Segment travel time in minutes.

### Step 2: Normalized Edge Cost Function
To run standard shortest-path algorithms (Dijkstra / A*), combine time and dose into a single scalar weight using a preference parameter $\alpha \in [0, 1]$:

$$\text{Cost}_e(\alpha) = (1 - \alpha) \cdot \left(\frac{t_e}{T_{\text{fast}}}\right) + \alpha \cdot \left(\frac{\text{Dose}_e}{D_{\text{fast}}}\right)$$

* $\alpha = 0.0 \rightarrow$ **Fastest Route** (Baseline $T_{\text{fast}}$, $D_{\text{fast}}$)
* $\alpha = 0.5 \rightarrow$ **Balanced Route**
* $\alpha = 0.85 \rightarrow$ **Cleanest Route** *(capped so total time never exceeds $1.25 \times T_{\text{fast}}$)*

---

## 4. Backend Reference Implementation (Python + FastAPI + OSMnx)

```python
from fastapi import FastAPI
from pydantic import BaseModel
import osmnx as ox
import networkx as nx
import numpy as np

app = FastAPI(title="CleanRoute Active Navigation API")

# Load graph once at startup (cached locally as GraphML in production)
G = ox.graph_from_place("Your City, Country", network_type="bike")
G = ox.add_edge_speeds(G)
G = ox.add_edge_travel_times(G)

ROAD_MULTIPLIERS = {
    "primary": 1.45, "trunk": 1.45,
    "secondary": 1.20,
    "tertiary": 1.00,
    "residential": 0.80,
    "cycleway": 0.65, "footway": 0.65, "path": 0.65
}

def interpolate_idw(edge_data, sensor_points, power=2):
    # Placeholder for Inverse Distance Weighting interpolation
    return 35.0

def update_graph_pollution(graph, sensor_points):
    """Assigns interpolated PM2.5 and inhaled dose to every edge."""
    for u, v, k, data in graph.edges(keys=True, data=True):
        # 1. Interpolate ambient PM2.5 at edge midpoint
        ambient_pm25 = interpolate_idw(data, sensor_points)
        
        # 2. Apply road-type multiplier
        hw = data.get("highway", "tertiary")
        if isinstance(hw, list):
            hw = hw[0]
        mult = ROAD_MULTIPLIERS.get(hw, 1.0)
        
        # 3. Compute inhaled dose (ug) assuming cycling ventilation 0.035 m3/min
        time_min = data.get("travel_time", 1.0) / 60.0
        dose_ug = ambient_pm25 * mult * 0.035 * time_min
        
        data["pm25_effective"] = ambient_pm25 * mult
        data["inhaled_dose"] = dose_ug

class RouteRequest(BaseModel):
    origin: tuple[float, float]      # (lat, lon)
    destination: tuple[float, float] # (lat, lon)
    mode: str = "cycling"            # "walking" | "cycling"

@app.post("/api/v1/routes")
def get_clean_routes(req: RouteRequest):
    orig_node = ox.nearest_nodes(G, req.origin[1], req.origin[0])
    dest_node = ox.nearest_nodes(G, req.destination[1], req.destination[0])

    # Baseline fastest path
    fast_path = nx.shortest_path(G, orig_node, dest_node, weight="travel_time")
    t_fast = sum(G.edges[u, v, 0]["travel_time"] for u, v in zip(fast_path[:-1], fast_path[1:]))
    d_fast = sum(G.edges[u, v, 0]["inhaled_dose"] for u, v in zip(fast_path[:-1], fast_path[1:]))

    profiles = {"fastest": 0.0, "balanced": 0.5, "cleanest": 0.85}
    results = {}

    for name, alpha in profiles.items():
        def custom_weight(u, v, d):
            edge = d[0]
            return (1 - alpha) * (edge["travel_time"] / t_fast) + alpha * (edge["inhaled_dose"] / max(d_fast, 1e-6))

        path = nx.shortest_path(G, orig_node, dest_node, weight=custom_weight)
        coords = [[G.nodes[n]["x"], G.nodes[n]["y"]] for n in path]
        total_time = sum(G.edges[u, v, 0]["travel_time"] for u, v in zip(path[:-1], path[1:]))
        total_dose = sum(G.edges[u, v, 0]["inhaled_dose"] for u, v in zip(path[:-1], path[1:]))

        results[name] = {
            "geometry": {"type": "LineString", "coordinates": coords},
            "duration_min": round(total_time / 60, 1),
            "inhaled_dose_ug": round(total_dose, 2),
            "dose_reduction_pct": round((1 - total_dose / d_fast) * 100, 1)
        }

    return {"routes": results}
```

---

## 5. Frontend Architecture (MapLibre GL JS)

### Visual Layers & UX Design
1. **Base Map:** Muted monochrome vector tiles (e.g., Carto Positron or Protomaps) so colored route lines and pollution overlays remain readable.
2. **Pollution Overlay Layer (`heatmap` / `line`):**
   * Render high-pollution arterial corridors in translucent amber/red (`opacity: 0.35`) so users intuitively see *why* the route detours around a main road.
3. **Candidate Route Layers (`GeoJSON`):**
   * `cleanest`: Emerald Green (`#10B981`, width `6px`)
   * `balanced`: Sky Blue (`#3B82F6`, width `5px`)
   * `fastest`: Slate Gray (`#64748B`, dashed, width `4px`)
4. **Comparison Drawer / Cards:**
   * Display clear comparative badges: **`+3 min | -32% Inhaled PM2.5`**
   * Include a **Data Confidence Indicator** (e.g., *"High confidence: 4 nearby sensors updated 10m ago"* vs. *"Estimated via road-type model"*).

---

## 6. Production Scaling & Edge Cases
* **Graph Contraction & Speed:** Pure NetworkX works well for single-city graphs (<150k edges). For multi-city or country-scale deployment, migrate routing to **Valhalla** (using custom dynamic costing) or **RoutingKit** with periodic edge-weight reloads.
* **Sensor Outage Guardrails:** Discard readings older than 90 minutes or values exceeding physical bounds (e.g., PM2.5 > 1000 ug/m3 due to sensor condensation). Fall back smoothly to road-type multipliers when live sensor density is low.
* **Detour Sanity Cap:** Enforce a hard threshold where if `cleanest_duration > 1.25 * fastest_duration` and dose savings are `< 10%`, suppress the detour and recommend the balanced/fastest route instead.
