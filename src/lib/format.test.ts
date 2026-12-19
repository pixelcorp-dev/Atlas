import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatDateShort,
  formatDuration,
  formatKg,
  formatSignedMinutes,
} from './format';

describe('format', () => {
  it('formats Indian rupees', () => {
    expect(formatCurrency(2656)).toBe('₹2,656');
    expect(formatCurrency(1199.6)).toBe('₹1,200');
  });

  it('formats durations', () => {
    expect(formatDuration(416)).toBe('6h 56m');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(419.6)).toBe('7h 00m');
  });

  it('formats kilograms', () => {
    expect(formatKg(1.736)).toBe('1.74 kg');
    expect(formatKg(22.615)).toBe('22.6 kg');
  });

  it('formats signed minutes with a true minus sign', () => {
    expect(formatSignedMinutes(-15.2)).toBe('−15 min');
    expect(formatSignedMinutes(7.4)).toBe('+7 min');
    expect(formatSignedMinutes(0)).toBe('+0 min');
  });

  it('formats short dates', () => {
    expect(formatDateShort('2026-12-21')).toBe('21 Dec');
  });
});
