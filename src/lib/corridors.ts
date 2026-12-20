import type { Corridor, GeoPlace } from './types';

export const CORRIDORS: readonly Corridor[] = [
  {
    id: 'delhi-cp-noida',
    city: 'Delhi NCR',
    name: 'Connaught Place ↔ Noida Sec 62',
    latitude: 28.6315,
    longitude: 77.2167,
    fareCity: 'delhi',
  },
  {
    id: 'mumbai-andheri-bkc',
    city: 'Mumbai',
    name: 'Andheri ↔ BKC',
    latitude: 19.1136,
    longitude: 72.8697,
    fareCity: 'mumbai',
  },
  {
    id: 'bengaluru-whitefield',
    city: 'Bengaluru',
    name: 'Whitefield ↔ MG Road',
    latitude: 12.9716,
    longitude: 77.5946,
    fareCity: null,
  },
  {
    id: 'chennai-omr-tnagar',
    city: 'Chennai',
    name: 'T. Nagar ↔ OMR',
    latitude: 13.0827,
    longitude: 80.2707,
    fareCity: null,
  },
  {
    id: 'kolkata-saltlake-parkst',
    city: 'Kolkata',
    name: 'Salt Lake ↔ Park Street',
    latitude: 22.5726,
    longitude: 88.3639,
    fareCity: null,
  },
  {
    id: 'hyderabad-hitec-secunderabad',
    city: 'Hyderabad',
    name: 'HITEC City ↔ Secunderabad',
    latitude: 17.385,
    longitude: 78.4867,
    fareCity: null,
  },
  {
    id: 'ahmedabad-sg-highway',
    city: 'Ahmedabad',
    name: 'SG Highway ↔ Maninagar',
    latitude: 23.0225,
    longitude: 72.5714,
    fareCity: null,
  },
  {
    id: 'pune-hinjewadi-shivajinagar',
    city: 'Pune',
    name: 'Hinjewadi ↔ Shivajinagar',
    latitude: 18.5204,
    longitude: 73.8567,
    fareCity: null,
  },
  {
    id: 'jaipur-mansarovar-miroad',
    city: 'Jaipur',
    name: 'Mansarovar ↔ MI Road',
    latitude: 26.9124,
    longitude: 75.7873,
    fareCity: null,
  },
];

export function customCorridor(place: GeoPlace): Corridor {
  return {
    id: 'custom',
    city: place.name,
    name: place.admin1 ? `${place.name}, ${place.admin1}` : place.name,
    latitude: place.latitude,
    longitude: place.longitude,
    fareCity: null,
  };
}
