import { expect, it } from 'vitest';
import { PRIMARY_MODE_OPTIONS, isValidPrimaryMode } from './onboarding';

it('offers the five primary vehicle choices in mode order', () => {
  expect(PRIMARY_MODE_OPTIONS).toEqual([
    { value: 'walk', label: 'Walking' },
    { value: 'cycle', label: 'Cycling' },
    { value: 'bus', label: 'Bus' },
    { value: 'metro', label: 'Metro' },
    { value: 'cab', label: 'Car / taxi' },
  ]);
  expect(isValidPrimaryMode('cycle')).toBe(true);
  expect(isValidPrimaryMode('flight')).toBe(false);
  expect(isValidPrimaryMode('')).toBe(false);
});
