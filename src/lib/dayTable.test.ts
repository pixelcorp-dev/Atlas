import { describe, expect, it } from 'vitest';
import { buildDayTable } from './dayTable';
import type { DayWeather } from './types';

const clearDay: DayWeather = {
  weekday: 0,
  date: '2026-12-21',
  rainProb: 10,
  tempMax: 28,
  tempMin: 20,
  aqi: 60,
  weatherCode: 1,
  source: 'sample',
};

const cell = (rows: ReturnType<typeof buildDayTable>, mode: string) =>
  rows.find((r) => r.mode === mode)!;

describe('buildDayTable', () => {
  it('rounds Delhi 14 km base cells', () => {
    const rows = buildDayTable(14, 19, clearDay);
    expect(rows.map((r) => r.mode)).toEqual(['cab', 'carpool', 'metro', 'bus', 'active', 'flight', 'ship']);
    expect(cell(rows, 'cab')).toMatchObject({
      timeMin: 98.4,
      cost: 600,
      co2Kg: 4.523,
      blocked: false,
      notes: [],
    });
    expect(cell(rows, 'carpool')).toMatchObject({
      timeMin: 109.5,
      cost: 102.94,
      co2Kg: 2.442,
      blocked: false,
    });
    expect(cell(rows, 'metro')).toMatchObject({
      timeMin: 76,
      cost: 86,
      co2Kg: 0.434,
      blocked: false,
    });
    expect(cell(rows, 'bus')).toMatchObject({
      timeMin: 111,
      cost: 30,
      co2Kg: 2.842,
      blocked: false,
    });
    expect(cell(rows, 'active')).toMatchObject({
      timeMin: 112,
      cost: 0,
      co2Kg: 0.28,
      blocked: false,
      notes: [],
    });
  });

  it('blocks active travel and slows road modes in heavy rain and bad air', () => {
    const rows = buildDayTable(14, 19, { ...clearDay, rainProb: 85, aqi: 180, tempMax: 41 });
    expect(cell(rows, 'active')).toMatchObject({
      blocked: true,
      timeMin: 112,
      notes: [
        'Rain 85% — unsafe to walk or cycle',
        'AQI 180 — unhealthy to breathe hard',
        'Heat 41°C — heat risk',
      ],
    });
    expect(cell(rows, 'cab')).toMatchObject({
      timeMin: 111,
      notes: ['Heavy rain +25% road time'],
    });
    expect(cell(rows, 'carpool')).toMatchObject({ timeMin: 111 });
    expect(cell(rows, 'bus')).toMatchObject({ timeMin: 111 });
    expect(cell(rows, 'metro')).toMatchObject({ timeMin: 76, blocked: false, notes: [] });
  });

  it('adds damp-road and poor-air penalties to active travel', () => {
    const rows = buildDayTable(14, 19, { ...clearDay, rainProb: 35, aqi: 120 });
    expect(cell(rows, 'active')).toMatchObject({
      timeMin: 139.1,
      blocked: false,
      notes: ['Damp roads +15% time', 'Poor air +8% time'],
    });
    expect(cell(rows, 'cab')).toMatchObject({
      timeMin: 110.2,
      notes: ['Rain +12% road time'],
    });
  });

  it('blocks metro on strike and respects custom thresholds', () => {
    const strike = buildDayTable(14, 19, clearDay, ['metro']);
    expect(cell(strike, 'metro')).toMatchObject({
      blocked: true,
      timeMin: 76,
      cost: 86,
      notes: ['Metro strike — service unavailable'],
    });
    const relaxed = buildDayTable(
      14,
      19,
      { ...clearDay, rainProb: 75, aqi: 40 },
      [],
      { rainBlockProb: 80, aqiBlock: 150, heatBlockC: 38 },
    );
    expect(cell(relaxed, 'active')).toMatchObject({ blocked: false, timeMin: 128.8 });
    const cold = buildDayTable(14, 19, { ...clearDay, tempMax: 4 });
    expect(cell(cold, 'active')).toMatchObject({ blocked: true, notes: ['Cold 4°C — icy risk'] });
  });
});
