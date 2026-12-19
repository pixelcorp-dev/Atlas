import type { Corridor } from '../lib/types';

interface Props {
  corridor: Corridor;
}

export default function RouteStrip({ corridor }: Props) {
  const [fromRaw, toRaw] = corridor.name.split(' ↔ ');
  const isPair = toRaw !== undefined;
  const from = isPair ? fromRaw : corridor.name.replace(/ — .*$/, '');
  const to = isPair ? toRaw : null;

  return (
    <div
      className="route-strip"
      role="img"
      aria-label={`${corridor.name} — ${corridor.oneWayKm} km each way, ${corridor.roadSpeedKmh} km/h road speed`}
    >
      <div className="route-strip__line" aria-hidden="true">
        <span className="route-strip__end">
          <span className="route-strip__dot" />
          <span className="route-strip__place">{from}</span>
        </span>
        <span className="route-strip__track" />
        {to ? (
          <span className="route-strip__end route-strip__end--to">
            <span className="route-strip__place">{to}</span>
            <span className="route-strip__dot" />
          </span>
        ) : (
          <span className="route-strip__dot route-strip__dot--terminus" />
        )}
      </div>
      <p className="route-strip__meta" aria-hidden="true">
        {corridor.oneWayKm} km each way · {corridor.roadSpeedKmh} km/h road speed
      </p>
    </div>
  );
}
