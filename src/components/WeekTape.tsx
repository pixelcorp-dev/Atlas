import { MODE_BY_ID } from '../lib/modes';
import { WEEKDAY_LABELS } from '../lib/weather';
import type { ModeId } from '../lib/types';

interface Props {
  modes: ModeId[];
}

export default function WeekTape({ modes }: Props) {
  const label = modes
    .map((mode, i) => `${WEEKDAY_LABELS[i] ?? ''} ${MODE_BY_ID[mode].label}`.trim())
    .join(', ');

  return (
    <div className="week-tape" role="img" aria-label={`Weekly mode mix: ${label}`}>
      {modes.map((mode, i) => (
        <div key={`${mode}-${i}`} className={`week-tape__cell week-tape__cell--${mode}`}>
          <span className="week-tape__day">{WEEKDAY_LABELS[i]}</span>
          <span className="week-tape__icon" aria-hidden="true">
            {MODE_BY_ID[mode].icon}
          </span>
        </div>
      ))}
    </div>
  );
}
