import { useEffect, useRef, useState } from 'react';
import type { Destination, LatLng, RouteResult } from '../lib/types';

interface Props {
  origin: LatLng;
  onOriginChange?: (origin: LatLng) => void;
  onDestination: (dest: Destination | null) => void;
  routeGeometry?: RouteResult['geometry'] | null;
}

export default function MapPicker({ origin, onOriginChange, onDestination, routeGeometry }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const originMarkerRef = useRef<any>(null);
  const destMarkerRef = useRef<any>(null);
  const polylineRef = useRef<any>(null);
  const flagIconRef = useRef<any>(null);
  const onDestinationRef = useRef(onDestination);
  onDestinationRef.current = onDestination;
  const originRef = useRef(origin);
  originRef.current = origin;
  const placeDestinationRef = useRef<(lat: number, lng: number, label: string) => void>(() => {});

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<
    { name: string; latitude: number; longitude: number; admin1?: string }[]
  >([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  // Create map once.
  useEffect(() => {
    const L = (window as any).L;
    if (!L || !containerRef.current) return;
    if (mapRef.current) return;

    const map = L.map(containerRef.current).setView([origin.latitude, origin.longitude], 12);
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

    const originMarker = L.circleMarker([origin.latitude, origin.longitude], {
      radius: 8,
      color: '#1c6df5',
      fillColor: '#1c6df5',
      fillOpacity: 0.9,
    }).addTo(map);
    originMarker.bindPopup('Origin');
    originMarkerRef.current = originMarker;

    map.on('click', (e: any) => {
      placeDestinationRef.current(e.latlng.lat, e.latlng.lng, 'Dropped pin');
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      originMarkerRef.current = null;
      destMarkerRef.current = null;
      polylineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Draw the best route's polyline when it has geometry.
  useEffect(() => {
    const L = (window as any).L;
    const map = mapRef.current;
    if (!L || !map) return;
    if (polylineRef.current) {
      map.removeLayer(polylineRef.current);
      polylineRef.current = null;
    }
    if (routeGeometry && routeGeometry.coordinates.length >= 2) {
      const latlngs = routeGeometry.coordinates.map(([lon, lat]) => [lat, lon]);
      const polyline = L.polyline(latlngs, {
        color: '#1c6df5',
        weight: 5,
        opacity: 0.85,
      }).addTo(map);
      polylineRef.current = polyline;
      map.fitBounds(polyline.getBounds(), { padding: [24, 24] });
    }
  }, [routeGeometry, origin.latitude, origin.longitude]);

  // Update origin marker when origin changes (without recreating map).
  useEffect(() => {
    const L = (window as any).L;
    const map = mapRef.current;
    if (!L || !map || !originMarkerRef.current) return;
    originMarkerRef.current.setLatLng([origin.latitude, origin.longitude]);
    map.setView([origin.latitude, origin.longitude], map.getZoom());
    originMarkerRef.current.bindPopup('Origin').openPopup();
  }, [origin.latitude, origin.longitude]);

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
        if (onOriginChange) onOriginChange({ latitude: lat, longitude: lng });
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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
          Or click on the map to set a destination point.
        </p>
      </div>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '360px',
          borderRadius: '8px',
          border: '2px solid var(--ink)',
        }}
      />
    </div>
  );
}
