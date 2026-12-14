/**
 * Route + address helpers for the Shops screen.
 *
 * Design goal: the map must NEVER end up broken. Every step has a fallback:
 *   Google Directions (if key set) -> OSRM -> straight dashed line with estimates.
 */
import { Address, AddressLabel } from '@/context/ProfileContext';
import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

export type LatLng = { latitude: number; longitude: number };

export type RouteResult = {
  coordinates: LatLng[];
  distanceKm: number;
  durationMin: number;
  /** true when we could not get a real road route (straight line + estimate) */
  isApproximate: boolean;
  source: 'google' | 'osrm' | 'straight';
};

export type SavedAddress = {
  id: string;
  kind: AddressLabel;
  title?: string; // e.g. "Mom's flat" for kind "other"
  line: string;
  latitude?: number | null;
  longitude?: number | null;
};

// Set EXPO_PUBLIC_GOOGLE_MAPS_KEY in .env to prefer Google Directions.
// Without it, the free OSRM demo server is used (fine for testing; for production
// use your own OSRM server or Google Directions).
const GOOGLE_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;
const ROUTE_TIMEOUT_MS = 8000;
const GEOCODE_TIMEOUT_MS = 8000;

/* ------------------------------ validation -------------------------------- */

export function isValidCoord(p?: { latitude?: any; longitude?: any } | null): p is LatLng {
  if (!p) return false;
  const lat = Number(p.latitude);
  const lng = Number(p.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false; // "null island" = missing data
  return true;
}

function toLatLng(p: { latitude: any; longitude: any }): LatLng {
  return { latitude: Number(p.latitude), longitude: Number(p.longitude) };
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.latitude * Math.PI) / 180) *
      Math.cos((b.latitude * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

export function formatDuration(min: number): string {
  const m = Math.max(1, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} hr ${r} min` : `${h} hr`;
}

/* ------------------------------ networking -------------------------------- */

async function fetchJson(url: string, ms: number, outer?: AbortSignal): Promise<any> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  const onAbort = () => c.abort();
  outer?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(url, { signal: c.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
    outer?.removeEventListener('abort', onAbort);
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}

/** Google encoded polyline -> coordinates */
function decodePolyline(str: string): LatLng[] {
  const out: LatLng[] = [];
  let i = 0,
    lat = 0,
    lng = 0;
  while (i < str.length) {
    for (const axis of ['lat', 'lng'] as const) {
      let shift = 0,
        result = 0,
        b: number;
      do {
        b = str.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20 && i < str.length + 1);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 'lat') lat += delta;
      else lng += delta;
    }
    out.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return out;
}

async function fromGoogle(from: LatLng, to: LatLng, signal?: AbortSignal): Promise<RouteResult> {
  const url =
    `https://maps.googleapis.com/maps/api/directions/json?origin=${from.latitude},${from.longitude}` +
    `&destination=${to.latitude},${to.longitude}&mode=driving&key=${GOOGLE_KEY}`;
  const data = await fetchJson(url, ROUTE_TIMEOUT_MS, signal);
  if (data.status !== 'OK' || !data.routes?.[0]) throw new Error(`Google: ${data.status}`);
  const r = data.routes[0];
  const coords = decodePolyline(r.overview_polyline.points);
  if (coords.length < 2) throw new Error('Google: empty geometry');
  const leg = r.legs?.[0];
  return {
    coordinates: coords,
    distanceKm: (leg?.distance?.value ?? 0) / 1000,
    durationMin: (leg?.duration?.value ?? 0) / 60,
    isApproximate: false,
    source: 'google',
  };
}

async function fromOsrm(from: LatLng, to: LatLng, signal?: AbortSignal): Promise<RouteResult> {
  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${from.longitude},${from.latitude};${to.longitude},${to.latitude}` +
    `?overview=full&geometries=geojson`;
  const data = await fetchJson(url, ROUTE_TIMEOUT_MS, signal);
  if (data.code !== 'Ok' || !data.routes?.[0]) throw new Error(`OSRM: ${data.code}`);
  const r = data.routes[0];
  const coords: LatLng[] = (r.geometry?.coordinates ?? []).map((c: number[]) => ({
    latitude: c[1],
    longitude: c[0],
  }));
  if (coords.length < 2) throw new Error('OSRM: empty geometry');
  return {
    coordinates: coords,
    distanceKm: r.distance / 1000,
    durationMin: r.duration / 60,
    isApproximate: false,
    source: 'osrm',
  };
}

/** Last resort: straight line + rough estimate (roads are ~30% longer, ~25 km/h in town). */
function straightLine(from: LatLng, to: LatLng): RouteResult {
  const km = haversineKm(from, to) * 1.3;
  return {
    coordinates: [from, to],
    distanceKm: km,
    durationMin: (km / 25) * 60,
    isApproximate: true,
    source: 'straight',
  };
}

/* --------------------------------- cache ---------------------------------- */

const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; route: RouteResult }>();
const r5 = (n: number) => n.toFixed(5);
const keyOf = (a: LatLng, b: LatLng) => `${r5(a.latitude)},${r5(a.longitude)}|${r5(b.latitude)},${r5(b.longitude)}`;

function getCached(a: LatLng, b: LatLng): RouteResult | null {
  const hit = cache.get(keyOf(a, b));
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(keyOf(a, b));
    return null;
  }
  return hit.route;
}

/**
 * Never rejects except when `signal` is aborted (caller cancelled).
 * Approximate (fallback) routes are NOT cached, so a retry can succeed later.
 */
export async function getRoute(from: LatLng, to: LatLng, signal?: AbortSignal): Promise<RouteResult> {
  const cached = getCached(from, to);
  if (cached) return cached;

  const providers: Array<() => Promise<RouteResult>> = [];
  if (GOOGLE_KEY) providers.push(() => fromGoogle(from, to, signal));
  providers.push(() => fromOsrm(from, to, signal));

  for (const p of providers) {
    try {
      const route = await p();
      if (cache.size > 40) cache.delete(cache.keys().next().value as string);
      cache.set(keyOf(from, to), { at: Date.now(), route });
      return route;
    } catch (e) {
      if (signal?.aborted) throw e; // caller cancelled -> stop everything
      // otherwise try next provider
    }
  }
  return straightLine(from, to);
}

/* --------------------------------- hooks ---------------------------------- */

export type AddressCoordsState = {
  coords: LatLng | null;
  /** none: no address · ok: have valid coords · geocoding: looking up · failed: could not locate */
  status: 'none' | 'ok' | 'geocoding' | 'failed';
};

const geocodeCache = new Map<string, LatLng | null>();

/**
 * Gives valid coordinates for a saved address. If the address was saved without
 * lat/lng (or with bad values) it falls back to geocoding the text address.
 */
export function useAddressCoords(address: Address | null): AddressCoordsState {
  const [state, setState] = useState<AddressCoordsState>({ coords: null, status: 'none' });

  useEffect(() => {
    let cancelled = false;

    if (!address) {
      setState({ coords: null, status: 'none' });
      return;
    }
    if (isValidCoord(address)) {
      setState({ coords: toLatLng(address as any), status: 'ok' });
      return;
    }

    const key = `${address.id}|${address.text}`;
    if (geocodeCache.has(key)) {
      const c = geocodeCache.get(key)!;
      setState(c ? { coords: c, status: 'ok' } : { coords: null, status: 'failed' });
      return;
    }

    setState({ coords: null, status: 'geocoding' });
    (async () => {
      try {
        const results = await withTimeout(Location.geocodeAsync(address.text), GEOCODE_TIMEOUT_MS);
        const first = results?.find((r) => isValidCoord(r));
        const coords = first ? toLatLng(first) : null;
        geocodeCache.set(key, coords);
        if (!cancelled) setState(coords ? { coords, status: 'ok' } : { coords: null, status: 'failed' });
      } catch {
        // don't cache transient failures (offline / timeout) so a later visit can retry
        if (!cancelled) setState({ coords: null, status: 'failed' });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [address?.id, address?.text, address?.latitude, address?.longitude]);

  return state;
}

export type RouteReason = 'ok' | 'no-address' | 'no-shop' | 'invalid-shop' | 'same-place';

export function useRoute(from: LatLng | null, shop: { latitude?: any; longitude?: any } | null | undefined) {
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const reqId = useRef(0);

  const to: LatLng | null = shop && isValidCoord(shop) ? toLatLng(shop as any) : null;

  let reason: RouteReason = 'ok';
  if (!from) reason = 'no-address';
  else if (!shop) reason = 'no-shop';
  else if (!to) reason = 'invalid-shop';
  else if (haversineKm(from, to) < 0.05) reason = 'same-place';

  const fLat = from?.latitude,
    fLng = from?.longitude,
    tLat = to?.latitude,
    tLng = to?.longitude;

  useEffect(() => {
    if (reason !== 'ok' || !from || !to) {
      setRoute(null);
      setLoading(false);
      return;
    }

    // Instant result if we already have it
    const cached = getCached(from, to);
    if (cached) {
      setRoute(cached);
      setLoading(false);
      return;
    }

    const id = ++reqId.current; // ignore answers from outdated requests
    const controller = new AbortController();
    setLoading(true);
    setRoute(null); // don't show the old route for a new address/shop

    const t = setTimeout(async () => {
      try {
        const r = await getRoute(from, to, controller.signal);
        if (reqId.current === id) setRoute(r);
      } catch {
        // aborted -> ignore
      } finally {
        if (reqId.current === id) setLoading(false);
      }
    }, 300); // debounce quick address/shop changes

    return () => {
      clearTimeout(t);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reason, fLat, fLng, tLat, tLng, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { route, loading, reason, retry };
}