/**
 * Monthly Shubha Muhurta & Shiva Vasa Calendar Engine
 * Scans all days in a given YYYY-MM at sunrise using swisseph-wasm,
 * checking Tithi, Nakshatra, Yoga, Karana (Bhadra), Shiva Vasa,
 * Panchaka, Sarvartha/Amrita/Pushya/Pushkara Yogas, Abhijit/Yamaganda/Gulika,
 * Sankranti & Odia Solar/Lunar Masas, Adhika/Kharamasa, Vratas,
 * Solar/Lunar Eclipses, Planetary Transits, Retrograde/Direct stations,
 * Guru/Shukra Asta (combustion), and optional native Ghataka/Tarabala/Chandrabala.
 */

import { localToUtcDate, norm360, signedDeltaDeg, type AyanamsaId } from './astronomy.ts';
import {
  evaluateShivaVasa,
  GHATAKA_TABLE,
  NITYA_YOGA_NAMES,
  TITHI_NAMES,
  WEEKDAY_NAMES,
  type ShivaVasaEntry,
} from './extendedPanchanga.ts';
import { RASHIS } from './i18n.ts';
import {
  BHADRA_TITHI_15,
  calendarDayDiff,
  DWIPUSHKARA_NAKS,
  GURU_ASTA_ORB_DEG,
  LUNAR_MASA_NAMES,
  ODIA_SOLAR_MASAS,
  PUSHKARA_WEEKDAYS,
  SHUKRA_ASTA_ORB_DIRECT_DEG,
  SHUKRA_ASTA_ORB_RETRO_DEG,
  TRANSIT_PLANET_META,
  TRIPUSHKARA_NAKS,
  type EclipseDayInfo,
  type MonthlyCalendarMeta,
  type MonthlyMajorEvent,
  type SankrantiInfo,
  type VrataTag,
} from './monthlyEvents.ts';
import { getSwissEph } from './swissEngine.ts';

export type MuhurtaPurpose =
  | 'all'
  | 'rudrabhishekam'
  | 'griha_pravesha'
  | 'vivaha'
  | 'namakarana'
  | 'vehicle_property';

export interface MonthlyMuhurtaQuery {
  year: number;
  month: number; // 1..12
  tzOffsetHours: number;
  lat: number;
  lon: number;
  ayanamsa: AyanamsaId;
  customOffsetDeg: number;
  nativeMoonNakIndex?: number; // 0..26 (optional from active chart)
  nativeMoonRashiIndex?: number; // 0..11 (optional from active chart)
}

export interface DayMuhurtaSummary {
  date: string; // YYYY-MM-DD
  dayOfMonth: number;
  weekdayIndex: number; // 0=Sun..6=Sat
  weekdayEn: string;
  weekdayOr: string;
  sunriseTime: string | null;
  sunsetTime: string | null;
  tithiIndex: number; // 0..29
  paksha: 'shukla' | 'krishna';
  tithiNameEn: string;
  tithiNameOr: string;
  tithiEndTime: string;
  nakshatraIndex: number; // 0..26
  nakshatraEndTime: string;
  yogaIndex: number; // 0..26
  yogaNameEn: string;
  yogaNameOr: string;
  isBhadraAtSunrise: boolean;
  isPanchaka: boolean;
  panchakaLabelOr: string | null;
  panchakaLabelEn: string | null;
  isSarvarthaSiddhi: boolean;
  isAmritaSiddhi: boolean;
  isGuruPushya: boolean;
  isRaviPushya: boolean;
  isDwipushkara: boolean;
  isTripushkara: boolean;
  rahuKalam: string | null;
  yamagandaKalam: string | null;
  gulikaKalam: string | null;
  abhijitMuhurta: string | null;
  abhijitCautionWed: boolean;
  moonRashiIndex: number; // 0..11
  sunRashiIndex: number; // 0..11
  isKharamasa: boolean;
  solarMasaOr: string;
  solarMasaShortOr: string;
  solarMasaEn: string;
  solarDay: number;
  lunarMasaOr: string;
  lunarMasaEn: string;
  isAdhikaMasa: boolean;
  isGuruAsta: boolean;
  isShukraAsta: boolean;
  sankranti: SankrantiInfo | null;
  eclipses: EclipseDayInfo[];
  vratas: VrataTag[];
  shivaVasa: ShivaVasaEntry;
  // Personal compatibility against active chart (null if no chart)
  tarabalaNumber: number | null; // 1..9
  tarabalaGood: boolean | null;
  chandrabalaHouse: number | null; // 1..12
  chandrabalaGood: boolean | null;
  ghatakaAlertsOr: string[];
  ghatakaAlertsEn: string[];
  // Reason tags when Kharamasa / Adhika Masa / Tara Asta block major samskaras
  blockReasonsOr: string[];
  blockReasonsEn: string[];
  // Purpose-specific suitabilities
  suitableFor: Record<Exclude<MuhurtaPurpose, 'all'>, boolean>;
}

export interface MonthlyMuhurtaReport {
  days: DayMuhurtaSummary[];
  events: MonthlyMajorEvent[];
  meta: MonthlyCalendarMeta;
}

const UNIX_EPOCH_JD = 2440587.5;
const MS_PER_DAY = 86400000;
const NAK_SPAN = 360 / 27;

// Daytime 1/8th part index (1-based) per weekday (Sun=0..Sat=6)
const RAHU_KALAM_PART = [8, 2, 7, 5, 6, 4, 3];
const YAMAGANDA_PART = [5, 4, 3, 2, 1, 7, 6];
const GULIKA_PART = [7, 6, 5, 4, 3, 2, 1];

// Sarvartha Siddhi Yoga Nakshatras (0-indexed) per weekday (0=Sun..6=Sat)
const SARVARTHA_SIDDHI: ReadonlyArray<ReadonlySet<number>> = [
  new Set([0, 7, 11, 12, 18, 20, 25]), // Sun: Ashwini, Pushya, U.Phalguni, Hasta, Moola, U.Ashadha, U.Bhadrapada
  new Set([3, 4, 7, 16, 21]),          // Mon: Rohini, Mrigashira, Pushya, Anuradha, Shravana
  new Set([0, 2, 8, 25]),              // Tue: Ashwini, Krittika, Ashlesha, U.Bhadrapada
  new Set([2, 3, 4, 12, 16]),          // Wed: Krittika, Rohini, Mrigashira, Hasta, Anuradha
  new Set([0, 6, 7, 16, 26]),          // Thu: Ashwini, Punarvasu, Pushya, Anuradha, Revati
  new Set([0, 6, 16, 21, 26]),         // Fri: Ashwini, Punarvasu, Anuradha, Shravana, Revati
  new Set([3, 14, 21]),                // Sat: Rohini, Swati, Shravana
];

// Amrita Siddhi Yoga Nakshatra per weekday (0=Sun..6=Sat)
const AMRITA_SIDDHI_NAK = [12, 4, 0, 16, 7, 26, 3];

// Classical purpose Nakshatra sets (0..26)
const GRIHA_PRAVESHA_NAKS = new Set([3, 4, 11, 13, 16, 20, 21, 22, 25, 26]);
const VIVAHA_NAKS = new Set([3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26]);
const NAMAKARANA_NAKS = new Set([0, 3, 4, 6, 7, 11, 12, 13, 14, 16, 21, 22, 23, 25, 26]);
const VEHICLE_PROPERTY_NAKS = new Set([0, 3, 6, 7, 12, 13, 14, 16, 21, 22, 26]);

// Rikta Tithis (4, 9, 14 of Shukla/Krishna -> 0-indexed: 3, 8, 13, 18, 23, 28) + Amavasya (29)
const RIKTA_OR_AMAVASYA = new Set([3, 8, 13, 18, 23, 28, 29]);

