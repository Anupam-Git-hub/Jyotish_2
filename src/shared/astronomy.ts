/**
 * Shared pure-TypeScript astronomical types and formatting helpers
 * for the Purba Bharatiya Lagna Chart (Swiss Ephemeris WASM).
 */

export type AyanamsaId = 'lahiri' | 'raman' | 'kp' | 'tropical' | 'biraja_custom';

export type EphemerisSource = 'swisseph' | 'swisseph-moseph';

export type NodeKind = 'mean' | 'true';
export type NodeDisplayMode = 'both' | 'mean' | 'true';

export type BodyId =
  | 'lagna'
  | 'sun'
  | 'moon'
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'rahu_mean'
  | 'ketu_mean'
  | 'rahu_true'
  | 'ketu_true';

export interface BodyPosition {
  id: BodyId;
  category: 'ascendant' | 'graha' | 'node';
  nodeKind?: NodeKind;
  tropicalLon: number;
  siderealLon: number;
  rashiIndex: number; // 0 = Mesha .. 11 = Meena
  degInSign: number; // 0..30
  houseFromLagna: number; // 1..12
  nakshatraIndex: number; // 0..26
  pada: number; // 1..4
  retrograde: boolean;
  speedDegPerDay: number | null;
  source: EphemerisSource;
  note?: string;
}

export interface ChartQueryInput {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  tzOffsetHours: number;
  lat: number;
  lon: number;
  ayanamsa: AyanamsaId;
  customOffsetDeg: number; // Used when ayanamsa === 'biraja_custom' (or fine-tune offset)
  includeNodes: boolean;
}

export interface ChartResponse {
  engine: 'swiss';
  swissVersion?: string;
  input: ChartQueryInput;
  utcIso: string;
  utcIsoMinute: string;
  julianDayUT: number;
  julianDayTT: number;
  deltaTSeconds: number;
  gmstDeg: number;
  gastDeg: number;
  lstDeg: number;
  meanObliquityDeg: number;
  trueObliquityDeg: number;
  nutationPsiDeg: number;
  ayanamsaId: AyanamsaId;
  ayanamsaBaseDeg: number;
  customOffsetDeg: number;
  ayanamsaTotalDeg: number;
  polarWarning: boolean;
  tropicalAscendantDeg: number;
  siderealAscendantDeg: number;
  lagna: BodyPosition;
  bodies: BodyPosition[]; // Grahas (7 planets)
  nodes: {
    mean: { rahu: BodyPosition; ketu: BodyPosition };
    true: { rahu: BodyPosition; ketu: BodyPosition };
    deltaRahuArcmin: number; // signed True - Mean in arcminutes
  } | null;
  ephemerisSource: 'swisseph' | 'swisseph-moseph';
  warnings: string[];
  generatedAtIso: string;
}

export function norm360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

/** Shortest signed angle difference (b - a) in (-180, 180] */
export function signedDeltaDeg(a: number, b: number): number {
  return ((b - a + 540) % 360) - 180;
}

export function degToDms(deg: number): { d: number; m: number; s: number } {
  const abs = Math.abs(deg);
  let d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  let m = Math.floor(mFloat);
  let s = Math.round((mFloat - m) * 60);
  if (s >= 60) {
    s = 0;
    m += 1;
  }
  if (m >= 60) {
    m = 0;
    d += 1;
  }
  return { d, m, s };
}

export function formatDms(deg: number, includeSign = false): string {
  const sign = deg < 0 ? '-' : includeSign && deg > 0 ? '+' : '';
  const { d, m, s } = degToDms(deg);
  return `${sign}${String(d).padStart(2, '0')}° ${String(m).padStart(2, '0')}′ ${String(s).padStart(2, '0')}″`;
}

export function formatDm(deg: number): string {
  const { d, m } = degToDms(Math.abs(deg));
  const clampedD = d === 30 ? 29 : d;
  const clampedM = d === 30 ? 59 : m;
  return `${String(clampedD).padStart(2, '0')}° ${String(clampedM).padStart(2, '0')}′`;
}

/** Convert ASCII digits 0-9 to Odia Unicode digits ୦-୯ */
const ODIA_DIGITS = ['୦', '୧', '୨', '୩', '୪', '୫', '୬', '୭', '୮', '୯'];

export function localizeDigits(value: string | number, useOdiaDigits: boolean): string {
  const str = String(value);
  if (!useOdiaDigits) return str;
  return str.replace(/[0-9]/g, (ch) => ODIA_DIGITS[Number(ch)]);
}

/** Parse date (YYYY-MM-DD), time (HH:MM:SS), and fixed tz offset (hours) to exact UTC Date */
export function localToUtcDate(dateStr: string, timeStr: string, tzOffsetHours: number): Date {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const parts = timeStr.split(':').map(Number);
  const h = parts[0] ?? 0;
  const mi = parts[1] ?? 0;
  const s = parts[2] ?? 0;
  const utcMs =
    Date.UTC(y, mo - 1, d, h, mi, s) - Math.round(tzOffsetHours * 3600 * 1000);
  return new Date(utcMs);
}

/** Build a normalized BodyPosition object */
export function buildBodyPosition(params: {
  id: BodyId;
  category: 'ascendant' | 'graha' | 'node';
  nodeKind?: NodeKind;
  tropicalLon: number;
  ayanamsaDeg: number;
  lagnaRashiIndex: number;
  retrograde: boolean;
  speedDegPerDay: number | null;
  source: EphemerisSource;
  note?: string;
}): BodyPosition {
  const trop = norm360(params.tropicalLon);
  const sid = norm360(trop - params.ayanamsaDeg);
  const rashiIndex = Math.floor(sid / 30) % 12;
  const degInSign = sid - rashiIndex * 30;
  const houseFromLagna = ((rashiIndex - params.lagnaRashiIndex + 12) % 12) + 1;
  const nakWidth = 360 / 27;
  const nakshatraIndex = Math.floor(sid / nakWidth) % 27;
  const pada = Math.floor((sid % nakWidth) / (nakWidth / 4)) + 1;

  return {
    id: params.id,
    category: params.category,
    nodeKind: params.nodeKind,
    tropicalLon: trop,
    siderealLon: sid,
    rashiIndex,
    degInSign,
    houseFromLagna,
    nakshatraIndex,
    pada,
    retrograde: params.retrograde,
    speedDegPerDay: params.speedDegPerDay,
    source: params.source,
    note: params.note,
  };
}
