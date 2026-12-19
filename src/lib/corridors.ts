import type { Corridor, GeoPlace } from './types';

export const CUSTOM_ONE_WAY_KM = 12;
export const CUSTOM_ROAD_SPEED_KMH = 18;

export const CORRIDORS: readonly Corridor[] = [
  {
    id: 'delhi-cp-noida',
    city: 'Delhi NCR',
    name: 'Connaught Place ↔ Noida Sec 62',
    oneWayKm: 14,
    latitude: 28.6315,
    longitude: 77.2167,
    roadSpeedKmh: 19,
  },
  {
    id: 'mumbai-andheri-bkc',
    city: 'Mumbai',
    name: 'Andheri ↔ BKC',
    oneWayKm: 9,
    latitude: 19.1136,
    longitude: 72.8697,
    roadSpeedKmh: 15,
  },
  {
    id: 'bengaluru-whitefield',
    city: 'Bengaluru',
    name: 'Whitefield ↔ MG Road',
    oneWayKm: 12,
    latitude: 12.9716,
    longitude: 77.5946,
    roadSpeedKmh: 13,
  },
];

export function customCorridor(place: GeoPlace): Corridor {
  const label = place.admin1
    ? `${place.name}, ${place.admin1} — 12 km default`
    : `${place.name} — 12 km default`;
  return {
    id: 'custom',
    city: place.name,
    name: label,
    oneWayKm: CUSTOM_ONE_WAY_KM,
    latitude: place.latitude,
    longitude: place.longitude,
    roadSpeedKmh: CUSTOM_ROAD_SPEED_KMH,
  };
}
