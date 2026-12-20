import { formatCurrency, formatDateShort, formatKg, formatKm } from '../lib/format';
import { MODE_BY_ID } from '../lib/modes';
import type { MonthlySummary } from '../lib/monthly';

interface Props {
  summary: MonthlySummary;
}

function formatMonth(month: string): string {
  return new Date(month + '-01T00:00:00').toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });
}

export default function MonthlyDashboard({ summary }: Props) {
  return (
    <div className="monthly card">
      <h3 className="monthly__month">{formatMonth(summary.month)}</h3>
      <div className="monthly__tiles">
        <div className="monthly__tile" aria-label={`Round-trip distance: ${formatKm(summary.totalDistanceKm)}`}>
          <span>Round-trip distance</span>
          <strong>{formatKm(summary.totalDistanceKm)}</strong>
        </div>
        <div className="monthly__tile" aria-label={`CO₂ cut: ${formatKg(summary.co2SavedKg)}`}>
          <span>CO₂ cut</span>
          <strong>{formatKg(summary.co2SavedKg)}</strong>
        </div>
        <div className="monthly__tile" aria-label={`Reduction: ${summary.co2CutPct}%`}>
          <span>Reduction</span>
          <strong>{summary.co2CutPct}%</strong>
        </div>
        <div className="monthly__tile" aria-label={`Money saved: ${formatCurrency(summary.moneySaved)}`}>
          <span>Money saved</span>
          <strong>{formatCurrency(summary.moneySaved)}</strong>
        </div>
      </div>
      <p className="monthly__active">{summary.activeDays} walking or cycling days</p>
      <p className="hint">Based on the last best option saved for each day.</p>
      {summary.days.length === 0 ? (
        <p>No trips logged this month yet.</p>
      ) : (
        <ul className="monthly__days">
          {summary.days.map((day) => (
            <li key={day.date}>
              <span>{formatDateShort(day.date)}</span>
              <span aria-hidden="true">{MODE_BY_ID[day.mode].icon}</span>
              <span>{formatKg(Math.max(0, day.cabCo2Kg - day.co2Kg))} saved</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
