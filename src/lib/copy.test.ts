import { describe, expect, it } from 'vitest';
import { savingsText } from './copy';

describe('savings copy', () => {
  it('matches the card and dialog math', () => {
    expect(savingsText(0.43, 520)).toBe('Saves 0.43 kg CO₂ and ₹520 vs a solo cab');
    expect(savingsText(0.43, null)).toBe('Saves 0.43 kg CO₂ vs a solo cab');
    expect(savingsText(0, 520)).toBe('Saves ₹520 vs a solo cab');
    expect(savingsText(0, 0)).toBe('Same CO₂ and cost as a solo cab');
    expect(savingsText(0, null)).toBe('Same CO₂ and cost as a solo cab');
  });
});
