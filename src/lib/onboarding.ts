import type { PrimaryMode } from './types';

export const PRIMARY_MODE_OPTIONS: readonly { value: PrimaryMode; label: string }[] = [
  { value: 'walk', label: 'Walking' },
  { value: 'cycle', label: 'Cycling' },
  { value: 'bus', label: 'Bus' },
  { value: 'metro', label: 'Metro' },
  { value: 'cab', label: 'Car / taxi' },
];

export function isValidPrimaryMode(value: string): value is PrimaryMode {
  return PRIMARY_MODE_OPTIONS.some((option) => option.value === value);
}
