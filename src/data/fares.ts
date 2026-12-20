import type { FareCity } from '../lib/types';

export interface FareRuleBase {
  operator: string;
  sourceUrl: string;
  verifiedOn: string;
}

export interface Slab {
  maxKm: number;
  fare: number;
}

export interface BusFareRule extends FareRuleBase {
  slabs: Slab[];
  beyond?: { afterKm: number; baseFare: number; per5Km: number };
}

export interface MetroFareRule extends FareRuleBase {
  weekday: Slab[];
  sundayHoliday: Slab[];
}

export interface CabFareRule extends FareRuleBase {
  firstKm: number;
  firstFare: number;
  perKm: number;
}

export interface CityFares {
  city: FareCity;
  bus?: BusFareRule;
  metro?: MetroFareRule;
  cab?: CabFareRule;
}

const INF = Number.POSITIVE_INFINITY;

export const CITY_FARES: Record<FareCity, CityFares> = {
  delhi: {
    city: 'delhi',
    bus: {
      operator: 'DTC ordinary city bus',
      sourceUrl: 'https://www.delhitourism.gov.in/transport/city_bus.html',
      verifiedOn: '2026-12-20',
      slabs: [
        { maxKm: 4, fare: 5 },
        { maxKm: 10, fare: 10 },
        { maxKm: INF, fare: 15 },
      ],
    },
    metro: {
      operator: 'Delhi Metro (DMRC)',
      sourceUrl: 'https://new.delhimetrorail.com/en/fare',
      verifiedOn: '2026-12-20',
      weekday: [
        { maxKm: 2, fare: 10 },
        { maxKm: 5, fare: 20 },
        { maxKm: 12, fare: 30 },
        { maxKm: 21, fare: 40 },
        { maxKm: 32, fare: 50 },
        { maxKm: INF, fare: 60 },
      ],
      sundayHoliday: [
        { maxKm: 2, fare: 10 },
        { maxKm: 5, fare: 10 },
        { maxKm: 12, fare: 20 },
        { maxKm: 21, fare: 30 },
        { maxKm: 32, fare: 40 },
        { maxKm: INF, fare: 50 },
      ],
    },
    cab: {
      operator: 'Delhi AC taxi',
      sourceUrl:
        'https://transport.delhi.gov.in/sites/default/files/Transport/circulars-orders/output.pdf',
      verifiedOn: '2026-12-20',
      firstKm: 1,
      firstFare: 40,
      perKm: 20,
    },
  },
  mumbai: {
    city: 'mumbai',
    bus: {
      operator: 'BEST non-AC bus',
      sourceUrl:
        'https://www.hindustantimes.com/cities/mumbai-news/best-fares-hiked-from-today-to-generate-rs-590-crore-annually-101746731365981.html',
      verifiedOn: '2026-12-20',
      slabs: [
        { maxKm: 5, fare: 10 },
        { maxKm: 10, fare: 15 },
        { maxKm: 15, fare: 20 },
        { maxKm: 20, fare: 30 },
        { maxKm: 25, fare: 35 },
        { maxKm: 30, fare: 40 },
        { maxKm: 35, fare: 45 },
        { maxKm: 40, fare: 50 },
        { maxKm: 45, fare: 55 },
        { maxKm: 50, fare: 60 },
      ],
      beyond: { afterKm: 50, baseFare: 60, per5Km: 5 },
    },
    cab: {
      operator: 'Mumbai black-and-yellow taxi (non-AC)',
      sourceUrl:
        'https://transport.maharashtra.gov.in/Site/Upload/GR/Metered_Taxi_Tariff_Card.pdf',
      verifiedOn: '2026-12-20',
      firstKm: 1.5,
      firstFare: 33,
      perKm: 21.9,
    },
  },
};