function jdToLocal(jdUT: number, tzOffsetHours: number): { date: string; time: string } {
  const localMs = (jdUT - UNIX_EPOCH_JD) * MS_PER_DAY + tzOffsetHours * 3600000;
  const d = new Date(localMs);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${mi}` };
}

function getSiderealMode(swe: Awaited<ReturnType<typeof getSwissEph>>, ayanamsa: AyanamsaId): number {
  if (ayanamsa === 'raman') return swe.SE_SIDM_RAMAN;
  if (ayanamsa === 'kp') return swe.SE_SIDM_KRISHNAMURTI;
  return swe.SE_SIDM_LAHIRI;
}

function dayPartWindow(
  srJd: number,
  ssJd: number,
  part1Based: number,
  tzOffsetHours: number
): string {
  const partLen = (ssJd - srJd) / 8;
  const start = srJd + (part1Based - 1) * partLen;
  const end = start + partLen;
  return `${jdToLocal(start, tzOffsetHours).time}–${jdToLocal(end, tzOffsetHours).time}`;
}

function bisectCrossing(
  fn: (jd: number) => number,
  loInit: number,
  hiInit: number,
  target: number,
  iters = 24
): number {
  let lo = loInit;
  let hi = hiInit;
  let loD = signedDeltaDeg(target, fn(lo));
  for (let k = 0; k < iters; k++) {
    const mid = (lo + hi) * 0.5;
    const midD = signedDeltaDeg(target, fn(mid));
    if ((loD <= 0 && midD >= 0) || (loD >= 0 && midD <= 0)) hi = mid;
    else {
      lo = mid;
      loD = midD;
    }
  }
  return (lo + hi) * 0.5;
}

function bisectZero(
  fn: (jd: number) => number,
  loInit: number,
  hiInit: number,
  iters = 24
): number {
  let lo = loInit;
  let hi = hiInit;
  let loV = fn(lo);
  for (let k = 0; k < iters; k++) {
    const mid = (lo + hi) * 0.5;
    const midV = fn(mid);
    if ((loV <= 0 && midV >= 0) || (loV >= 0 && midV <= 0)) hi = mid;
    else {
      lo = mid;
      loV = midV;
    }
  }
  return (lo + hi) * 0.5;
}

interface NewMoonPoint {
  jd: number;
  sunRashi: number;
}

interface LunarSpan {
  startJd: number;
  endJd: number;
  startSunRashi: number;
  isAdhika: boolean;
}

/**
 * Computes full monthly muhurta summary + Sankrantis + Lunar/Solar Masas + Vratas +
 * Eclipses + Transits + Retrograde/Direct stations + Guru/Shukra Asta.
 */
export async function computeMonthlyMuhurtaReport(
  query: MonthlyMuhurtaQuery,
  includeExtras = true
): Promise<MonthlyMuhurtaReport> {
  const swe = await getSwissEph();
  const sidMode = getSiderealMode(swe, query.ayanamsa);
  swe.set_sid_mode(sidMode, 0, 0);

  const getAyan = (jd: number) =>
    query.ayanamsa === 'tropical'
      ? -query.customOffsetDeg
      : (swe.get_ayanamsa_ex_ut(jd, swe.SEFLG_SWIEPH) ?? 0) + query.customOffsetDeg;

  const sunSid = (jd: number) =>
    norm360(swe.calc_ut(jd, swe.SE_SUN, swe.SEFLG_SWIEPH)[0] - getAyan(jd));
  const moonSid = (jd: number) =>
    norm360(swe.calc_ut(jd, swe.SE_MOON, swe.SEFLG_SWIEPH)[0] - getAyan(jd));
  const tithiFn = (jd: number) => norm360(moonSid(jd) - sunSid(jd));
  const yogaFn = (jd: number) => norm360(moonSid(jd) + sunSid(jd));

  const planetIdMap: Record<
    'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn' | 'rahu' | 'ketu',
    number
  > = {
    mars: swe.SE_MARS,
    mercury: swe.SE_MERCURY,
    jupiter: swe.SE_JUPITER,
    venus: swe.SE_VENUS,
    saturn: swe.SE_SATURN,
    rahu: swe.SE_MEAN_NODE,
    ketu: swe.SE_MEAN_NODE,
  };

  const planetSid = (
    id: 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn' | 'rahu' | 'ketu',
    jd: number
  ) => {
    const raw = swe.calc_ut(jd, planetIdMap[id], swe.SEFLG_SWIEPH)[0];
    const lon = id === 'ketu' ? norm360(raw + 180) : raw;
    return norm360(lon - getAyan(jd));
  };

  const planetSpeed = (
    id: 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn',
    jd: number
  ) => swe.calc_ut_ex(jd, planetIdMap[id], swe.SEFLG_SWIEPH | swe.SEFLG_SPEED).xx[3];

  const isPlanetAsta = (planet: 'jupiter' | 'venus', jd: number): boolean => {
    const sLon = sunSid(jd);
    const pLon = planetSid(planet, jd);
    const sep = Math.abs(signedDeltaDeg(sLon, pLon));
    if (planet === 'jupiter') return sep <= GURU_ASTA_ORB_DEG;
    const spd = planetSpeed('venus', jd);
    const orb = spd < 0 ? SHUKRA_ASTA_ORB_RETRO_DEG : SHUKRA_ASTA_ORB_DIRECT_DEG;
    return sep <= orb;
  };

  const findEndCrossing = (
    fn: (jd: number) => number,
    anchor: number,
    target: number
  ): number => {
    const step = 1 / 16; // 1.5h steps across up to 36h
    let prevJd = anchor;
    let prevD = signedDeltaDeg(target, fn(prevJd));
    for (let i = 0; i < 28; i++) {
      const nextJd = prevJd + step;
      const nextD = signedDeltaDeg(target, fn(nextJd));
      if (
        Math.abs(prevD) < 90 &&
        Math.abs(nextD) < 90 &&
        ((prevD <= 0 && nextD >= 0) || (prevD >= 0 && nextD <= 0))
      ) {
        return bisectCrossing(fn, prevJd, nextJd, target, 20);
      }
      prevJd = nextJd;
      prevD = nextD;
    }
    return anchor + 1;
  };

  const daysInMonth = new Date(Date.UTC(query.year, query.month, 0)).getUTCDate();
  const firstDateStr = `${query.year}-${String(query.month).padStart(2, '0')}-01`;
  const lastDateStr = `${query.year}-${String(query.month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
  const jdMonthStart =
    localToUtcDate(firstDateStr, '00:00:00', query.tzOffsetHours).getTime() / MS_PER_DAY +
    UNIX_EPOCH_JD;
  const jdMonthEnd = jdMonthStart + daysInMonth;

  // --- Lunar cycles (Amavasyas) for Purnimanta Masa & Adhika Masa detection ---
  const newMoons: NewMoonPoint[] = [];
  if (includeExtras) {
    let prevJd = jdMonthStart - 45;
    let prevD = signedDeltaDeg(0, tithiFn(prevJd));
    for (let jd = prevJd + 1; jd <= jdMonthEnd + 45; jd += 1) {
      const curD = signedDeltaDeg(0, tithiFn(jd));
      // Crossing 0° forward: moon overtakes sun => signedDeltaDeg(target=0, val) goes from positive (>0 means target<val? wait: signedDeltaDeg(a,b)=b-a)
      // signedDeltaDeg(0, tithi) = norm(-180..180, tithi): passes from negative (-10°=350°) to positive (+10°=10°)
      if (prevD <= 0 && curD >= 0 && Math.abs(prevD) < 60 && Math.abs(curD) < 60) {
        const exactJd = bisectCrossing(tithiFn, prevJd, jd, 0, 24);
        newMoons.push({ jd: exactJd, sunRashi: Math.floor(sunSid(exactJd) / 30) % 12 });
      }
      prevJd = jd;
      prevD = curD;
    }
  }

  const lunarSpans: LunarSpan[] = [];
  for (let i = 0; i < newMoons.length - 1; i++) {
    lunarSpans.push({
      startJd: newMoons[i].jd,
      endJd: newMoons[i + 1].jd,
      startSunRashi: newMoons[i].sunRashi,
      isAdhika: newMoons[i].sunRashi === newMoons[i + 1].sunRashi,
    });
  }

  const getLunarMasaForJd = (
    jd: number,
    paksha: 'shukla' | 'krishna'
  ): { or: string; en: string; isAdhika: boolean } => {
    const span = lunarSpans.find((s) => jd >= s.startJd && jd < s.endJd);
    if (!span) {
      const fallbackIdx = (Math.floor(sunSid(jd) / 30) + 1) % 12;
      return {
        or: LUNAR_MASA_NAMES[fallbackIdx].or,
        en: LUNAR_MASA_NAMES[fallbackIdx].en,
        isAdhika: false,
      };
    }
    if (span.isAdhika) {
      const m = LUNAR_MASA_NAMES[(span.startSunRashi + 1) % 12];
      return {
        or: `ଅଧିକ ${m.or}`,
        en: `Adhika ${m.en}`,
        isAdhika: true,
      };
    }
    const idx =
      paksha === 'shukla'
        ? (span.startSunRashi + 1) % 12
        : (span.startSunRashi + 2) % 12;
    return {
      or: LUNAR_MASA_NAMES[idx].or,
      en: LUNAR_MASA_NAMES[idx].en,
      isAdhika: false,
    };
  };

  // --- Sankrantis in this month (+ previous Sankranti for Odia solar day count) ---
  const sankrantisInMonth: SankrantiInfo[] = [];
  const sankrantiByDate = new Map<string, SankrantiInfo>();
  let lastSankrantiBeforeMonth: { rashiIndex: number; date: string } | null = null;

  const buildSankrantiInfo = (rashiIndex: number, exactJd: number): SankrantiInfo => {
    const meta = ODIA_SOLAR_MASAS[rashiIndex];
    const loc = jdToLocal(exactJd, query.tzOffsetHours);
    const pStart = jdToLocal(exactJd - meta.punyaBeforeHours / 24, query.tzOffsetHours);
    const pEnd = jdToLocal(exactJd + meta.punyaAfterHours / 24, query.tzOffsetHours);
    const mStart = jdToLocal(exactJd - 40 / 1440, query.tzOffsetHours);
    const mEnd = jdToLocal(exactJd + 40 / 1440, query.tzOffsetHours);
    const punyaRange = `${pStart.time}–${pEnd.time}`;
    const afterSunset = loc.time >= '18:00' || loc.time < '05:00';
    return {
      rashiIndex,
      nameOr: meta.sankrantiOr,
      nameEn: meta.sankrantiEn,
      solarMasaOr: meta.masaOr,
      solarMasaEn: meta.masaEn,
      date: loc.date,
      time: loc.time,
      punyaKalaOr: afterSunset
        ? `ପୁଣ୍ୟ କାଳ: ପରଦିନ ସକାଳ (ସଂକ୍ରାନ୍ତି ${loc.time})`
        : `ପୁଣ୍ୟ କାଳ: ${punyaRange}`,
      punyaKalaEn: afterSunset
        ? `Punya Kala: next morning (ingress ${loc.time})`
        : `Punya Kala: ${punyaRange}`,
      mahaPunyaKala: `${mStart.time}–${mEnd.time}`,
      specialNoteOr: meta.specialOr,
      specialNoteEn: meta.specialEn,
    };
  };

  if (includeExtras) {
    // Scan from 35 days before month start to 1 day after month end
    const scanStart = jdMonthStart - 35;
    let prevR = Math.floor(sunSid(scanStart) / 30) % 12;
    for (let jd = scanStart + 1; jd <= jdMonthEnd + 1; jd += 1) {
      const curR = Math.floor(sunSid(jd) / 30) % 12;
      if (curR !== prevR) {
        const exactJd = bisectCrossing(sunSid, jd - 1, jd, curR * 30, 24);
        const loc = jdToLocal(exactJd, query.tzOffsetHours);
        if (loc.date < firstDateStr) {
          lastSankrantiBeforeMonth = { rashiIndex: curR, date: loc.date };
        } else if (loc.date <= lastDateStr) {
          const info = buildSankrantiInfo(curR, exactJd);
          sankrantisInMonth.push(info);
          sankrantiByDate.set(loc.date, info);
        }
      }
      prevR = curR;
    }
  }

  // --- Eclipses in this month (Solar & Lunar, global + local visibility) ---
  const eclipsesInMonth: EclipseDayInfo[] = [];
  const eclipsesByDate = new Map<string, EclipseDayInfo[]>();
  const pushEclipse = (info: EclipseDayInfo) => {
    eclipsesInMonth.push(info);
    const list = eclipsesByDate.get(info.date) ?? [];
    list.push(info);
    eclipsesByDate.set(info.date, list);
  };

  if (includeExtras) {
    // Solar eclipses
    let sCursor = jdMonthStart - 1.5;
    for (let guard = 0; guard < 3; guard++) {
      const res = swe.sol_eclipse_when_glob(sCursor, swe.SEFLG_SWIEPH, 0, 0);
      if (!res || !res.tret || !Number.isFinite(res.tret[0]) || res.tret[0] <= 0) break;
      const maxJd = res.tret[0];
      if (maxJd > jdMonthEnd + 1.5) break;
      const locMax = jdToLocal(maxJd, query.tzOffsetHours);
      if (locMax.date >= firstDateStr && locMax.date <= lastDateStr) {
        const rf = res.retFlag;
        let subTypeOr = 'ଆଂଶିକ';
        let subTypeEn = 'Partial';
        if ((rf & swe.SE_ECL_ANNULAR_TOTAL) !== 0) {
          subTypeOr = 'ବଳୟ-ପୂର୍ଣ୍ଣ';
          subTypeEn = 'Hybrid';
        } else if ((rf & swe.SE_ECL_TOTAL) !== 0) {
          subTypeOr = 'ପୂର୍ଣ୍ଣ';
          subTypeEn = 'Total';
        } else if ((rf & swe.SE_ECL_ANNULAR) !== 0) {
          subTypeOr = 'ବଳୟ';
          subTypeEn = 'Annular';
        }

        const how = swe.sol_eclipse_how(maxJd, swe.SEFLG_SWIEPH, [query.lon, query.lat, 0]);
        const locallyVisible = Boolean(
          how && (how.retFlag & swe.SE_ECL_VISIBLE) !== 0 && how.attr[0] > 0
        );
        const magnitude =
          how && Number.isFinite(how.attr[0]) && how.attr[0] > 0 ? how.attr[0] : undefined;

        let beginTime: string | undefined;
        let endTime: string | undefined;
        let effectiveMaxTime = locMax.time;
        if (locallyVisible) {
          const locRes = swe.sol_eclipse_when_loc(
            maxJd - 0.5,
            swe.SEFLG_SWIEPH,
            [query.lon, query.lat, 0],
            0
          );
          if (locRes && locRes.tret) {
            if (locRes.tret[1] > 1000) beginTime = jdToLocal(locRes.tret[1], query.tzOffsetHours).time;
            if (locRes.tret[0] > 1000) effectiveMaxTime = jdToLocal(locRes.tret[0], query.tzOffsetHours).time;
            if (locRes.tret[4] > 1000) endTime = jdToLocal(locRes.tret[4], query.tzOffsetHours).time;
          }
        } else {
          if (res.tret[2] > 1000) beginTime = jdToLocal(res.tret[2], query.tzOffsetHours).time;
          if (res.tret[3] > 1000) endTime = jdToLocal(res.tret[3], query.tzOffsetHours).time;
        }

        pushEclipse({
          type: 'solar',
          subTypeOr,
          subTypeEn,
          date: locMax.date,
          maxTime: effectiveMaxTime,
          beginTime,
          endTime,
          locallyVisible,
          magnitude,
          sutakaNoteOr: locallyVisible
            ? 'ଏଠାରେ ଦୃଶ୍ୟମାନ · ଗ୍ରହଣ ଆରମ୍ଭର ୧୨ ଘଣ୍ଟା ପୂର୍ବରୁ ସୂତକ ଲାଗୁ'
            : 'ଏଠାରେ ଅଦୃଶ୍ୟ (ସୂତକ ନିୟମ ଲାଗୁ ନୁହେଁ)',
          sutakaNoteEn: locallyVisible
            ? 'Visible locally · Sutaka begins 12h before first contact'
            : 'Not visible locally (no Sutaka observance)',
        });
      }
      sCursor = maxJd + 20;
    }

    // Lunar eclipses
    let lCursor = jdMonthStart - 1.5;
    for (let guard = 0; guard < 3; guard++) {
      const res = swe.lun_eclipse_when(lCursor, swe.SEFLG_SWIEPH, 0, 0);
      if (!res || !res.tret || !Number.isFinite(res.tret[0]) || res.tret[0] <= 0) break;
      const maxJd = res.tret[0];
      if (maxJd > jdMonthEnd + 1.5) break;
      const locMax = jdToLocal(maxJd, query.tzOffsetHours);
      if (locMax.date >= firstDateStr && locMax.date <= lastDateStr) {
        const rf = res.retFlag;
        let subTypeOr = 'ଉପଛାୟା';
        let subTypeEn = 'Penumbral';
        if ((rf & swe.SE_ECL_TOTAL) !== 0) {
          subTypeOr = 'ପୂର୍ଣ୍ଣ';
          subTypeEn = 'Total';
        } else if ((rf & swe.SE_ECL_PARTIAL) !== 0) {
          subTypeOr = 'ଆଂଶିକ';
          subTypeEn = 'Partial';
        }

        const how = swe.lun_eclipse_how(maxJd, swe.SEFLG_SWIEPH, [query.lon, query.lat, 0]);
        const locallyVisible = Boolean(
          how &&
            (how.retFlag & swe.SE_ECL_VISIBLE) !== 0 &&
            (how.attr[0] > 0 || how.attr[1] > 0)
        );
        const magVal =
          how && Number.isFinite(how.attr[0]) && how.attr[0] > 0
            ? how.attr[0]
            : how && Number.isFinite(how.attr[1]) && how.attr[1] > 0
              ? how.attr[1]
              : undefined;

        const isPenumbral = subTypeEn === 'Penumbral';
        const rawBeg = isPenumbral ? res.tret[6] : res.tret[2] > 1000 ? res.tret[2] : res.tret[6];
        const rawEnd = isPenumbral ? res.tret[7] : res.tret[3] > 1000 ? res.tret[3] : res.tret[7];
        const beginTime = rawBeg > 1000 ? jdToLocal(rawBeg, query.tzOffsetHours).time : undefined;
        const endTime = rawEnd > 1000 ? jdToLocal(rawEnd, query.tzOffsetHours).time : undefined;

        pushEclipse({
          type: 'lunar',
          subTypeOr,
          subTypeEn,
          date: locMax.date,
          maxTime: locMax.time,
          beginTime,
          endTime,
          locallyVisible,
          magnitude: magVal,
          sutakaNoteOr: isPenumbral
            ? 'ଉପଛାୟା ଗ୍ରହଣ (ସାଧାରଣତଃ ସୂତକ ଲାଗୁ ନୁହେଁ)'
            : locallyVisible
              ? 'ଏଠାରେ ଦୃଶ୍ୟମାନ · ଗ୍ରହଣ ଆରମ୍ଭର ୯ ଘଣ୍ଟା ପୂର୍ବରୁ ସୂତକ ଲାଗୁ'
              : 'ଏଠାରେ ଅଦୃଶ୍ୟ (ସୂତକ ନିୟମ ଲାଗୁ ନୁହେଁ)',
          sutakaNoteEn: isPenumbral
            ? 'Penumbral eclipse (traditionally no Sutaka)'
            : locallyVisible
              ? 'Visible locally · Sutaka begins 9h before partial contact'
              : 'Not visible locally (no Sutaka observance)',
        });
      }
      lCursor = maxJd + 20;
    }
  }

  // --- Major events list builder ---
  const events: MonthlyMajorEvent[] = [];

  for (const s of sankrantisInMonth) {
    events.push({
      id: `sankranti-${s.date}-${s.rashiIndex}`,
      date: s.date,
      dayOfMonth: Number(s.date.slice(8, 10)),
      time: s.time,
      category: 'solar',
      kind: 'sankranti',
      titleOr: s.nameOr,
      titleEn: s.nameEn,
      detailOr: `${s.solarMasaOr} ମାସ ଆରମ୍ଭ · ${s.punyaKalaOr}${s.specialNoteOr ? ` · ${s.specialNoteOr}` : ''}`,
      detailEn: `${s.solarMasaEn} Masa begins · ${s.punyaKalaEn}${s.specialNoteEn ? ` · ${s.specialNoteEn}` : ''}`,
      severity: 'sacred',
    });
  }

  for (const e of eclipsesInMonth) {
    const titleOr = `${e.subTypeOr} ${e.type === 'solar' ? 'ସୂର୍ଯ୍ୟ ଗ୍ରହଣ' : 'ଚନ୍ଦ୍ର ଗ୍ରହଣ'}`;
    const titleEn = `${e.subTypeEn} ${e.type === 'solar' ? 'Solar Eclipse' : 'Lunar Eclipse'}`;
    const win =
      e.beginTime && e.endTime ? `${e.beginTime}–${e.endTime}` : e.maxTime;
    events.push({
      id: `eclipse-${e.type}-${e.date}`,
      date: e.date,
      dayOfMonth: Number(e.date.slice(8, 10)),
      time: e.maxTime,
      endTime: e.endTime,
      category: 'eclipse',
      kind: e.type === 'solar' ? 'solar_eclipse' : 'lunar_eclipse',
      titleOr,
      titleEn,
      detailOr: `${win} · ${e.sutakaNoteOr}`,
      detailEn: `${win} · ${e.sutakaNoteEn}`,
      severity: e.locallyVisible ? 'alert' : 'caution',
    });
  }

  // --- Planetary Transits, Retrograde/Direct Stations, Guru/Shukra Asta transitions ---
  if (includeExtras) {
    for (const pm of TRANSIT_PLANET_META) {
      for (let d = 0; d < daysInMonth; d++) {
        const jd0 = jdMonthStart + d;
        const jd1 = jd0 + 1;
        const r0 = Math.floor(planetSid(pm.id, jd0) / 30) % 12;
        const r1 = Math.floor(planetSid(pm.id, jd1) / 30) % 12;
        if (r0 !== r1) {
          // Determine target boundary: forward crosses r1*30; retrograde crosses r0*30
          const fwd = (r1 - r0 + 12) % 12 === 1;
          const target = (fwd ? r1 : r0) * 30;
          const crossJd = bisectCrossing((jd) => planetSid(pm.id, jd), jd0, jd1, target, 22);
          const loc = jdToLocal(crossJd, query.tzOffsetHours);
          if (loc.date >= firstDateStr && loc.date <= lastDateStr) {
            events.push({
              id: `transit-${pm.id}-${loc.date}-${r1}`,
              date: loc.date,
              dayOfMonth: Number(loc.date.slice(8, 10)),
              time: loc.time,
              category: 'planet',
              kind: 'planet_transit',
              titleOr: `${pm.or} ${RASHIS[r1].or} ରାଶି ପ୍ରବେଶ`,
              titleEn: `${pm.en} enters ${RASHIS[r1].en}`,
              detailOr: `${RASHIS[r0].or} → ${RASHIS[r1].or}`,
              detailEn: `${RASHIS[r0].en} → ${RASHIS[r1].en}`,
              severity:
                pm.id === 'jupiter' || pm.id === 'saturn' || pm.id === 'rahu' || pm.id === 'ketu'
                  ? 'sacred'
                  : 'caution',
            });
          }
        }

        if (pm.canRetrograde) {
          const sp0 = planetSpeed(pm.id as 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn', jd0);
          const sp1 = planetSpeed(pm.id as 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn', jd1);
          if ((sp0 > 0 && sp1 < 0) || (sp0 < 0 && sp1 > 0)) {
            const stJd = bisectZero(
              (jd) => planetSpeed(pm.id as 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn', jd),
              jd0,
              jd1,
              22
            );
            const loc = jdToLocal(stJd, query.tzOffsetHours);
            if (loc.date >= firstDateStr && loc.date <= lastDateStr) {
              const goingRetro = sp1 < 0;
              events.push({
                id: `station-${pm.id}-${loc.date}-${goingRetro ? 'r' : 'd'}`,
                date: loc.date,
                dayOfMonth: Number(loc.date.slice(8, 10)),
                time: loc.time,
                category: 'planet',
                kind: goingRetro ? 'planet_retrograde' : 'planet_direct',
                titleOr: goingRetro ? `${pm.or} ବକ୍ରୀ ଆରମ୍ଭ` : `${pm.or} ମାର୍ଗୀ (ସିଧା ଗତି)`,
                titleEn: goingRetro ? `${pm.en} turns Retrograde` : `${pm.en} turns Direct`,
                severity: 'caution',
              });
            }
          }
        }
      }
    }

    // Guru & Shukra Asta transitions
    for (const body of ['jupiter', 'venus'] as const) {
      for (let d = 0; d < daysInMonth; d++) {
        const jd0 = jdMonthStart + d;
        const jd1 = jd0 + 1;
        const a0 = isPlanetAsta(body, jd0);
        const a1 = isPlanetAsta(body, jd1);
        if (a0 !== a1) {
          const loc = jdToLocal(jd0 + 0.5, query.tzOffsetHours);
          const isGuru = body === 'jupiter';
          const starting = a1;
          events.push({
            id: `asta-${body}-${loc.date}-${starting ? 's' : 'e'}`,
            date: loc.date,
            dayOfMonth: Number(loc.date.slice(8, 10)),
            category: 'planet',
            kind: isGuru
              ? starting
                ? 'guru_asta_start'
                : 'guru_asta_end'
              : starting
                ? 'shukra_asta_start'
                : 'shukra_asta_end',
            titleOr: isGuru
              ? starting
                ? 'ଗୁରୁ ଅସ୍ତ ଆରମ୍ଭ'
                : 'ଗୁରୁ ଉଦୟ (ଅସ୍ତ ସମାପ୍ତ)'
              : starting
                ? 'ଶୁକ୍ର ଅସ୍ତ ଆରମ୍ଭ'
                : 'ଶୁକ୍ର ଉଦୟ (ଅସ୍ତ ସମାପ୍ତ)',
            titleEn: isGuru
              ? starting
                ? 'Guru Asta (Combustion) begins'
                : 'Guru Udaya (Combustion ends)'
              : starting
                ? 'Shukra Asta (Combustion) begins'
                : 'Shukra Udaya (Combustion ends)',
            detailOr: starting
              ? 'ବିବାହ, ଗୃହ ପ୍ରବେଶ ଓ ବ୍ରତ ଆଦି ଶୁଭ କାର୍ଯ୍ୟ ବର୍ଜ୍ୟ'
              : 'ଶୁଭ କାର୍ଯ୍ୟ ପାଇଁ ଅନୁକୂଳ ସମୟ ଆରମ୍ଭ',
            detailEn: starting
              ? 'Avoid Vivaha, Griha Pravesha & Upanayana'
              : 'Combustion lifts for auspicious ceremonies',
            severity: starting ? 'alert' : 'auspicious',
          });
        }
      }
    }
  }

  // --- Per-day sunrise scan ---
  const rsmiRise = swe.SE_CALC_RISE;
  const rsmiSet = swe.SE_CALC_SET;
  const results: DayMuhurtaSummary[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${query.year}-${String(query.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const midUtc = localToUtcDate(dateStr, '00:00:00', query.tzOffsetHours);
    const jdMidnight = midUtc.getTime() / MS_PER_DAY + UNIX_EPOCH_JD;

    const riseRes = swe.rise_trans(
      jdMidnight,
      swe.SE_SUN,
      '',
      swe.SEFLG_SWIEPH,
      rsmiRise,
      [query.lon, query.lat, 0],
      1013.25,
      25
    );
    const srJd = riseRes && Number.isFinite(riseRes[0]) ? riseRes[0] : null;
    const setRes =
      srJd !== null
        ? swe.rise_trans(
            srJd,
            swe.SE_SUN,
            '',
            swe.SEFLG_SWIEPH,
            rsmiSet,
            [query.lon, query.lat, 0],
            1013.25,
            25
          )
        : null;
    const ssJd = setRes && Number.isFinite(setRes[0]) ? setRes[0] : null;

    const evalJd = srJd ?? jdMidnight + 0.25; // sunrise or 06:00 local
    const sunriseTime = srJd ? jdToLocal(srJd, query.tzOffsetHours).time : null;
    const sunsetTime = ssJd ? jdToLocal(ssJd, query.tzOffsetHours).time : null;

    const localMs = (evalJd - UNIX_EPOCH_JD) * MS_PER_DAY + query.tzOffsetHours * 3600000;
    const weekdayIndex = new Date(localMs).getUTCDay();

    // Tithi, Nakshatra, Yoga, Karana at sunrise
    const tVal = tithiFn(evalJd);
    const mLon = moonSid(evalJd);
    const sLon = sunSid(evalJd);
    const yVal = yogaFn(evalJd);

    const tithiIndex = Math.floor(tVal / 12) % 30;
    const tithi15 = (tithiIndex % 15) + 1;
    const paksha = tithiIndex < 15 ? 'shukla' : 'krishna';
    const nakshatraIndex = Math.floor(mLon / NAK_SPAN) % 27;
    const yogaIndex = Math.floor(yVal / NAK_SPAN) % 27;
    const halfIdx = Math.floor(tVal / 6) % 60;
    const karanaCyclic = halfIdx === 0 ? 10 : halfIdx >= 57 ? halfIdx - 50 : (halfIdx - 1) % 7;
    const isBhadraAtSunrise = karanaCyclic === 6;

    const tEndJd = findEndCrossing(tithiFn, evalJd, ((tithiIndex + 1) % 30) * 12);
    const nEndJd = findEndCrossing(moonSid, evalJd, ((nakshatraIndex + 1) % 27) * NAK_SPAN);
    const tEndLocal = jdToLocal(tEndJd, query.tzOffsetHours);
    const nEndLocal = jdToLocal(nEndJd, query.tzOffsetHours);

    const shivaVasa = evaluateShivaVasa(
      tithiIndex,
      dateStr,
      sunriseTime ?? '06:00',
      tEndLocal.date,
      tEndLocal.time
    );

    // Panchaka: Moon from Dhanishta 2nd half (293°20') to Revati end (360°)
    const isPanchaka = mLon >= 293 + 1 / 3;
    let panchakaLabelOr: string | null = null;
    let panchakaLabelEn: string | null = null;
    if (isPanchaka) {
      const pMap: Record<number, { or: string; en: string }> = {
        0: { or: 'ରୋଗ ପଞ୍ଚକ', en: 'Roga Panchaka' },
        1: { or: 'ରାଜ ପଞ୍ଚକ', en: 'Raja Panchaka' },
        2: { or: 'ଅଗ୍ନି ପଞ୍ଚକ', en: 'Agni Panchaka' },
        3: { or: 'ପଞ୍ଚକ (ସହନୀୟ)', en: 'Panchaka (Mild)' },
        4: { or: 'ପଞ୍ଚକ (ସହନୀୟ)', en: 'Panchaka (Mild)' },
        5: { or: 'ଚୋର ପଞ୍ଚକ', en: 'Chora Panchaka' },
        6: { or: 'ମୃତ୍ୟୁ ପଞ୍ଚକ', en: 'Mrityu Panchaka' },
      };
      panchakaLabelOr = pMap[weekdayIndex].or;
      panchakaLabelEn = pMap[weekdayIndex].en;
    }

    const isSarvarthaSiddhi = SARVARTHA_SIDDHI[weekdayIndex].has(nakshatraIndex);
    const isAmritaSiddhi = AMRITA_SIDDHI_NAK[weekdayIndex] === nakshatraIndex;
    const isGuruPushya = weekdayIndex === 4 && nakshatraIndex === 7;
    const isRaviPushya = weekdayIndex === 0 && nakshatraIndex === 7;
    const isPushkaraBase = PUSHKARA_WEEKDAYS.has(weekdayIndex) && BHADRA_TITHI_15.has(tithi15);
    const isDwipushkara = isPushkaraBase && DWIPUSHKARA_NAKS.has(nakshatraIndex);
    const isTripushkara = isPushkaraBase && TRIPUSHKARA_NAKS.has(nakshatraIndex);

    // Day time windows
    let rahuKalam: string | null = null;
    let yamagandaKalam: string | null = null;
    let gulikaKalam: string | null = null;
    let abhijitMuhurta: string | null = null;
    const abhijitCautionWed = weekdayIndex === 3;
    if (srJd !== null && ssJd !== null && ssJd > srJd) {
      rahuKalam = dayPartWindow(srJd, ssJd, RAHU_KALAM_PART[weekdayIndex], query.tzOffsetHours);
      yamagandaKalam = dayPartWindow(srJd, ssJd, YAMAGANDA_PART[weekdayIndex], query.tzOffsetHours);
      gulikaKalam = dayPartWindow(srJd, ssJd, GULIKA_PART[weekdayIndex], query.tzOffsetHours);
      const dayLen = ssJd - srJd;
      const midDay = srJd + dayLen * 0.5;
      const halfAbh = dayLen / 30;
      abhijitMuhurta = `${jdToLocal(midDay - halfAbh, query.tzOffsetHours).time}–${jdToLocal(midDay + halfAbh, query.tzOffsetHours).time}`;
    }

    const moonRashiIndex = Math.floor(mLon / 30) % 12;
    const sunRashiIndex = Math.floor(sLon / 30) % 12;
    const isKharamasa = sunRashiIndex === 8 || sunRashiIndex === 11;

    const daySankranti = sankrantiByDate.get(dateStr) ?? null;
    const dayEclipses = eclipsesByDate.get(dateStr) ?? [];

    // Odia Solar Masa & Day (on Sankranti day itself, align Masa label with the entering Rashi)
    const effectiveSolarRashi = daySankranti ? daySankranti.rashiIndex : sunRashiIndex;
    const solarMeta = ODIA_SOLAR_MASAS[effectiveSolarRashi];
    let solarDay = 1;
    if (includeExtras) {
      // Find latest Sankranti date <= dateStr
      let refDate = lastSankrantiBeforeMonth?.date ?? null;
      for (const s of sankrantisInMonth) {
        if (s.date <= dateStr) {
          refDate = s.date;
        }
      }
      if (refDate) {
        solarDay = Math.max(1, calendarDayDiff(dateStr, refDate) + 1);
      }
      if (daySankranti) {
        solarDay = 1;
      }
    }

    const lunarInfo = includeExtras
      ? getLunarMasaForJd(evalJd, paksha)
      : { or: solarMeta.masaOr, en: solarMeta.masaEn, isAdhika: false };

    const isGuruAsta = includeExtras ? isPlanetAsta('jupiter', evalJd) : false;
    const isShukraAsta = includeExtras ? isPlanetAsta('venus', evalJd) : false;

    // --- Core Vratas (authentic classical timing rules) ---
    const vratas: VrataTag[] = [];
    if (includeExtras) {
      const middayJd = srJd !== null && ssJd !== null ? srJd + (ssJd - srJd) * 0.5 : evalJd + 0.25;
      const pradoshaJd = ssJd !== null ? ssJd + 72 / 1440 : evalJd + 0.55; // sunset + 1h12m
      const nishitaJd = ssJd !== null ? ssJd + 0.25 : jdMidnight + 1; // approx midnight

      const tithiAtMidday = Math.floor(tithiFn(middayJd) / 12) % 30;
      const tithiAtPradosha = Math.floor(tithiFn(pradoshaJd) / 12) % 30;
      const tithiAtEvening = Math.floor(tithiFn(ssJd !== null ? ssJd + 2 / 24 : evalJd + 0.58) / 12) % 30;
      const tithiAtNishita = Math.floor(tithiFn(nishitaJd) / 12) % 30;

      // Ekadashi
      if (tithiIndex === 10) {
        vratas.push({
          kind: 'ekadashi',
          labelOr: 'ଶୁକ୍ଳ ଏକାଦଶୀ',
          labelEn: 'Shukla Ekadashi',
          noteOr: `ତିଥି ଅନ୍ତ: ${tEndLocal.time}`,
          noteEn: `Ends ${tEndLocal.time}`,
        });
      } else if (tithiIndex === 25) {
        vratas.push({
          kind: 'ekadashi',
          labelOr: 'କୃଷ୍ଣ ଏକାଦଶୀ',
          labelEn: 'Krishna Ekadashi',
          noteOr: `ତିଥି ଅନ୍ତ: ${tEndLocal.time}`,
          noteEn: `Ends ${tEndLocal.time}`,
        });
      }

      // Purnima (sunrise or evening full moon)
      if (tithiIndex === 14 || (tithiIndex !== 14 && tithiAtEvening === 14)) {
        vratas.push({
          kind: 'purnima',
          labelOr: 'ପୂର୍ଣ୍ଣିମା',
          labelEn: 'Purnima',
          noteOr: tithiIndex === 14 ? `ତିଥି ଅନ୍ତ: ${tEndLocal.time}` : 'ସନ୍ଧ୍ୟାରେ ପୂର୍ଣ୍ଣିମା',
          noteEn: tithiIndex === 14 ? `Ends ${tEndLocal.time}` : 'Evening Purnima',
        });
      }

      // Amavasya (with Somavati / Shanischari check)
      if (tithiIndex === 29 || (tithiIndex !== 29 && tithiAtMidday === 29)) {
        const isSoma = weekdayIndex === 1;
        const isShani = weekdayIndex === 6;
        vratas.push({
          kind: 'amavasya',
          labelOr: isSoma
            ? 'ସୋମବତୀ ଅମାବାସ୍ୟା'
            : isShani
              ? 'ଶନିଶ୍ଚରୀ ଅମାବାସ୍ୟା'
              : 'ଅମାବାସ୍ୟା',
          labelEn: isSoma
            ? 'Somavati Amavasya'
            : isShani
              ? 'Shanischari Amavasya'
              : 'Amavasya',
          noteOr: tithiIndex === 29 ? `ତିଥି ଅନ୍ତ: ${tEndLocal.time}` : 'ମଧ୍ୟାହ୍ନରେ ଅମାବାସ୍ୟା',
          noteEn: tithiIndex === 29 ? `Ends ${tEndLocal.time}` : 'Midday Amavasya',
        });
      }

      // Pradosha Vrata (Trayodashi at sunset + 72m; if consecutive days overlap, keep the primary evening)
      const prevPradoshaTithi = Math.floor(tithiFn(pradoshaJd - 1) / 12) % 30;
      const isPrimaryPradosha =
        (tithiAtPradosha === 12 || tithiAtPradosha === 27) &&
        prevPradoshaTithi !== tithiAtPradosha;
      if (isPrimaryPradosha) {
        const prefixOr =
          weekdayIndex === 1 ? 'ସୋମ ' : weekdayIndex === 2 ? 'ଭୌମ ' : weekdayIndex === 6 ? 'ଶନି ' : '';
        const prefixEn =
          weekdayIndex === 1 ? 'Soma ' : weekdayIndex === 2 ? 'Bhauma ' : weekdayIndex === 6 ? 'Shani ' : '';
        vratas.push({
          kind: 'pradosha',
          labelOr: `${prefixOr}ପ୍ରଦୋଷ ବ୍ରତ`,
          labelEn: `${prefixEn}Pradosha Vrata`,
          noteOr: tithiAtPradosha === 12 ? 'ଶୁକ୍ଳ ତ୍ରୟୋଦଶୀ ସନ୍ଧ୍ୟା' : 'କୃଷ୍ଣ ତ୍ରୟୋଦଶୀ ସନ୍ଧ୍ୟା',
          noteEn: tithiAtPradosha === 12 ? 'Shukla Trayodashi evening' : 'Krishna Trayodashi evening',
        });
      }

      // Sankashti Chaturthi (Krishna Chaturthi at moonrise/evening)
      if (tithiAtEvening === 18) {
        vratas.push({
          kind: 'sankashti_chaturthi',
          labelOr: 'ସଙ୍କଷ୍ଟୀ ଚତୁର୍ଥୀ',
          labelEn: 'Sankashti Chaturthi',
        });
      }

      // Vinayaka Chaturthi (Shukla Chaturthi at midday)
      if (tithiAtMidday === 3) {
        vratas.push({
          kind: 'vinayaka_chaturthi',
          labelOr: 'ବିନାୟକ ଚତୁର୍ଥୀ',
          labelEn: 'Vinayaka Chaturthi',
        });
      }

      // Masik Shivaratri (Krishna Chaturdashi at Nishita)
      if (tithiAtNishita === 28) {
        vratas.push({
          kind: 'masik_shivaratri',
          labelOr: 'ମାସିକ ଶିବରାତ୍ରି',
          labelEn: 'Masik Shivaratri',
        });
      }

      // Push Vrata & Pushya/Pushkara highlights into monthly events strip
      for (const v of vratas) {
        events.push({
          id: `vrata-${v.kind}-${dateStr}`,
          date: dateStr,
          dayOfMonth: day,
          category: 'vrata',
          kind: v.kind,
          titleOr: v.labelOr,
          titleEn: v.labelEn,
          detailOr: v.noteOr,
          detailEn: v.noteEn,
          severity: 'sacred',
        });
      }

      if (isGuruPushya) {
        events.push({
          id: `guru-pushya-${dateStr}`,
          date: dateStr,
          dayOfMonth: day,
          category: 'yoga',
          kind: 'guru_pushya',
          titleOr: 'ଗୁରୁ-ପୁଷ୍ୟା ଯୋଗ',
          titleEn: 'Guru-Pushya Yoga',
          detailOr: 'ସୁନା, ସମ୍ପତ୍ତି ଓ ଶୁଭ ଆରମ୍ଭ ପାଇଁ ଅତ୍ୟନ୍ତ ଶୁଭ',
          detailEn: 'Rare auspicious yoga for gold, property & new ventures',
          severity: 'auspicious',
        });
      } else if (isRaviPushya) {
        events.push({
          id: `ravi-pushya-${dateStr}`,
          date: dateStr,
          dayOfMonth: day,
          category: 'yoga',
          kind: 'ravi_pushya',
          titleOr: 'ରବି-ପୁଷ୍ୟା ଯୋଗ',
          titleEn: 'Ravi-Pushya Yoga',
          detailOr: 'ଶୁଭ କାର୍ଯ୍ୟ ଓ ମନ୍ତ୍ର ସାଧନା ପାଇଁ ବିଶେଷ ଦିନ',
          detailEn: 'Highly auspicious for mantra, healing & fresh starts',
          severity: 'auspicious',
        });
      }

      if (isDwipushkara) {
        events.push({
          id: `dwipushkara-${dateStr}`,
          date: dateStr,
          dayOfMonth: day,
          category: 'yoga',
          kind: 'dwipushkara',
          titleOr: 'ଦ୍ୱିପୁଷ୍କର ଯୋଗ',
          titleEn: 'Dwipushkara Yoga',
          detailOr: 'ଏହି ଦିନର ଶୁଭ/ଅଶୁଭ ଫଳ ଦ୍ୱିଗୁଣିତ ହୁଏ',
          detailEn: 'Results (good or loss) tend to repeat twice',
          severity: 'caution',
        });
      } else if (isTripushkara) {
        events.push({
          id: `tripushkara-${dateStr}`,
          date: dateStr,
          dayOfMonth: day,
          category: 'yoga',
          kind: 'tripushkara',
          titleOr: 'ତ୍ରିପୁଷ୍କର ଯୋଗ',
          titleEn: 'Tripushkara Yoga',
          detailOr: 'ଏହି ଦିନର ଶୁଭ/ଅଶୁଭ ଫଳ ତ୍ରିଗୁଣିତ ହୁଏ',
          detailEn: 'Results (good or loss) tend to repeat thrice',
          severity: 'caution',
        });
      }
    }

    // Personal Tarabala, Chandrabala & Ghataka checks
    let tarabalaNumber: number | null = null;
    let tarabalaGood: boolean | null = null;
    if (query.nativeMoonNakIndex !== undefined) {
      const delta = (nakshatraIndex - query.nativeMoonNakIndex + 27) % 27;
      tarabalaNumber = (delta % 9) + 1;
      tarabalaGood = [2, 4, 6, 8, 9].includes(tarabalaNumber);
    }

    let chandrabalaHouse: number | null = null;
    let chandrabalaGood: boolean | null = null;
    const ghatakaAlertsOr: string[] = [];
    const ghatakaAlertsEn: string[] = [];

    if (query.nativeMoonRashiIndex !== undefined) {
      chandrabalaHouse =
        ((moonRashiIndex - query.nativeMoonRashiIndex + 12) % 12) + 1;
      chandrabalaGood = [1, 3, 6, 7, 10, 11].includes(chandrabalaHouse);

      const gh = GHATAKA_TABLE[query.nativeMoonRashiIndex];
      if (WEEKDAY_NAMES[weekdayIndex].en === gh.varaEn) {
        ghatakaAlertsOr.push(`ଘାତ ବାର (${gh.varaOr})`);
        ghatakaAlertsEn.push(`Ghataka Vara (${gh.varaEn})`);
      }
      if (gh.nak === nakshatraIndex) {
        ghatakaAlertsOr.push('ଘାତ ନକ୍ଷତ୍ର');
        ghatakaAlertsEn.push('Ghataka Nakshatra');
      }
      if (gh.rashi === moonRashiIndex) {
        ghatakaAlertsOr.push('ଘାତ ଚନ୍ଦ୍ର');
        ghatakaAlertsEn.push('Ghataka Moon');
      }
      const ghatakaTithis = (gh.tithi.match(/\d+/g) ?? []).map((s: string) => Number(s));
      if (ghatakaTithis.includes(tithi15)) {
        ghatakaAlertsOr.push(`ଘାତ ତିଥି (${tithi15})`);
        ghatakaAlertsEn.push(`Ghataka Tithi (${tithi15})`);
      }
    }

    const blockReasonsOr: string[] = [];
    const blockReasonsEn: string[] = [];
    if (isKharamasa) {
      blockReasonsOr.push(sunRashiIndex === 8 ? 'ଧନୁ ଖରମାସ' : 'ମୀନ ଖରମାସ');
      blockReasonsEn.push(sunRashiIndex === 8 ? 'Dhanu Kharamasa' : 'Meena Kharamasa');
    }
    if (lunarInfo.isAdhika) {
      blockReasonsOr.push('ଅଧିକ (ମଳ) ମାସ');
      blockReasonsEn.push('Adhika (Mala) Masa');
    }
    if (isGuruAsta) {
      blockReasonsOr.push('ଗୁରୁ ଅସ୍ତ');
      blockReasonsEn.push('Guru Asta');
    }
    if (isShukraAsta) {
      blockReasonsOr.push('ଶୁକ୍ର ଅସ୍ତ');
      blockReasonsEn.push('Shukra Asta');
    }

    const samskaraAllowed =
      !isKharamasa && !lunarInfo.isAdhika && !isGuruAsta && !isShukraAsta;
    const cleanTithiBase = !RIKTA_OR_AMAVASYA.has(tithiIndex) && !isBhadraAtSunrise;
    const gentleWeekday = [1, 3, 4, 5].includes(weekdayIndex); // Mon, Wed, Thu, Fri

    const suitableFor: Record<Exclude<MuhurtaPurpose, 'all'>, boolean> = {
      rudrabhishekam:
        shivaVasa.auspicious ||
        weekdayIndex === 1 || // Somavar / Monday
        tithi15 === 13, // Pradosha (Trayodashi)
      griha_pravesha:
        samskaraAllowed &&
        cleanTithiBase &&
        gentleWeekday &&
        !isPanchaka &&
        GRIHA_PRAVESHA_NAKS.has(nakshatraIndex),
      vivaha:
        samskaraAllowed &&
        cleanTithiBase &&
        tithiIndex !== 5 &&
        tithiIndex !== 20 &&
        tithiIndex !== 7 &&
        tithiIndex !== 22 &&
        tithiIndex !== 11 &&
        tithiIndex !== 26 &&
        VIVAHA_NAKS.has(nakshatraIndex),
      namakarana:
        cleanTithiBase &&
        gentleWeekday &&
        NAMAKARANA_NAKS.has(nakshatraIndex),
      vehicle_property:
        cleanTithiBase &&
        VEHICLE_PROPERTY_NAKS.has(nakshatraIndex) &&
        !isPanchaka,
    };

    results.push({
      date: dateStr,
      dayOfMonth: day,
      weekdayIndex,
      weekdayEn: WEEKDAY_NAMES[weekdayIndex].en,
      weekdayOr: WEEKDAY_NAMES[weekdayIndex].or,
      sunriseTime,
      sunsetTime,
      tithiIndex,
      paksha,
      tithiNameEn: TITHI_NAMES[tithiIndex].en,
      tithiNameOr: TITHI_NAMES[tithiIndex].or,
      tithiEndTime: tEndLocal.time,
      nakshatraIndex,
      nakshatraEndTime: nEndLocal.time,
      yogaIndex,
      yogaNameEn: NITYA_YOGA_NAMES[yogaIndex].en,
      yogaNameOr: NITYA_YOGA_NAMES[yogaIndex].or,
      isBhadraAtSunrise,
      isPanchaka,
      panchakaLabelOr,
      panchakaLabelEn,
      isSarvarthaSiddhi,
      isAmritaSiddhi,
      isGuruPushya,
      isRaviPushya,
      isDwipushkara,
      isTripushkara,
      rahuKalam,
      yamagandaKalam,
      gulikaKalam,
      abhijitMuhurta,
      abhijitCautionWed,
      moonRashiIndex,
      sunRashiIndex,
      isKharamasa,
      solarMasaOr: solarMeta.masaOr,
      solarMasaShortOr: solarMeta.masaShortOr,
      solarMasaEn: solarMeta.masaEn,
      solarDay,
      lunarMasaOr: lunarInfo.or,
      lunarMasaEn: lunarInfo.en,
      isAdhikaMasa: lunarInfo.isAdhika,
      isGuruAsta,
      isShukraAsta,
      sankranti: daySankranti,
      eclipses: dayEclipses,
      vratas,
      shivaVasa,
      tarabalaNumber,
      tarabalaGood,
      chandrabalaHouse,
      chandrabalaGood,
      ghatakaAlertsOr,
      ghatakaAlertsEn,
      blockReasonsOr,
      blockReasonsEn,
      suitableFor,
    });
  }

  // Sort events chronologically by day, then time (all-day events after timed solar/eclipse events)
  events.sort((a, b) => {
    if (a.dayOfMonth !== b.dayOfMonth) return a.dayOfMonth - b.dayOfMonth;
    const catRank: Record<string, number> = {
      eclipse: 0,
      solar: 1,
      vrata: 2,
      yoga: 3,
      planet: 4,
    };
    const rDiff = (catRank[a.category] ?? 9) - (catRank[b.category] ?? 9);
    if (rDiff !== 0) return rDiff;
    return (a.time ?? '99:99').localeCompare(b.time ?? '99:99');
  });

  const solarMasasOr = Array.from(new Set(results.map((r) => r.solarMasaOr)));
  const solarMasasEn = Array.from(new Set(results.map((r) => r.solarMasaEn)));
  const lunarMasasOr = Array.from(new Set(results.map((r) => r.lunarMasaOr)));
  const lunarMasasEn = Array.from(new Set(results.map((r) => r.lunarMasaEn)));

  const meta: MonthlyCalendarMeta = {
    solarMasasOr,
    solarMasasEn,
    lunarMasasOr,
    lunarMasasEn,
    hasAdhikaMasa: results.some((r) => r.isAdhikaMasa),
    hasKharamasa: results.some((r) => r.isKharamasa),
    hasGuruAsta: results.some((r) => r.isGuruAsta),
    hasShukraAsta: results.some((r) => r.isShukraAsta),
    sankrantis: sankrantisInMonth,
    eclipses: eclipsesInMonth,
  };

  return { days: results, events, meta };
}

/**
 * Backward-compatible helper used by TodayHomeView.
 */
export async function computeMonthlyMuhurta(
  query: MonthlyMuhurtaQuery
): Promise<DayMuhurtaSummary[]> {
  const report = await computeMonthlyMuhurtaReport(query, false);
  return report.days;
}
