import { cpcbAqiFromPollutants } from './weather';
import type { LatLng } from './types';

export const AQI_GRID_SIDE = 4;
const DEFAULT_TIMEOUT_MS = 8000;

export interface AqiCell {
  latitude: number;
  longitude: number;
  south: number;
  west: number;
  north: number;
  east: number;
  aqi: number | null;
  pm25: number | null;
}

function boundsFor(
  origin: LatLng,
  destination: LatLng | null,
): { south: number; north: number; west: number; east: number } {
  const lats = [origin.latitude, ...(destination ? [destination.latitude] : [])];
  const lngs = [origin.longitude, ...(destination ? [destination.longitude] : [])];
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latPad = Math.max((maxLat - minLat) * 0.2, 0.05);
  const lngPad = Math.max((maxLng - minLng) * 0.2, 0.05);
  return {
    south: minLat - latPad,
    north: maxLat + latPad,
    west: minLng - lngPad,
    east: maxLng + lngPad,
  };
}

export function buildAqiGrid(
  origin: LatLng,
  destination: LatLng | null,
  side: number = AQI_GRID_SIDE,
): AqiCell[] {
  const size = Math.max(1, Math.trunc(side));
  const { south, north, west, east } = boundsFor(origin, destination);
  const cellHeight = (north - south) / size;
  const cellWidth = (east - west) / size;
  const cells: AqiCell[] = [];
  for (let row = 0; row < size; row++) {
    const cellSouth = south + row * cellHeight;
    const cellNorth = cellSouth + cellHeight;
    for (let col = 0; col < size; col++) {
      const cellWest = west + col * cellWidth;
      const cellEast = cellWest + cellWidth;
      cells.push({
        latitude: (cellSouth + cellNorth) / 2,
        longitude: (cellWest + cellEast) / 2,
        south: cellSouth,
        west: cellWest,
        north: cellNorth,
        east: cellEast,
        aqi: null,
        pm25: null,
      });
    }
  }
  return cells;
}

interface AqiGridItem {
  current?: {
    pm2_5?: number | null;
    pm10?: number | null;
    nitrogen_dioxide?: number | null;
    sulphur_dioxide?: number | null;
    carbon_monoxide?: number | null;
    ozone?: number | null;
  };
}

export function parseAqiGrid(cells: AqiCell[], payload: unknown): AqiCell[] {
  const items = Array.isArray(payload) ? (payload as AqiGridItem[]) : [];
  return cells.map((cell, index) => {
    const current = items[index]?.current;
    if (!current) return { ...cell, aqi: null, pm25: null };
    const pm25 =
      typeof current.pm2_5 === 'number' && Number.isFinite(current.pm2_5)
        ? current.pm2_5
        : null;
    const aqi = cpcbAqiFromPollutants({
      pm2_5: current.pm2_5,
      pm10: current.pm10,
      no2: current.nitrogen_dioxide,
      so2: current.sulphur_dioxide,
      co: current.carbon_monoxide != null ? current.carbon_monoxide / 1000 : null,
      o3: current.ozone,
    });
    return { ...cell, aqi, pm25 };
  });
}

export async function fetchAqiGrid(
  origin: LatLng,
  destination: LatLng | null,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<AqiCell[] | null> {
  const cells = buildAqiGrid(origin, destination);
  const url = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  url.searchParams.set('latitude', cells.map((cell) => cell.latitude.toFixed(4)).join(','));
  url.searchParams.set('longitude', cells.map((cell) => cell.longitude.toFixed(4)).join(','));
  url.searchParams.set(
    'current',
    'pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone',
  );
  url.searchParams.set('timezone', 'auto');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url.toString(), { signal: controller.signal });
    if (!res.ok) return null;
    const payload = await res.json();
    if (!Array.isArray(payload)) return null;
    return parseAqiGrid(cells, payload);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function pm25At(cells: readonly AqiCell[], point: LatLng): number | null {
  let best: AqiCell | null = null;
  let bestDistance = Infinity;
  for (const cell of cells) {
    if (cell.pm25 == null || !Number.isFinite(cell.pm25)) continue;
    const dLat = cell.latitude - point.latitude;
    const dLng = cell.longitude - point.longitude;
    const distance = dLat * dLat + dLng * dLng;
    if (distance < bestDistance) {
      best = cell;
      bestDistance = distance;
    }
  }
  return best ? best.pm25 : null;
}
