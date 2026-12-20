import type { LatLng } from '../types';

export const ROAD_MULTIPLIERS: Record<string, number> = {
  trunk: 1.45,
  primary: 1.45,
  secondary: 1.2,
  tertiary: 1,
  unclassified: 1,
  residential: 0.8,
  living_street: 0.8,
  cycleway: 0.65,
  footway: 0.65,
  path: 0.65,
  park: 0.65,
};

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const DEFAULT_TIMEOUT_MS = 9000;

export function roadMultiplier(highway: string | null): number {
  if (!highway) return 1;
  return ROAD_MULTIPLIERS[highway.toLowerCase()] ?? 1;
}

interface OverpassWay {
  type?: string;
  tags?: { highway?: string };
  geometry?: { lat?: number; lon?: number }[];
}

interface OverpassPayload {
  elements?: OverpassWay[];
}

function haversineMeters(a: LatLng, b: { lat: number; lon: number }): number {
  const R = 6371000;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(b.lat - a.latitude);
  const dLon = toRad(b.lon - a.longitude);
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export function parseRoadMultipliers(points: LatLng[], payload: unknown): number[] {
  const elements = (payload as OverpassPayload)?.elements ?? [];
  const ways = elements
    .filter((way) => way.tags?.highway && Array.isArray(way.geometry))
    .map((way) => ({
      highway: way.tags!.highway!,
      nodes: (way.geometry ?? []).filter(
        (node): node is { lat: number; lon: number } =>
          Number.isFinite(node.lat) && Number.isFinite(node.lon),
      ),
    }))
    .filter((way) => way.nodes.length > 0);

  return points.map((point) => {
    let bestDistance = Infinity;
    let bestHighway: string | null = null;
    for (const way of ways) {
      for (const node of way.nodes) {
        const distance = haversineMeters(point, node);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestHighway = way.highway;
        }
      }
    }
    return roadMultiplier(bestHighway);
  });
}

export async function fetchRoadMultipliers(
  points: LatLng[],
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<{ multipliers: number[]; available: boolean }> {
  if (points.length === 0) return { multipliers: [], available: true };
  const query =
    '[out:json][timeout:10];(' +
    points
      .map((point) => `way(around:25,${point.latitude},${point.longitude})["highway"];`)
      .join('') +
    ');out tags geom;';

  for (const endpoint of ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const payload = await res.json();
      return { multipliers: parseRoadMultipliers(points, payload), available: true };
    } catch {
      // try the next endpoint
    } finally {
      clearTimeout(timer);
    }
  }
  return { multipliers: points.map(() => 1), available: false };
}
