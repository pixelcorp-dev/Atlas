import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatDateShort,
  formatDuration,
  formatKg,
  formatKm,
  formatLongDate,
  formatSignedMinutes,
  round1,
  round2,
  round3,
} from './format';

describe('format', () => {
  it('rounds to 1, 2, and 3 decimals', () => {
    expect(round1(1.25)).toBe(1.3);
    expect(round2(1.005)).toBe(1.01);
    expect(round3(1.0005)).toBe(1.001);
  });

  it('formats Indian rupees', () => {
    expect(formatCurrency(2656)).toBe('₹2,656');
    expect(formatCurrency(1199.6)).toBe('₹1,200');
  });

  it('formats durations', () => {
    expect(formatDuration(416)).toBe('6h 56m');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(419.6)).toBe('7h 00m');
  });

  it('formats kilograms and kilometres', () => {
    expect(formatKg(1.736)).toBe('1.74 kg');
    expect(formatKg(22.615)).toBe('22.6 kg');
    expect(formatKm(14.234)).toBe('14.2 km');
  });

  it('formats signed minutes with a true minus sign', () => {
    expect(formatSignedMinutes(-15.2)).toBe('−15 min');
    expect(formatSignedMinutes(7.4)).toBe('+7 min');
    expect(formatSignedMinutes(0)).toBe('+0 min');
  });

  it('formats short and long dates', () => {
    expect(formatDateShort('2026-12-21')).toBe('21 Dec');
    expect(formatLongDate('2026-12-20')).toBe('Sunday, 20 December 2026');
  });
});
