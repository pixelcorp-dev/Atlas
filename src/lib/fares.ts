import { CITY_FARES, type Slab } from '../data/fares';
import type { FareCity, FareQuote, ModeId } from './types';

const FREE_QUOTE: FareQuote = {
  amount: 0,
  operator: 'No fare',
  sourceUrl: '',
  verifiedOn: '',
};

function pickSlab(slabs: Slab[], km: number): number | null {
  for (const slab of slabs) {
    if (km <= slab.maxKm) return slab.fare;
  }
  return null;
}

function quote(amount: number, rule: { operator: string; sourceUrl: string; verifiedOn: string }): FareQuote {
  return {
    amount: Math.round(amount),
    operator: rule.operator,
    sourceUrl: rule.sourceUrl,
    verifiedOn: rule.verifiedOn,
  };
}

export function oneWayFare(
  city: FareCity | null,
  mode: ModeId,
  oneWayKm: number,
  date: Date,
): FareQuote | null {
  if (mode === 'walk' || mode === 'cycle') return FREE_QUOTE;
  if (!city || !Number.isFinite(oneWayKm) || oneWayKm <= 0) return null;
  const rules = CITY_FARES[city];

  if (mode === 'bus') {
    const rule = rules.bus;
    if (!rule) return null;
    if (rule.beyond && oneWayKm > rule.beyond.afterKm) {
      const extra = rule.beyond.per5Km * Math.ceil((oneWayKm - rule.beyond.afterKm) / 5);
      return quote(rule.beyond.baseFare + extra, rule);
    }
    const fare = pickSlab(rule.slabs, oneWayKm);
    return fare == null ? null : quote(fare, rule);
  }

  if (mode === 'metro') {
    const rule = rules.metro;
    if (!rule) return null;
    const slabs = date.getDay() === 0 ? rule.sundayHoliday : rule.weekday;
    const fare = pickSlab(slabs, oneWayKm);
    return fare == null ? null : quote(fare, rule);
  }

  const rule = rules.cab;
  if (!rule) return null;
  const amount = rule.firstFare + rule.perKm * Math.max(0, oneWayKm - rule.firstKm);
  return quote(amount, rule);
}

export function roundTripFare(
  city: FareCity | null,
  mode: ModeId,
  oneWayKm: number,
  date: Date,
): FareQuote | null {
  const oneWay = oneWayFare(city, mode, oneWayKm, date);
  if (!oneWay) return null;
  return { ...oneWay, amount: oneWay.amount * 2 };
}
