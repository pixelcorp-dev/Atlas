import type { AqiCell } from './aqiGrid';
import { round1 } from './format';
import { oneWayFare, roundTripFare } from './fares';
import { co2RoundTrip } from './modes';
import { computeCleanRoute, selectCleanCabRoute } from './exposure';
import { CYCLE_MAX_KM, WALK_MAX_KM, isModeEligible, recommend } from './recommend';
import { fetchMetroJourney } from './routing/metro';
import { fetchOsrmRoutes } from './routing/osrm';
import { fetchBusJourney } from './routing/transit';
import type {
  DayWeather,
  FareCity,
  LatLng,
  ModeOption,
  PrimaryMode,
  Recommendation,
  WeatherThresholds,
} from './types';

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export interface PlanTripArgs {
  origin: LatLng;
  destination: LatLng;
  fareCity: FareCity | null;
  weather: DayWeather | null;
  now?: Date;
  thresholds?: WeatherThresholds;
  primaryMode: PrimaryMode;
  aqiGrid?: AqiCell[] | null;
}

export interface PlanTripDeps {
  fetchOsrmRoutes?: typeof fetchOsrmRoutes;
  fetchBusJourney?: typeof fetchBusJourney;
  fetchMetroJourney?: typeof fetchMetroJourney;
  computeCleanRoute?: typeof computeCleanRoute;
  fetchImpl?: typeof fetch;
}

async function safely<T>(task: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await task();
  } catch {
    return fallback;
  }
}

export async function planTrip(
  args: PlanTripArgs,
  deps: PlanTripDeps = {},
): Promise<Recommendation | null> {
  const { origin, destination, fareCity, weather, primaryMode } = args;
  if (haversineKm(origin.latitude, origin.longitude, destination.latitude, destination.longitude) === 0) {
    return null;
  }

  const now = args.now ?? new Date();
  const aqiGrid = args.aqiGrid ?? null;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const osrm = deps.fetchOsrmRoutes ?? fetchOsrmRoutes;
  const bus = deps.fetchBusJourney ?? fetchBusJourney;
  const metro = deps.fetchMetroJourney ?? fetchMetroJourney;
  const clean = deps.computeCleanRoute ?? computeCleanRoute;

  const straightKm = haversineKm(
    origin.latitude,
    origin.longitude,
    destination.latitude,
    destination.longitude,
  );
  const wantCar =
    fareCity != null &&
    (oneWayFare(fareCity, 'cab', 1, now) != null || oneWayFare(fareCity, 'bus', 1, now) != null);
  const wantFoot = straightKm <= WALK_MAX_KM * 1.5;
  const wantBike = straightKm <= CYCLE_MAX_KM * 1.5;

  const [carRoutes, footRoutes, bikeRoutes] = await Promise.all([
    wantCar ? safely(() => osrm('car', origin, destination, fetchImpl), []) : Promise.resolve([]),
    wantFoot ? safely(() => osrm('foot', origin, destination, fetchImpl), []) : Promise.resolve([]),
    wantBike ? safely(() => osrm('bike', origin, destination, fetchImpl), []) : Promise.resolve([]),
  ]);

  const options: ModeOption[] = [];
  const cabChoice = carRoutes.length > 0 ? selectCleanCabRoute(carRoutes, aqiGrid) : null;
  const carRoute = cabChoice?.route ?? null;

  if (carRoute) {
    const fareQuote = roundTripFare(fareCity, 'cab', carRoute.distanceKm, now);
    if (fareQuote) {
      options.push({
        mode: 'cab',
        distanceKm: carRoute.distanceKm,
        durationMin: round1(2 * carRoute.durationMin),
        fareQuote,
        co2KgRoundTrip: co2RoundTrip('cab', carRoute.distanceKm),
        exposure: null,
        route: carRoute,
        summary: cabChoice?.aqiRoute ? 'Taxi meter · lower-AQI route' : 'Taxi meter',
      });
    }
  }

  const activeInputs: { mode: 'walk' | 'cycle'; routes: typeof footRoutes }[] = [];
  if (footRoutes.length > 0) activeInputs.push({ mode: 'walk', routes: footRoutes });
  if (bikeRoutes.length > 0) activeInputs.push({ mode: 'cycle', routes: bikeRoutes });

  const activeResults = await Promise.all(
    activeInputs.map(async ({ mode, routes }) => {
      try {
        const exposure = await clean(
          mode,
          routes,
          { pm25: weather?.pm25 ?? null, aqiGrid },
          fetchImpl,
        );
        return { mode, exposure };
      } catch {
        return null;
      }
    }),
  );

  for (const result of activeResults) {
    if (!result) continue;
    const { mode, exposure } = result;
    const route = exposure.route;
    if (!isModeEligible(mode, route.distanceKm)) continue;
    const fareQuote = roundTripFare(fareCity, mode, route.distanceKm, now);
    if (!fareQuote) continue;
    options.push({
      mode,
      distanceKm: route.distanceKm,
      durationMin: round1(2 * route.durationMin),
      fareQuote,
      co2KgRoundTrip: 0,
      exposure,
      route,
      summary:
        exposure.reductionPct === 0
          ? 'Fastest route'
          : exposure.confidence === 'area-aqi-model'
            ? 'Low-AQI route'
            : 'Low-pollution route',
    });
  }

  const busPromise =
    (fareCity === 'delhi' || fareCity === 'mumbai') && carRoute
      ? safely(
          () => bus(fareCity, origin, destination, now, carRoute.distanceKm, fetchImpl),
          null,
        )
      : Promise.resolve(null);
  const metroPromise =
    fareCity === 'delhi'
      ? safely(() => metro(origin, destination, now, fetchImpl), null)
      : Promise.resolve(null);
  const [busJourney, metroJourney] = await Promise.all([busPromise, metroPromise]);

  if (busJourney && (fareCity === 'delhi' || fareCity === 'mumbai')) {
    const fareQuote = roundTripFare(fareCity, 'bus', busJourney.distanceKm, now);
    if (fareQuote) {
      options.push({
        mode: 'bus',
        distanceKm: busJourney.distanceKm,
        durationMin: round1(2 * busJourney.durationMin),
        fareQuote,
        co2KgRoundTrip: co2RoundTrip('bus', busJourney.distanceKm),
        exposure: null,
        route: null,
        summary: busJourney.summary,
      });
    }
  }

  if (metroJourney?.fareQuote) {
    options.push({
      mode: 'metro',
      distanceKm: metroJourney.distanceKm,
      durationMin: round1(2 * metroJourney.durationMin),
      fareQuote: {
        ...metroJourney.fareQuote,
        amount: Math.round(metroJourney.fareQuote.amount * 2),
      },
      co2KgRoundTrip: co2RoundTrip('metro', metroJourney.distanceKm),
      exposure: null,
      route: null,
      summary: metroJourney.summary,
    });
  }

  return recommend(options, {
    weather,
    thresholds: args.thresholds,
    primaryMode,
  });
}
