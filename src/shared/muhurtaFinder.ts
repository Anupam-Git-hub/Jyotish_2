/**
 * Monthly Shubha Muhurta & Shiva Vasa Calendar Engine
 * Scans all days in a given YYYY-MM at sunrise using swisseph-wasm,
 * checking Tithi, Nakshatra, Yoga, Karana (Bhadra), Shiva Vasa,
 * Panchaka, Sarvartha/Amrita Siddhi Yogas, and optional native Ghataka/Tarabala/Chandrabala.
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
  rahuKalam: string | null;
  moonRashiIndex: number; // 0..11
  shivaVasa: ShivaVasaEntry;
  // Personal compatibility against active chart (null if no chart)
  tarabalaNumber: number | null; // 1..9
  tarabalaGood: boolean | null;
  chandrabalaHouse: number | null; // 1..12
  chandrabalaGood: boolean | null;
  ghatakaAlertsOr: string[];
  ghatakaAlertsEn: string[];
  // Purpose-specific suitabilities
  suitableFor: Record<Exclude<MuhurtaPurpose, 'all'>, boolean>;
}

const UNIX_EPOCH_JD = 2440587.5;
const MS_PER_DAY = 86400000;
const NAK_SPAN = 360 / 27;

// Rahu Kalam 1/8th part index per weekday (Sun=0..Sat=6)
const RAHU_KALAM_PART = [8, 2, 7, 5, 6, 4, 3];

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

export async function computeMonthlyMuhurta(
  query: MonthlyMuhurtaQuery
): Promise<DayMuhurtaSummary[]> {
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
        let lo = prevJd;
        let hi = nextJd;
        let loD = prevD;
        for (let k = 0; k < 20; k++) {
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
      prevJd = nextJd;
      prevD = nextD;
    }
    return anchor + 1;
  };

  const daysInMonth = new Date(Date.UTC(query.year, query.month, 0)).getUTCDate();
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
    const setRes = srJd !== null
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
    const tithiFn = (jd: number) => norm360(moonSid(jd) - sunSid(jd));
    const yogaFn = (jd: number) => norm360(moonSid(jd) + sunSid(jd));
    const tVal = tithiFn(evalJd);
    const mLon = moonSid(evalJd);
    const yVal = yogaFn(evalJd);

    const tithiIndex = Math.floor(tVal / 12) % 30;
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

    let rahuKalam: string | null = null;
    if (srJd !== null && ssJd !== null && ssJd > srJd) {
      const partLen = (ssJd - srJd) / 8;
      const rkS = srJd + (RAHU_KALAM_PART[weekdayIndex] - 1) * partLen;
      const rkE = rkS + partLen;
      rahuKalam = `${jdToLocal(rkS, query.tzOffsetHours).time}–${jdToLocal(rkE, query.tzOffsetHours).time}`;
    }

    const moonRashiIndex = Math.floor(mLon / 30) % 12;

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
      const tithi15 = (tithiIndex % 15) + 1;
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

    const cleanTithiBase = !RIKTA_OR_AMAVASYA.has(tithiIndex) && !isBhadraAtSunrise;
    const gentleWeekday = [1, 3, 4, 5].includes(weekdayIndex); // Mon, Wed, Thu, Fri

    const suitableFor: Record<Exclude<MuhurtaPurpose, 'all'>, boolean> = {
      rudrabhishekam:
        shivaVasa.auspicious ||
        weekdayIndex === 1 || // Somavar / Monday
        (tithiIndex % 15) + 1 === 13, // Pradosha (Trayodashi)
      griha_pravesha:
        cleanTithiBase &&
        gentleWeekday &&
        !isPanchaka &&
        GRIHA_PRAVESHA_NAKS.has(nakshatraIndex),
      vivaha:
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
      rahuKalam,
      moonRashiIndex,
      shivaVasa,
      tarabalaNumber,
      tarabalaGood,
      chandrabalaHouse,
      chandrabalaGood,
      ghatakaAlertsOr,
      ghatakaAlertsEn,
      suitableFor,
    });
  }

  return results;
}
