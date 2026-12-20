import { useEffect, useRef, useState } from 'react';
import type { AqiCell } from '../lib/aqiGrid';
import { AQI_MAP_LEGEND, aqiMapColor } from '../lib/weather';
import type { Destination, LatLng, Origin, RouteResult } from '../lib/types';

interface Props {
  origin: LatLng;
  destination: Destination | null;
  onOriginChange?: (origin: Origin) => void;
  onDestination: (dest: Destination | null) => void;
  routeGeometry?: RouteResult['geometry'] | null;
  aqiCells: readonly AqiCell[];
  aqiStatus: 'idle' | 'loading' | 'ready' | 'error';
  routeNotice?: string | null;
}

export default function MapPicker({
  origin,
  destination,
  onOriginChange,
  onDestination,
  routeGeometry,
  aqiCells,
  aqiStatus,
  routeNotice,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const originMarkerRef = useRef<any>(null);
  const destMarkerRef = useRef<any>(null);
  const routeLayerRef = useRef<any>(null);
  const aqiLayerRef = useRef<any>(null);
  const flagIconRef = useRef<any>(null);
  const onDestinationRef = useRef(onDestination);
  onDestinationRef.current = onDestination;
  const onOriginRef = useRef(onOriginChange);
  onOriginRef.current = onOriginChange;
  const originRef = useRef<Origin>(origin as Origin);
  originRef.current = origin as Origin;
  const pickModeRef = useRef<'destination' | 'origin'>('destination');
  const placeDestinationRef = useRef<(lat: number, lng: number, label: string) => void>(() => {});
  const placeOriginRef = useRef<(lat: number, lng: number) => void>(() => {});

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<
    { name: string; latitude: number; longitude: number; admin1?: string }[]
  >([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [pickMode, setPickMode] = useState<'destination' | 'origin'>('destination');
  pickModeRef.current = pickMode;
  const [heading, setHeading] = useState(0);
  const [tracking, setTracking] = useState(false);
  const autoZoomRef = useRef(true);
  const autoZoomStateRef = useRef(true);
  const originIsSetRef = useRef(false);
  const prevPosRef = useRef<{ latitude: number; longitude: number } | null>(null);
  const gpsWatchIdRef = useRef<number | null>(null);

  // Create map once.
  useEffect(() => {
    const L = (window as any).L;
    if (!L || !containerRef.current) return;
    if (mapRef.current) return;

    const map = L.map(containerRef.current).setView([origin.latitude, origin.longitude], 12);
    map.createPane('aqiPane');
    const aqiPane = map.getPane('aqiPane');
    if (aqiPane) aqiPane.style.zIndex = '350';

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    flagIconRef.current = L.divIcon({
      className: 'dest-flag',
      html: '<span style="font-size:24px;line-height:1;">🚩</span>',
      iconSize: [24, 24],
      iconAnchor: [12, 24],
    });

    const originIcon = L.divIcon({
      className: 'origin-pointer',
      html: `<div style="transform:rotate(${heading}deg);width:28px;height:28px;display:flex;align-items:center;justify-content:center;"><svg width="28" height="28" viewBox="0 0 28 28"><polygon points="14,2 20,22 14,18 8,22" fill="#1c6df5" stroke="#ffffff" stroke-width="2"/></svg></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    const originMarker = L.marker([origin.latitude, origin.longitude], { icon: originIcon }).addTo(map);
    originMarker.bindPopup('Origin');
    originMarkerRef.current = originMarker;

    aqiLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);

    let userJustInteracted = false;

    map.on('click', (e: any) => {
      if (pickModeRef.current === 'origin') {
        placeOriginRef.current(e.latlng.lat, e.latlng.lng);
        originIsSetRef.current = true;
      } else {
        placeDestinationRef.current(e.latlng.lat, e.latlng.lng, 'Dropped pin');
      }
    });

    map.on('zoomstart', () => {
      userJustInteracted = true;
    });
    map.on('zoomend', () => {
      if (autoZoomRef.current && userJustInteracted) {
        autoZoomRef.current = false;
        autoZoomStateRef.current = false;
      }
      userJustInteracted = false;
    });
    map.on('mousedown', () => {
      userJustInteracted = true;
    });
    map.on('movestart', () => {
      if (autoZoomRef.current && userJustInteracted) {
        autoZoomRef.current = false;
        autoZoomStateRef.current = false;
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      originMarkerRef.current = null;
      destMarkerRef.current = null;
      routeLayerRef.current = null;
      aqiLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Draw the AQI grid cells behind the route and markers.
  useEffect(() => {
    const L = (window as any).L;
    const layer = aqiLayerRef.current;
    if (!L || !layer) return;
    layer.clearLayers();
    for (const cell of aqiCells) {
      if (cell.aqi == null) continue;
      const color = aqiMapColor(cell.aqi);
      if (!color) continue;
      L.rectangle(
        [
          [cell.south, cell.west],
          [cell.north, cell.east],
        ],
        {
          pane: 'aqiPane',
          stroke: false,
          fillColor: color,
          fillOpacity: 0.38,
          interactive: false,
        },
      ).addTo(layer);
    }
  }, [aqiCells]);

  // Draw the best route's polyline when it has geometry.
  useEffect(() => {
    const L = (window as any).L;
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!L || !map || !layer) return;
    layer.clearLayers();
    if (routeGeometry && routeGeometry.coordinates.length >= 2) {
      const latlngs = routeGeometry.coordinates.map(([lon, lat]) => [lat, lon]);
      L.polyline(latlngs, {
        color: '#ffffff',
        weight: 8,
        opacity: 0.95,
      }).addTo(layer);
      L.polyline(latlngs, {
        color: '#111827',
        weight: 5,
        opacity: 1,
      }).addTo(layer);
      map.fitBounds(L.latLngBounds(latlngs), { padding: [24, 24] });
    }
  }, [routeGeometry, origin.latitude, origin.longitude]);

  // Restore the saved destination flag whenever the map opens with a destination.
  useEffect(() => {
    const L = (window as any).L;
    const map = mapRef.current;
    if (!L || !map) return;
    if (!destination) {
      if (destMarkerRef.current) {
        map.removeLayer(destMarkerRef.current);
        destMarkerRef.current = null;
      }
      return;
    }
    if (destMarkerRef.current) {
      destMarkerRef.current.setLatLng([destination.latitude, destination.longitude]);
    } else {
      destMarkerRef.current = L.marker([destination.latitude, destination.longitude], {
        icon: flagIconRef.current,
      }).addTo(map);
    }
    destMarkerRef.current.bindPopup(destination.label);
  }, [destination]);

  // Update origin marker when origin changes (without recreating map).
  useEffect(() => {
    const L = (window as any).L;
    const map = mapRef.current;
    if (!L || !map || !originMarkerRef.current) return;
    originMarkerRef.current.setLatLng([origin.latitude, origin.longitude]);
    map.setView([origin.latitude, origin.longitude], map.getZoom());
    originMarkerRef.current.bindPopup('Origin').openPopup();
  }, [origin.latitude, origin.longitude]);

  // Rotate the origin pointer when heading changes.
  useEffect(() => {
    const L = (window as any).L;
    const marker = originMarkerRef.current;
    if (!L || !marker) return;
    const icon = L.divIcon({
      className: 'origin-pointer',
      html: `<div style="transform:rotate(${heading}deg);width:28px;height:28px;display:flex;align-items:center;justify-content:center;"><svg width="28" height="28" viewBox="0 0 28 28"><polygon points="14,2 20,22 14,18 8,22" fill="#1c6df5" stroke="#ffffff" stroke-width="2"/></svg></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    marker.setIcon(icon);
  }, [heading]);

  function placeDestination(lat: number, lng: number, label: string) {
    const L = (window as any).L;
    const map = mapRef.current;
    if (!L || !map) return;
    if (destMarkerRef.current) {
      destMarkerRef.current.setLatLng([lat, lng]);
    } else {
      destMarkerRef.current = L.marker([lat, lng], { icon: flagIconRef.current }).addTo(map);
    }
    destMarkerRef.current.bindPopup(label).openPopup();
    onDestinationRef.current({ latitude: lat, longitude: lng, label });
  }
  placeDestinationRef.current = placeDestination;

  function placeOrigin(lat: number, lng: number) {
    const map = mapRef.current;
    if (!map) return;
    if (originMarkerRef.current) {
      originMarkerRef.current.setLatLng([lat, lng]);
      originMarkerRef.current.bindPopup('Origin').openPopup();
    }
    onOriginRef.current?.({ latitude: lat, longitude: lng, label: 'Pinned origin' });
    originIsSetRef.current = true;
  }
    placeOriginRef.current = placeOrigin;

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const name = query.trim();
    if (!name) return;
    setSearching(true);
    setResults([]);
    try {
      const origin = originRef.current;
      const originalQuery = name;
      const compactQuery = name.replace(/\s+/g, '');
      // Reverse-geocode the origin to learn its district/state/country.
      let originDistrict = '';
      let originState = '';
      let originCountry = '';
      if (origin) {
        try {
          const rUrl = new URL('https://photon.komoot.io/reverse');
          rUrl.searchParams.set('lat', String(origin.latitude));
          rUrl.searchParams.set('lon', String(origin.longitude));
          const rRes = await fetch(rUrl.toString());
          const rData = await rRes.json();
          const rp = rData.features?.[0]?.properties ?? {};
          originDistrict = rp.district || rp.county || rp.city || '';
          originState = rp.state || '';
          originCountry = rp.country || '';
        } catch {
          // ignore reverse geocode errors
        }
      }
      async function fetchHits(q: string) {
        const url = new URL('https://photon.komoot.io/api/');
        url.searchParams.set('q', q);
        url.searchParams.set('limit', '10');
        if (origin) {
          url.searchParams.set('lat', String(origin.latitude));
          url.searchParams.set('lon', String(origin.longitude));
        }
        const res = await fetch(url.toString());
        const data = await res.json();
        const hits = (data.features ?? [])
          .map((f: any) => {
            const p = f.properties ?? {};
            const coords = f.geometry?.coordinates ?? [];
            const district = p.district || p.county || p.city || '';
            const state = p.state || '';
            const country = p.country || '';
            let score = 3;
            if (originCountry && country === originCountry) score = 2;
            if (originState && state === originState) score = 1;
            if (originDistrict && district === originDistrict) score = 0;
            const dist = origin
              ? Math.hypot(coords[1] - origin.latitude, coords[0] - origin.longitude)
              : 0;
            return {
              name: p.name || p.city || q,
              latitude: coords[1],
              longitude: coords[0],
              admin1: state || country,
              _score: score,
              _dist: dist,
            };
          })
          .filter((h: any) => Number.isFinite(h.latitude) && Number.isFinite(h.longitude));
        hits.sort((a: any, b: any) => a._dist - b._dist || a._score - b._score);
        return hits;
      }
      let hits = await fetchHits(originalQuery);
      if (hits.length === 0 && compactQuery && compactQuery !== originalQuery) {
        hits = await fetchHits(compactQuery);
      }
      setResults(hits.slice(0, 5).map(({ _score, _dist, ...rest }: any) => rest));
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  function handleLocate() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (onOriginChange) {
          onOriginChange({ latitude: lat, longitude: lng, label: 'My location' });
          originIsSetRef.current = true;
        }
        const map = mapRef.current;
        if (map) map.setView([lat, lng], 13);
        if (originMarkerRef.current) {
          originMarkerRef.current.setLatLng([lat, lng]);
          originMarkerRef.current.bindPopup('You are here').openPopup();
        }
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function clearDestination() {
    const map = mapRef.current;
    if (destMarkerRef.current && map) {
      map.removeLayer(destMarkerRef.current);
      destMarkerRef.current = null;
    }
    onDestinationRef.current(null);
  }

  // Follow the device compass / GPS movement in real time when tracking is enabled.
  useEffect(() => {
    if (!tracking) return;
    const handler = (e: any) => {
      let h: number | null = null;
      if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
      else if (typeof e.alpha === 'number') h = (360 - e.alpha) % 360;
      if (h != null && Number.isFinite(h)) setHeading(h);
    };
    window.addEventListener('deviceorientation', handler, true);
    window.addEventListener('deviceorientationabsolute', handler, true);

    // Also point the pointer along the direction of GPS movement when available.
    if (navigator.geolocation) {
      prevPosRef.current = null;
      gpsWatchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const prev = prevPosRef.current;
          if (prev) {
            const toRad = (d: number) => (d * Math.PI) / 180;
            const dLng = toRad(lng - prev.longitude);
            const y = Math.sin(dLng) * Math.cos(toRad(lat));
            const x =
              Math.cos(toRad(prev.latitude)) * Math.sin(toRad(lat)) -
              Math.sin(toRad(prev.latitude)) * Math.cos(toRad(lat)) * Math.cos(dLng);
            const bearing = (Math.atan2(y, x) * 180) / Math.PI;
            const norm = (bearing + 360) % 360;
            // Only update when the device has actually moved a bit.
            const dLat = lat - prev.latitude;
            const dLon = lng - prev.longitude;
            if (Math.hypot(dLat, dLon) > 0.00005) setHeading(norm);
          }
          prevPosRef.current = { latitude: lat, longitude: lng };
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 },
      );
    }

    return () => {
      window.removeEventListener('deviceorientation', handler, true);
      window.removeEventListener('deviceorientationabsolute', handler, true);
      if (gpsWatchIdRef.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
    };
  }, [tracking]);

  const hasAqi = aqiCells.some((cell) => cell.aqi != null);

  return (
    <div className="map-picker" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div
        style={{
          border: '2px solid var(--ink)',
          borderRadius: 8,
          padding: 8,
          background: 'var(--surface)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <form
          onSubmit={handleSearch}
          style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}
        >
          <input
            type="text"
            aria-label="Search destination"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search destination…"
            style={{
              flex: 1,
              minWidth: 160,
              padding: '6px 10px',
              border: '2px solid var(--ink)',
              borderRadius: 6,
            }}
          />
          <button type="submit" className="btn btn--solid" disabled={searching}>
            {searching ? '…' : 'Search'}
          </button>
          <button
            type="button"
            className="btn btn--solid"
            onClick={handleLocate}
            disabled={locating}
            title="Use your current GPS location as the origin"
          >
            {locating ? '…' : '📍 Use my location'}
          </button>
          <button type="button" className="btn" onClick={clearDestination}>
            Clear
          </button>
        </form>
        <div className="map-pick-toggle" role="group" aria-label="What a map click sets">
          <button
            type="button"
            className="btn btn--secondary"
            aria-pressed={pickMode === 'destination'}
            onClick={() => setPickMode('destination')}
          >
            Pick destination
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            aria-pressed={pickMode === 'origin'}
            onClick={() => setPickMode('origin')}
          >
            Pick origin
          </button>
        </div>
        {results.length > 0 && (
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              border: '2px solid var(--ink)',
              borderRadius: 6,
              background: 'var(--surface)',
              maxHeight: 180,
              overflowY: 'auto',
            }}
          >
            {results.map((r, i) => {
              const label = `${r.name}${r.admin1 ? ` · ${r.admin1}` : ''}`;
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => {
                      placeDestination(r.latitude, r.longitude, label);
                      const map = mapRef.current;
                      if (map) map.setView([r.latitude, r.longitude], 13);
                      setResults([]);
                      setQuery(label);
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '6px 10px',
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      fontWeight: 600,
                    }}
                  >
                    {label}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="hint" style={{ margin: 0 }}>
          Click the map to set the {pickMode === 'origin' ? 'origin' : 'destination'}. Search sets
          the destination.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={async () => {
              const next = !tracking;
              if (next) {
                try {
                  const DOE: any = (window as any).DeviceOrientationEvent;
                  if (DOE && typeof DOE.requestPermission === 'function') {
                    const res = await DOE.requestPermission();
                    if (res !== 'granted') return;
                  }
                } catch {
                  // ignore permission errors
                }
              }
              setTracking(next);
              if (!next) setHeading(0);
            }}
          >
            {tracking ? 'Stop tracking' : 'Track direction'}
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              const map = mapRef.current;
              if (!map) return;
              autoZoomRef.current = true;
              autoZoomStateRef.current = true;
              setTracking(false);
              setHeading(0);
              if (destination) {
                const L = (window as any).L;
                const bounds = L.latLngBounds([
                  [origin.latitude, origin.longitude],
                  [destination.latitude, destination.longitude],
                ]);
                map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
              } else {
                map.setView([origin.latitude, origin.longitude], 15);
              }
            }}
          >
            Recentre
          </button>
        </div>
      </div>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: 'clamp(380px, 58vh, 620px)',
          borderRadius: '8px',
          border: '2px solid var(--ink)',
        }}
      />
      <div className="aqi-legend" aria-label="Air quality map colors">
        <div className="aqi-legend__head">
          <span className="aqi-legend__title">Air quality map</span>
          <span className="aqi-legend__ends">Low AQI → High AQI</span>
        </div>
        <div className="aqi-legend__scale" aria-hidden="true" />
        <ul className="aqi-legend__swatches">
          {AQI_MAP_LEGEND.map((band) => (
            <li key={band.label}>
              <span
                className="aqi-legend__swatch"
                style={{ background: band.color }}
                aria-hidden="true"
              />
              {band.label} {band.max === Infinity ? '>400' : `≤${band.max}`}
            </li>
          ))}
        </ul>
        {aqiStatus === 'loading' || aqiStatus === 'idle' ? (
          <p className="hint" role="status" aria-live="polite">
            Loading air quality map…
          </p>
        ) : aqiStatus === 'error' || !hasAqi ? (
          <p className="hint" role="status" aria-live="polite">
            Air quality map unavailable.
          </p>
        ) : (
          <p className="hint">Colors use Open-Meteo grid AQI, not street sensors.</p>
        )}
      </div>
      {routeNotice && (
        <p className="hint map-route-notice" role="status">
          {routeNotice}
        </p>
      )}
    </div>
  );
}
