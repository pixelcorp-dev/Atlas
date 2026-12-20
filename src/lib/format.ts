export const round1 = (n: number): number => Math.round((n + Number.EPSILON) * 10) / 10;
export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;
export const round3 = (n: number): number => Math.round((n + Number.EPSILON) * 1000) / 1000;

export function formatCurrency(n: number): string {
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

export function formatDuration(min: number): string {
  const total = Math.max(0, Math.round(min));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m} min`;
}

export function formatKg(n: number): string {
  return (n < 10 ? n.toFixed(2) : n.toFixed(1)) + ' kg';
}

export function formatKm(n: number): string {
  return (Math.round(n * 10) / 10).toFixed(1) + ' km';
}

export function formatSignedMinutes(n: number): string {
  const sign = n >= 0 ? '+' : '−';
  return `${sign}${Math.round(Math.abs(n))} min`;
}

export function formatDateShort(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatLongDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
