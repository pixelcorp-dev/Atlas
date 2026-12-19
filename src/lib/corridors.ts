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
  {
    id: 'chennai-omr-tnagar',
    city: 'Chennai',
    name: 'T. Nagar ↔ OMR',
    oneWayKm: 15,
    latitude: 13.0827,
    longitude: 80.2707,
    roadSpeedKmh: 17,
  },
  {
    id: 'kolkata-saltlake-parkst',
    city: 'Kolkata',
    name: 'Salt Lake ↔ Park Street',
    oneWayKm: 12,
    latitude: 22.5726,
    longitude: 88.3639,
    roadSpeedKmh: 14,
  },
  {
    id: 'hyderabad-hitec-secunderabad',
    city: 'Hyderabad',
    name: 'HITEC City ↔ Secunderabad',
    oneWayKm: 16,
    latitude: 17.385,
    longitude: 78.4867,
    roadSpeedKmh: 18,
  },
  {
    id: 'ahmedabad-sg-highway',
    city: 'Ahmedabad',
    name: 'SG Highway ↔ Maninagar',
    oneWayKm: 13,
    latitude: 23.0225,
    longitude: 72.5714,
    roadSpeedKmh: 16,
  },
  {
    id: 'pune-hinjewadi-shivajinagar',
    city: 'Pune',
    name: 'Hinjewadi ↔ Shivajinagar',
    oneWayKm: 14,
    latitude: 18.5204,
    longitude: 73.8567,
    roadSpeedKmh: 15,
  },
  {
    id: 'jaipur-mansarovar-miroad',
    city: 'Jaipur',
    name: 'Mansarovar ↔ MI Road',
    oneWayKm: 11,
    latitude: 26.9124,
    longitude: 75.7873,
    roadSpeedKmh: 17,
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
