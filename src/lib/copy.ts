import { formatCurrency, formatKg } from './format';

export function savingsText(savedCo2Kg: number, savedFare: number | null): string {
  const parts: string[] = [];
  if (savedCo2Kg > 0) parts.push(formatKg(savedCo2Kg) + ' CO₂');
  if (savedFare != null && savedFare > 0) parts.push(formatCurrency(savedFare));
  if (parts.length === 0) return 'Same CO₂ and cost as a solo cab';
  return `Saves ${parts.join(' and ')} vs a solo cab`;
}
