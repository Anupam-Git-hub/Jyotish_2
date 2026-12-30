import { CITY_PRESETS, type Language } from './i18n.ts';

export interface PlaceResult {
  id: string;
  name: string;
  subtitle: string;
  lat: number;
  lon: number;
  tzOffsetHours: number;
  source: 'offline' | 'saved' | 'online';
}

const PLACE_CACHE_KEY = 'jyotisha_saved_places_v1';
const MAX_CACHED_PLACES = 40;

/**
 * Computes UTC offset in hours from an IANA timezone name using the browser's Intl API.
 * Works offline and needs no third-party timezone library.
 */
export function getUtcOffsetHoursFromTimeZone(timeZone: string | undefined): number | null {
  if (!timeZone) return null;
  if (timeZone === 'Asia/Kolkata' || timeZone === 'Asia/Calcutta') return 5.5;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(new Date());
    const offsetStr = parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
    if (!offsetStr || offsetStr === 'GMT' || offsetStr === 'UTC') return 0;
    const match = offsetStr.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/i);
    if (!match) return null;
    const sign = match[1] === '-' ? -1 : 1;
    const hours = Number(match[2]);
    const mins = match[3] ? Number(match[3]) : 0;
    return sign * (hours + mins / 60);
  } catch {
    return null;
  }
}

function loadCachedPlaces(): PlaceResult[] {
  try {
    const raw = window.localStorage.getItem(PLACE_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is PlaceResult =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.lat === 'number' &&
          typeof item.lon === 'number' &&
          typeof item.tzOffsetHours === 'number'
      )
      .map((item) => ({
        ...item,
        subtitle: typeof item.subtitle === 'string' ? item.subtitle : '',
        source: 'saved' as const,
      }));
  } catch {
    return [];
  }
}

export function savePlaceToCache(place: PlaceResult): void {
  if (place.source === 'offline') return;
  try {
    const existing = loadCachedPlaces().filter(
      (item) =>
        !(
          Math.abs(item.lat - place.lat) < 0.005 &&
          Math.abs(item.lon - place.lon) < 0.005
        )
    );
    const next: PlaceResult[] = [
      { ...place, source: 'saved' as const },
      ...existing,
    ].slice(0, MAX_CACHED_PLACES);
    window.localStorage.setItem(PLACE_CACHE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function searchPlacesOffline(query: string, lang: Language): PlaceResult[] {
  const q = query.trim().toLowerCase();
  const cached = loadCachedPlaces();

  const builtIn: PlaceResult[] = CITY_PRESETS.map((c) => ({
    id: `preset_${c.id}`,
    name: lang === 'or' ? c.label.or : c.label.en,
    subtitle: c.region
      ? lang === 'or'
        ? c.region.or
        : c.region.en
      : '',
    lat: c.lat,
    lon: c.lon,
    tzOffsetHours: c.tzOffsetHours,
    source: 'offline' as const,
  }));

  if (!q) {
    return [...cached.slice(0, 6), ...builtIn.slice(0, 12)];
  }

  const matchedCached = cached.filter((p) =>
    `${p.name} ${p.subtitle}`.toLowerCase().includes(q)
  );

  const matchedBuiltIn = CITY_PRESETS.filter((c) => {
    const haystack = [
      c.label.or,
      c.label.en,
      c.region?.or ?? '',
      c.region?.en ?? '',
      ...(c.aliases ?? []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  }).map((c) => ({
    id: `preset_${c.id}`,
    name: lang === 'or' ? c.label.or : c.label.en,
    subtitle: c.region
      ? lang === 'or'
        ? c.region.or
        : c.region.en
      : '',
    lat: c.lat,
    lon: c.lon,
    tzOffsetHours: c.tzOffsetHours,
    source: 'offline' as const,
  }));

  return [...matchedCached, ...matchedBuiltIn].slice(0, 14);
}

function estimateOffsetFromCoords(lat: number, lon: number, countryCode?: string): number {
  const cc = (countryCode ?? '').toLowerCase();
  if (cc === 'in' || cc === 'lk') return 5.5;
  if (cc === 'np') return 5.75;
  if (cc === 'bd') return 6;
  if (cc === 'pk') return 5;
  if (cc === 'ae') return 4;
  if (cc === 'sg' || cc === 'my') return 8;
  // Rough Indian bounding box fallback when country code is omitted
  if (lat >= 6.5 && lat <= 35.5 && lon >= 68 && lon <= 97.5) return 5.5;
  return Math.round((lon / 15) * 2) / 2;
}

interface OpenMeteoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  admin2?: string;
  timezone?: string;
}

interface NominatimResult {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  address?: {
    village?: string;
    town?: string;
    city?: string;
    county?: string;
    state_district?: string;
    state?: string;
    country?: string;
    country_code?: string;
  };
}

/**
 * Browser-safe online geocoding with zero API keys (works directly on static Cloudflare Pages).
 * Primary: Open-Meteo Geocoding API (fast, CORS-enabled, returns IANA timezone).
 * Fallback: OpenStreetMap Nominatim (great for small Indian villages & localities).
 */
export async function searchPlacesOnline(
  query: string,
  signal?: AbortSignal
): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];

  // 1) Fast CORS-friendly Open-Meteo geocoding
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      q
    )}&count=8&language=en&format=json`;
    const res = await fetch(url, { signal });
    if (res.ok) {
      const data = (await res.json()) as { results?: OpenMeteoResult[] };
      const items = Array.isArray(data.results) ? data.results : [];
      if (items.length > 0) {
        return items.map((item) => {
          const offset =
            getUtcOffsetHoursFromTimeZone(item.timezone) ??
            estimateOffsetFromCoords(item.latitude, item.longitude, item.country_code);
          const subtitleParts = [item.admin2, item.admin1, item.country].filter(
            (p): p is string => Boolean(p && p !== item.name)
          );
          return {
            id: `om_${item.id}`,
            name: item.name,
            subtitle: subtitleParts.join(', '),
            lat: Number(item.latitude.toFixed(4)),
            lon: Number(item.longitude.toFixed(4)),
            tzOffsetHours: offset,
            source: 'online' as const,
          };
        });
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    // Fall through to Nominatim
  }

  // 2) Fallback: OpenStreetMap Nominatim (finds small villages / panchayats)
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      q
    )}&format=jsonv2&addressdetails=1&limit=6`;
    const res = await fetch(url, {
      signal,
      headers: {
        Accept: 'application/json',
      },
    });
    if (res.ok) {
      const items = (await res.json()) as NominatimResult[];
      if (Array.isArray(items) && items.length > 0) {
        return items
          .map((item): PlaceResult | null => {
            const lat = Number(item.lat);
            const lon = Number(item.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
            const addr = item.address;
            const primaryName =
              item.name ||
              addr?.village ||
              addr?.town ||
              addr?.city ||
              item.display_name.split(',')[0]?.trim() ||
              q;
            const subtitleParts = [
              addr?.county || addr?.state_district,
              addr?.state,
              addr?.country,
            ].filter((p): p is string => Boolean(p && p !== primaryName));
            return {
              id: `osm_${item.place_id}`,
              name: primaryName,
              subtitle:
                subtitleParts.join(', ') ||
                item.display_name.split(',').slice(1, 4).join(',').trim(),
              lat: Number(lat.toFixed(4)),
              lon: Number(lon.toFixed(4)),
              tzOffsetHours: estimateOffsetFromCoords(lat, lon, addr?.country_code),
              source: 'online',
            };
          })
          .filter((x): x is PlaceResult => x !== null);
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
  }

  return [];
}
