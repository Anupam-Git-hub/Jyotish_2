/**
 * Mrutyu (Death) Time Panchanga, All Pushkara / Poshkara Doshas,
 * Panchaka Dosha, Dagdha / Bhadra Checks & Scriptural Pratikar (Shanti Vidhi).
 * Runs 100% statically in-browser via swisseph-wasm.
 */

import {
  formatDms,
  localToUtcDate,
  norm360,
  signedDeltaDeg,
  type AyanamsaId,
} from './astronomy.ts';
import {
  NITYA_YOGA_NAMES,
  TITHI_NAMES,
  WEEKDAY_NAMES,
} from './extendedPanchanga.ts';
import { NAKSHATRAS, RASHIS } from './i18n.ts';
import { getSwissEph } from './swissEngine.ts';

export interface MrutyuQuery {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  tzOffsetHours: number;
  lat: number;
  lon: number;
  ayanamsa: AyanamsaId;
  customOffsetDeg: number;
}

export interface ExtraDeathDosha {
  id: string;
  titleOr: string;
  titleEn: string;
  detailOr: string;
  detailEn: string;
  severity: 'high' | 'moderate';
}

export interface PratikarItem {
  id: string;
  categoryOr: string;
  categoryEn: string;
  titleOr: string;
  titleEn: string;
  timingOr: string;
  timingEn: string;
  stepsOr: string[];
  stepsEn: string[];
}

export interface MrutyuDoshaReport {
  date: string;
  time: string;
  sunriseTime: string | null;
  sunsetTime: string | null;
  beforeSunrise: boolean;
  civilVaraIndex: number;
  civilVaraOr: string;
  civilVaraEn: string;
  vedicVaraIndex: number;
  vedicVaraOr: string;
  vedicVaraEn: string;
  tithiIndex: number; // 0..29
  tithiNumber15: number; // 1..15
  paksha: 'shukla' | 'krishna';
  tithiNameOr: string;
  tithiNameEn: string;
  tithiEndDate: string;
  tithiEndTime: string;
  nakshatraIndex: number; // 0..26
  nakshatraPada: number; // 1..4
  nakshatraEndDate: string;
  nakshatraEndTime: string;
  yogaIndex: number; // 0..26
  yogaNameOr: string;
  yogaNameEn: string;
  karanaNameOr: string;
  karanaNameEn: string;
  isBhadra: boolean;
  moonRashiIndex: number; // 0..11
  moonDegInSign: number;
  lagnaRashiIndex: number; // 0..11
  lagnaDegStr: string;
  // Pushkara evaluations
  varaPushkara: boolean;
  tithiPushkara: boolean;
  nakshatraPushkaraGroup: 'tripada' | 'dwipada' | 'none';
  matchedFactorsCount: number; // 0..3 among Pushkara Vara, Bhadra Tithi, Pushkara Nakshatra
  isFullTripushkara: boolean;
  isFullDwipushkara: boolean;
  pushkaraGrade: 'none' | 'ekapada' | 'dwipada' | 'tripada';
  pushkaraTitleOr: string;
  pushkaraTitleEn: string;
  pushkaraExplanationOr: string;
  pushkaraExplanationEn: string;
  // Panchaka evaluations
  isPanchaka: boolean;
  panchakaTypeOr: string | null;
  panchakaTypeEn: string | null;
  panchakaNoteOr: string | null;
  panchakaNoteEn: string | null;
  // Extra checks
  extraDoshas: ExtraDeathDosha[];
  overallSeverity: 'clear' | 'moderate' | 'high';
  verdictTitleOr: string;
  verdictTitleEn: string;
  verdictSummaryOr: string;
  verdictSummaryEn: string;
  pratikarList: PratikarItem[];
}

const UNIX_EPOCH_JD = 2440587.5;
const MS_PER_DAY = 86400000;
const NAK_SPAN = 360 / 27;

// Pushkara Varas: Sunday (0), Tuesday (2), Saturday (6)
const PUSHKARA_VARAS = new Set([0, 2, 6]);

// Bhadra Tithis (1..15): 2 (Dwitiya), 7 (Saptami), 12 (Dwadashi)
const BHADRA_TITHIS = new Set([2, 7, 12]);

// Tripada Nakshatras (0-indexed): Krittika(2), Punarvasu(6), U.Phalguni(11), Vishakha(15), U.Ashadha(20), P.Bhadrapada(24)
const TRIPADA_NAKS = new Set([2, 6, 11, 15, 20, 24]);

// Dwipada Nakshatras (0-indexed): Mrigashira(4), Chitra(13), Dhanishta(22)
const DWIPADA_NAKS = new Set([4, 13, 22]);

// Dagdha Yoga Tithi (1..15) per Vedic weekday (0=Sun..6=Sat)
const DAGDHA_TITHI_BY_VARA: Record<number, number> = {
  0: 12,
  1: 11,
  2: 5,
  3: 3,
  4: 6,
  5: 8,
  6: 9,
};

const KARANA_NAMES_11: ReadonlyArray<{ en: string; or: string }> = [
  { en: 'Bava', or: 'ବବ' },
  { en: 'Balava', or: 'ବାଳବ' },
  { en: 'Kaulava', or: 'କୌଳବ' },
  { en: 'Taitila', or: 'ତୈତିଳ' },
  { en: 'Garaja', or: 'ଗରଜ' },
  { en: 'Vanija', or: 'ବଣିଜ' },
  { en: 'Vishti (Bhadra)', or: 'ବିଷ୍ଟି (ଭଦ୍ରା)' },
  { en: 'Shakuni', or: 'ଶକୁନି' },
  { en: 'Chatushpada', or: 'ଚତୁଷ୍ପଦ' },
  { en: 'Naga', or: 'ନାଗ' },
  { en: 'Kimstughna', or: 'କିଂସ୍ତୁଘ୍ନ' },
];

function jdToLocal(jdUT: number, tzOffsetHours: number): { date: string; time: string } {
  const localMs = (jdUT - UNIX_EPOCH_JD) * MS_PER_DAY + tzOffsetHours * 3600000;
  const iso = new Date(localMs).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
}

export async function computeMrutyuDosha(
  query: MrutyuQuery
): Promise<MrutyuDoshaReport> {
  const swe = await getSwissEph();
  const timeNorm = query.time.length === 5 ? `${query.time}:00` : query.time;
  const utcDate = localToUtcDate(query.date, timeNorm, query.tzOffsetHours);
  const localMidUtc = localToUtcDate(query.date, '00:00:00', query.tzOffsetHours);

  const toJd = (d: Date) =>
    swe.julday(
      d.getUTCFullYear(),
      d.getUTCMonth() + 1,
      d.getUTCDate(),
      d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600
    );

  const jdEvent = toJd(utcDate);
  const jdMidnight = toJd(localMidUtc);
  const geopos = [query.lon, query.lat, 0];

  const riseRes = swe.rise_trans(
    jdMidnight,
    swe.SE_SUN,
    '',
    swe.SEFLG_SWIEPH,
    swe.SE_CALC_RISE,
    geopos,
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
          swe.SE_CALC_SET,
          geopos,
          1013.25,
          25
        )
      : null;
  const ssJd = setRes && Number.isFinite(setRes[0]) ? setRes[0] : null;

  const sunriseTime = srJd !== null ? jdToLocal(srJd, query.tzOffsetHours).time : null;
  const sunsetTime = ssJd !== null ? jdToLocal(ssJd, query.tzOffsetHours).time : null;
  const beforeSunrise = srJd !== null ? jdEvent < srJd : false;

  const localMs = (jdEvent - UNIX_EPOCH_JD) * MS_PER_DAY + query.tzOffsetHours * 3600000;
  const civilVaraIndex = new Date(localMs).getUTCDay();
  // Vedic Vara runs Sunrise to next Sunrise
  const vedicVaraIndex = beforeSunrise ? (civilVaraIndex + 6) % 7 : civilVaraIndex;

  let sidMode: number | null = swe.SE_SIDM_LAHIRI;
  if (query.ayanamsa === 'raman') sidMode = swe.SE_SIDM_RAMAN;
  else if (query.ayanamsa === 'kp') sidMode = swe.SE_SIDM_KRISHNAMURTI;
  else if (query.ayanamsa === 'tropical') sidMode = null;

  if (sidMode !== null) swe.set_sid_mode(sidMode, 0, 0);
  const appliedCustomDeg = query.ayanamsa === 'biraja_custom' ? query.customOffsetDeg : 0;

  const getAyan = (jd: number) => {
    if (sidMode === null) return -appliedCustomDeg;
    return (swe.get_ayanamsa_ex_ut(jd, swe.SEFLG_SWIEPH) ?? 0) + appliedCustomDeg;
  };

  const sunSid = (jd: number) => norm360(swe.calc_ut(jd, swe.SE_SUN, swe.SEFLG_SWIEPH)[0] - getAyan(jd));
  const moonSid = (jd: number) => norm360(swe.calc_ut(jd, swe.SE_MOON, swe.SEFLG_SWIEPH)[0] - getAyan(jd));

  const findEnd = (fn: (jd: number) => number, target: number): number => {
    const step = 1 / 24;
    let prevJd = jdEvent;
    let prevD = signedDeltaDeg(target, fn(prevJd));
    for (let i = 0; i < 60; i++) {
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
        for (let k = 0; k < 28; k++) {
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
    return jdEvent + 1;
  };

  const tithiFn = (jd: number) => norm360(moonSid(jd) - sunSid(jd));
  const tVal = tithiFn(jdEvent);
  const mLon = moonSid(jdEvent);
  const sLon = sunSid(jdEvent);
  const yVal = norm360(mLon + sLon);

  const tithiIndex = Math.floor(tVal / 12) % 30;
  const tithiNumber15 = (tithiIndex % 15) + 1;
  const paksha = tithiIndex < 15 ? 'shukla' : 'krishna';
  const nakshatraIndex = Math.floor(mLon / NAK_SPAN) % 27;
  const nakshatraPada = Math.floor((mLon % NAK_SPAN) / (NAK_SPAN / 4)) + 1;
  const yogaIndex = Math.floor(yVal / NAK_SPAN) % 27;

  const halfIdx = Math.floor(tVal / 6) % 60;
  const karanaIdx = halfIdx === 0 ? 10 : halfIdx >= 57 ? halfIdx - 50 : (halfIdx - 1) % 7;
  const isBhadra = karanaIdx === 6;

  const tEndLocal = jdToLocal(findEnd(tithiFn, ((tithiIndex + 1) % 30) * 12), query.tzOffsetHours);
  const nEndLocal = jdToLocal(findEnd(moonSid, ((nakshatraIndex + 1) % 27) * NAK_SPAN), query.tzOffsetHours);

  const moonRashiIndex = Math.floor(mLon / 30) % 12;
  const moonDegInSign = mLon - moonRashiIndex * 30;

  const houses = swe.houses(jdEvent, query.lat, query.lon, 'W');
  const sidAsc = norm360(houses.ascmc[0] - getAyan(jdEvent));
  const lagnaRashiIndex = Math.floor(sidAsc / 30) % 12;
  const lagnaDegStr = formatDms(sidAsc - lagnaRashiIndex * 30);

  // --- 1. ALL PUSHKARA / POSHKARA EVALUATIONS ---
  const varaPushkara = PUSHKARA_VARAS.has(vedicVaraIndex);
  const tithiPushkara = BHADRA_TITHIS.has(tithiNumber15);
  const nakshatraPushkaraGroup: MrutyuDoshaReport['nakshatraPushkaraGroup'] = TRIPADA_NAKS.has(nakshatraIndex)
    ? 'tripada'
    : DWIPADA_NAKS.has(nakshatraIndex)
      ? 'dwipada'
      : 'none';

  const matchedFactorsCount =
    (varaPushkara ? 1 : 0) +
    (tithiPushkara ? 1 : 0) +
    (nakshatraPushkaraGroup !== 'none' ? 1 : 0);

  const isFullTripushkara = varaPushkara && tithiPushkara && nakshatraPushkaraGroup === 'tripada';
  const isFullDwipushkara = varaPushkara && tithiPushkara && nakshatraPushkaraGroup === 'dwipada';

  let pushkaraGrade: MrutyuDoshaReport['pushkaraGrade'] = 'none';
  if (isFullTripushkara) pushkaraGrade = 'tripada';
  else if (isFullDwipushkara) pushkaraGrade = 'dwipada';
  else if (matchedFactorsCount === 3) pushkaraGrade = 'tripada';
  else if (matchedFactorsCount === 2) pushkaraGrade = 'dwipada';
  else if (matchedFactorsCount === 1) pushkaraGrade = 'ekapada';

  let pushkaraTitleOr = 'ପୁଷ୍କର ଦୋଷ ନାହିଁ';
  let pushkaraTitleEn = 'No Pushkara Dosha';
  let pushkaraExplanationOr =
    'ମୃତ୍ୟୁ ସମୟରେ ରବି/ମଙ୍ଗଳ/ଶନି ବାର, ଭଦ୍ରା ତିଥି (୨/୭/୧୨) କିମ୍ବା ଦ୍ୱିପାଦ/ତ୍ରିପାଦ ନକ୍ଷତ୍ରର ପୁଷ୍କର ଯୋଗ ଗଠିତ ହୋଇନାହିଁ।';
  let pushkaraExplanationEn =
    'None of the Pushkara Vara (Sun/Tue/Sat), Bhadra Tithi (2/7/12), or Dwipada/Tripada Nakshatra conditions are active at this time.';

  if (isFullTripushkara) {
    pushkaraTitleOr = 'ସମ୍ପୂର୍ଣ୍ଣ ତ୍ରିପୁଷ୍କର (ତିନି ପାଦ) ପୁଷ୍କର ଦୋଷ';
    pushkaraTitleEn = 'Full Tripushkara (3-Pada) Pushkara Dosha';
    pushkaraExplanationOr = `ପୁଷ୍କର ବାର (${WEEKDAY_NAMES[vedicVaraIndex].or}), ଭଦ୍ରା ତିଥି (${TITHI_NAMES[tithiIndex].or}) ଏବଂ ତ୍ରିପାଦ ନକ୍ଷତ୍ର (${NAKSHATRAS[nakshatraIndex].or}) ତିନୋଟିଯାକ ଏକାଠି ମିଶିଥିବାରୁ ଶାସ୍ତ୍ରୋକ୍ତ ସମ୍ପୂର୍ଣ୍ଣ ତ୍ରିପୁଷ୍କର ଦୋଷ ଗଠିତ ହୋଇଛି।`;
    pushkaraExplanationEn = `All three classical factors—Pushkara weekday (${WEEKDAY_NAMES[vedicVaraIndex].en}), Bhadra Tithi (${TITHI_NAMES[tithiIndex].en}), and Tripada Nakshatra (${NAKSHATRAS[nakshatraIndex].en})—coincide simultaneously, forming full Tripushkara Dosha.`;
  } else if (isFullDwipushkara) {
    pushkaraTitleOr = 'ସମ୍ପୂର୍ଣ୍ଣ ଦ୍ୱିପୁଷ୍କର (ଦୁଇ ପାଦ) ପୁଷ୍କର ଦୋଷ';
    pushkaraTitleEn = 'Full Dwipushkara (2-Pada) Pushkara Dosha';
    pushkaraExplanationOr = `ପୁଷ୍କର ବାର (${WEEKDAY_NAMES[vedicVaraIndex].or}), ଭଦ୍ରା ତିଥି (${TITHI_NAMES[tithiIndex].or}) ଏବଂ ଦ୍ୱିପାଦ ନକ୍ଷତ୍ର (${NAKSHATRAS[nakshatraIndex].or}) ମିଶିଥିବାରୁ ଶାସ୍ତ୍ରୋକ୍ତ ଦ୍ୱିପୁଷ୍କର ଦୋଷ ଗଠିତ ହୋଇଛି।`;
    pushkaraExplanationEn = `Pushkara weekday (${WEEKDAY_NAMES[vedicVaraIndex].en}), Bhadra Tithi (${TITHI_NAMES[tithiIndex].en}), and Dwipada Nakshatra (${NAKSHATRAS[nakshatraIndex].en}) coincide simultaneously, forming full Dwipushkara Dosha.`;
  } else if (pushkaraGrade === 'dwipada') {
    pushkaraTitleOr = 'ଆଂଶିକ ଦ୍ୱିପାଦ ପୁଷ୍କର ବିଚାର (୨ଟି ଅଂଶ ଯୁକ୍ତ)';
    pushkaraTitleEn = 'Partial 2-Factor (Dwipada) Pushkara Note';
    pushkaraExplanationOr =
      'ପୁଷ୍କରର ୩ଟି ଅଂଶ (ବାର, ତିଥି, ନକ୍ଷତ୍ର) ମଧ୍ୟରୁ ୨ଟି ଉପସ୍ଥିତ। ଧର୍ମସିନ୍ଧୁ ଅନୁସାରେ ସମ୍ପୂର୍ଣ୍ଣ ତ୍ରିପୁଷ୍କର/ଦ୍ୱିପୁଷ୍କର ପାଇଁ ତିନୋଟି ଅଂଶର ସଂଯୋଗ ଆବଶ୍ୟକ, ମାତ୍ର ଲୌକିକ ଓ ଓଡ଼ିଆ ପାଞ୍ଜି ମତରେ ୨ ଅଂଶ ଯୁକ୍ତ ହେଲେ ଲଘୁ ଶାନ୍ତି ଓ ଦାନ ବିଧେୟ।';
    pushkaraExplanationEn =
      'Two of the three Pushkara parameters coincide. Classical Dharma Sindhu requires all three for full Tripushkara/Dwipushkara, while regional Panjika traditions advise a mild Shanti and Dana.';
  } else if (pushkaraGrade === 'ekapada') {
    pushkaraTitleOr =
      nakshatraPushkaraGroup === 'tripada'
        ? 'ତ୍ରିପାଦ ନକ୍ଷତ୍ରଗତ ଏକପାଦ ପୁଷ୍କର ବିଚାର'
        : nakshatraPushkaraGroup === 'dwipada'
          ? 'ଦ୍ୱିପାଦ ନକ୍ଷତ୍ରଗତ ଏକପାଦ ପୁଷ୍କର ବିଚାର'
          : 'ଏକପାଦ ଆଂଶିକ ପୁଷ୍କର ବିଚାର (୧ ଅଂଶ)';
    pushkaraTitleEn =
      nakshatraPushkaraGroup === 'tripada'
        ? 'Ekapada Note (Tripada Nakshatra Active)'
        : nakshatraPushkaraGroup === 'dwipada'
          ? 'Ekapada Note (Dwipada Nakshatra Active)'
          : 'Mild Ekapada Pushkara Factor (1 of 3)';
    pushkaraExplanationOr =
      nakshatraPushkaraGroup !== 'none'
        ? `ମୃତ୍ୟୁ ସମୟରେ ${NAKSHATRAS[nakshatraIndex].or} (${nakshatraPushkaraGroup === 'tripada' ? 'ତ୍ରିପାଦ' : 'ଦ୍ୱିପାଦ'}) ନକ୍ଷତ୍ର ରହିଛି, କିନ୍ତୁ ବାର ଓ ତିଥି ପୁଷ୍କର ସଂଯୋଗ ନାହିଁ। ତେଣୁ ସମ୍ପୂର୍ଣ୍ଣ ତ୍ରିପୁଷ୍କର ନୁହେଁ; କେବଳ ନକ୍ଷତ୍ର ଶାନ୍ତି ଓ ତିଳ-ଅନ୍ନ ଦାନ ଯଥେଷ୍ଟ।`
        : 'ପୁଷ୍କରର କେବଳ ଗୋଟିଏ ଅଂଶ (ବାର କିମ୍ବା ତିଥି) ଉପସ୍ଥିତ। ଏହା ସମ୍ପୂର୍ଣ୍ଣ ପୁଷ୍କର ଦୋଷ ନୁହେଁ; ସାଧାରଣ ଦାନ ଓ ନାମଜପ ଯଥେଷ୍ଟ।';
    pushkaraExplanationEn =
      nakshatraPushkaraGroup !== 'none'
        ? `Nakshatra ${NAKSHATRAS[nakshatraIndex].en} (${nakshatraPushkaraGroup}) is active, though Vara and Tithi do not complete full Pushkara Yoga. Simple Nakshatra Shanti and Dana suffice.`
        : 'Only one Pushkara parameter (Vara or Tithi) is active without Nakshatra alignment. This is not full Pushkara Dosha; routine post-funeral charity suffices.';
  }

  // --- 2. PANCHAKA DOSHA EVALUATION ---
  const isPanchaka = mLon >= 293 + 1 / 3;
  let panchakaTypeOr: string | null = null;
  let panchakaTypeEn: string | null = null;
  let panchakaNoteOr: string | null = null;
  let panchakaNoteEn: string | null = null;

  if (isPanchaka) {
    const pMap: Record<number, { or: string; en: string; noteOr: string; noteEn: string }> = {
      0: {
        or: 'ରୋଗ ପଞ୍ଚକ (ରବିବାର)',
        en: 'Roga Panchaka (Sunday)',
        noteOr: 'ଧନିଷ୍ଠା ଉତ୍ତରାର୍ଦ୍ଧରୁ ରେବତୀ ପର୍ଯ୍ୟନ୍ତ ପଞ୍ଚକ ଏବଂ ରବିବାର — ପଞ୍ଚ ପୁତ୍ତଳୀ ବିଧି ଆବଶ୍ୟକ।',
        noteEn: 'Moon in Panchaka (Dhanishta 2nd half to Revati) on Sunday — Pancha Putala Shanti required.',
      },
      1: {
        or: 'ରାଜ ପଞ୍ଚକ (ସୋମବାର)',
        en: 'Raja Panchaka (Monday)',
        noteOr: 'ପଞ୍ଚକ ନକ୍ଷତ୍ରରେ ଚନ୍ଦ୍ର — ଅନ୍ତ୍ୟେଷ୍ଟି ସମୟରେ କୁଶ ପୁତ୍ତଳୀ ଦାହ ବିଧି ପାଳନୀୟ।',
        noteEn: 'Moon in Panchaka zone — perform Pancha Kusha Putala rite during Antyeshti.',
      },
      2: {
        or: 'ଅଗ୍ନି ପଞ୍ଚକ (ମଙ୍ଗଳବାର)',
        en: 'Agni Panchaka (Tuesday)',
        noteOr: 'ମଙ୍ଗଳବାର ଯୁକ୍ତ ଅଗ୍ନି ପଞ୍ଚକ — ଅଗ୍ନିସଂସ୍କାର ପୂର୍ବରୁ ପଞ୍ଚ ପୁତ୍ତଳୀ ଓ ଶାନ୍ତି ହୋମ ବିଧେୟ।',
        noteEn: 'Agni Panchaka on Tuesday — perform Pancha Putala rite and Panchaka Shanti.',
      },
      3: {
        or: 'ପଞ୍ଚକ ଦୋଷ (ବୁଧବାର)',
        en: 'Panchaka Dosha (Wednesday)',
        noteOr: 'ଧନିଷ୍ଠା-ରେବତୀ ମଣ୍ଡଳରେ ଚନ୍ଦ୍ର — ଶାସ୍ତ୍ରୀୟ ପଞ୍ଚକ ନିୟମାନୁସାରେ ପଞ୍ଚ ପୁତ୍ତଳୀ ବିଧି କର୍ତ୍ତବ୍ୟ।',
        noteEn: 'Moon in the 5 Panchaka Nakshatras — observe Pancha Putala Vidhi during rites.',
      },
      4: {
        or: 'ପଞ୍ଚକ ଦୋଷ (ଗୁରୁବାର)',
        en: 'Panchaka Dosha (Thursday)',
        noteOr: 'ଧନିଷ୍ଠା-ରେବତୀ ମଣ୍ଡଳରେ ଚନ୍ଦ୍ର — ପଞ୍ଚ ପୁତ୍ତଳୀ ଦାହ ଓ ବ୍ରାହ୍ମଣ ଭୋଜନ ଦ୍ୱାରା ଦୋଷ ଶାନ୍ତି ହୁଏ।',
        noteEn: 'Moon in the 5 Panchaka Nakshatras — observe Pancha Putala Vidhi & Shanti.',
      },
      5: {
        or: 'ଚୋର ପଞ୍ଚକ (ଶୁକ୍ରବାର)',
        en: 'Chora Panchaka (Friday)',
        noteOr: 'ଶୁକ୍ରବାର ଯୁକ୍ତ ଚୋର ପଞ୍ଚକ — ପଞ୍ଚ ପୁତ୍ତଳୀ ବିଧାନ ଓ ତ୍ରୟୋଦଶାହରେ ଶାନ୍ତି ଯଜ୍ଞ କର୍ତ୍ତବ୍ୟ।',
        noteEn: 'Chora Panchaka on Friday — perform Pancha Putala Vidhi and post-funeral Shanti.',
      },
      6: {
        or: 'ମୃତ୍ୟୁ ପଞ୍ଚକ (ଶନିବାର)',
        en: 'Mrityu Panchaka (Saturday)',
        noteOr: 'ଶନିବାର ଯୁକ୍ତ ମୃତ୍ୟୁ ପଞ୍ଚକ ଅତ୍ୟନ୍ତ ସମ୍ବେଦନଶୀଳ — ଅବଶ୍ୟ ପଞ୍ଚ ପୁତ୍ତଳୀ ଦାହ ଓ ପଞ୍ଚକ ଶାନ୍ତି ହୋମ କରନ୍ତୁ।',
        noteEn: 'Mrityu Panchaka on Saturday is highly sensitive — Pancha Putala Vidhi and Shanti Homam are strongly advised.',
      },
    };
    const pm = pMap[vedicVaraIndex];
    panchakaTypeOr = pm.or;
    panchakaTypeEn = pm.en;
    panchakaNoteOr = pm.noteOr;
    panchakaNoteEn = pm.noteEn;
  }

  // --- 3. EXTRA MRITYU KALA CHECKS ---
  const extraDoshas: ExtraDeathDosha[] = [];
  if (DAGDHA_TITHI_BY_VARA[vedicVaraIndex] === tithiNumber15) {
    extraDoshas.push({
      id: 'dagdha',
      titleOr: 'ଦଗ୍ଧ ଯୋଗ',
      titleEn: 'Dagdha Yoga',
      detailOr: `${WEEKDAY_NAMES[vedicVaraIndex].or} + ${TITHI_NAMES[tithiIndex].or} ସଂଯୋଗରେ ଦଗ୍ଧ ଯୋଗ — ଶୁଦ୍ଧି ସମୟରେ ଘୃତ-ତିଳ ଦାନ କରନ୍ତୁ।`,
      detailEn: `${WEEKDAY_NAMES[vedicVaraIndex].en} + ${TITHI_NAMES[tithiIndex].en} forms Dagdha Yoga — add ghee & sesame Dana during purification rites.`,
      severity: 'moderate',
    });
  }
  if (isBhadra) {
    extraDoshas.push({
      id: 'bhadra',
      titleOr: 'ବିଷ୍ଟି (ଭଦ୍ରା) କରଣ',
      titleEn: 'Vishti (Bhadra) Karana',
      detailOr: 'ମୃତ୍ୟୁ ସମୟରେ ଭଦ୍ରା କରଣ ଉପସ୍ଥିତ — ଦାହ ସଂସ୍କାର ପୂର୍ବରୁ ଭଦ୍ରା ବିଚାର/ଶାନ୍ତି ସଙ୍କଳ୍ପ ପୁରୋହିତଙ୍କ ଦ୍ୱାରା କରାନ୍ତୁ।',
      detailEn: 'Vishti (Bhadra) Karana is active — have the priest include Bhadra pacification Sankalpa before Antyeshti.',
      severity: 'moderate',
    });
  }
  if (yogaIndex === 16 || yogaIndex === 26) {
    extraDoshas.push({
      id: 'yoga',
      titleOr: `${NITYA_YOGA_NAMES[yogaIndex].or} ନିତ୍ୟ ଯୋଗ`,
      titleEn: `${NITYA_YOGA_NAMES[yogaIndex].en} Yoga`,
      detailOr: 'ବ୍ୟତୀପାତ / ବୈଧୃତି ଯୋଗ ସମୟରେ ପିତୃ ତର୍ପଣ ଓ ଗୀତା/ବିଷ୍ଣୁ ସହସ୍ରନାମ ପାଠ ବିଶେଷ ଶାନ୍ତିଦାୟକ।',
      detailEn: 'During Vyatipata/Vaidhriti Yoga, Pitru Tarpanam and Vishnu Sahasranama recitation bring peace.',
      severity: 'moderate',
    });
  }
  if (tithiIndex === 29 || [3, 8, 13, 18, 23, 28].includes(tithiIndex)) {
    extraDoshas.push({
      id: 'tithi_rikta',
      titleOr: tithiIndex === 29 ? 'ଅମାବାସ୍ୟା ତିଥି' : 'ରିକ୍ତା ତିଥି (୪ / ୯ / ୧୪)',
      titleEn: tithiIndex === 29 ? 'Amavasya Tithi' : 'Rikta Tithi (4 / 9 / 14)',
      detailOr:
        tithiIndex === 29
          ? 'ଅମାବାସ୍ୟା ପିତୃ ତିଥି ହୋଇଥିବାରୁ ତିଳ ତର୍ପଣ ଓ ପିଣ୍ଡଦାନ ବିଶେଷ ଫଳପ୍ରଦ।'
          : 'ରିକ୍ତା ତିଥିରେ ଅତିରିକ୍ତ ତିଳ-ଅନ୍ନ ଦାନ ଓ ନାରାୟଣ ବଳି/ଶାନ୍ତି ସଙ୍କଳ୍ପ ଶୁଭ।',
      detailEn:
        tithiIndex === 29
          ? 'Amavasya honors ancestors — Til Tarpanam and Shraddha offerings are especially beneficial.'
          : 'On Rikta Tithis (4/9/14), extra sesame & grain Dana is recommended.',
      severity: 'moderate',
    });
  }

  // --- 4. OVERALL SEVERITY & SUMMARY ---
  let overallSeverity: MrutyuDoshaReport['overallSeverity'] = 'clear';
  if (isFullTripushkara || isFullDwipushkara || isPanchaka) {
    overallSeverity = 'high';
  } else if (pushkaraGrade !== 'none' || extraDoshas.length > 0) {
    overallSeverity = 'moderate';
  }

  let verdictTitleOr = 'ପୁଷ୍କର ବା ପଞ୍ଚକ ଦୋଷ ନାହିଁ (ନିରାପଦ ସମୟ)';
  let verdictTitleEn = 'No Major Pushkara or Panchaka Dosha';
  let verdictSummaryOr =
    'ଏହି ସମୟରେ ସମ୍ପୂର୍ଣ୍ଣ ପୁଷ୍କର ଦୋଷ କିମ୍ବା ପଞ୍ଚକ ଦୋଷ ନାହିଁ। ପାରମ୍ପରିକ ଓଡ଼ିଆ ଦଶାହ, ଏକାଦଶାହ, ଦ୍ୱାଦଶାହ ଓ ପିଣ୍ଡଦାନ ବିଧି ସାଧାରଣ ଭାବରେ ସମ୍ପାଦନ କରନ୍ତୁ।';
  let verdictSummaryEn =
    'Neither full Pushkara Yoga nor Panchaka Dosha applies at this date and time. Perform standard Antyeshti and Shraddha rites smoothly without fear.';

  if (overallSeverity === 'high') {
    const activeNamesOr: string[] = [];
    const activeNamesEn: string[] = [];
    if (isFullTripushkara || isFullDwipushkara) {
      activeNamesOr.push(pushkaraTitleOr);
      activeNamesEn.push(pushkaraTitleEn);
    }
    if (isPanchaka && panchakaTypeOr && panchakaTypeEn) {
      activeNamesOr.push(panchakaTypeOr);
      activeNamesEn.push(panchakaTypeEn);
    }
    verdictTitleOr = activeNamesOr.join(' + ');
    verdictTitleEn = activeNamesEn.join(' + ');
    verdictSummaryOr =
      'ଏହି ମୃତ୍ୟୁ ସମୟରେ ଶାସ୍ତ୍ରୋକ୍ତ ବିଶେଷ ଦୋଷ ଉପସ୍ଥିତ। ଅନ୍ତ୍ୟେଷ୍ଟି ଏବଂ ଦଶାହ/ତ୍ରୟୋଦଶାହ ସମୟରେ ନିମ୍ନଲିଖିତ ଶାସ୍ତ୍ରୀୟ ପ୍ରତିକାର (ଶାନ୍ତି ଓ ପୁତ୍ତଳୀ ବିଧାନ) ପାଳନ କରିବା ଉଚିତ୍।';
    verdictSummaryEn =
      'A classical Mrutyu-Kala Dosha is active at this moment. Follow the prescribed Vedic Shanti & Pratikar procedures during Antyeshti and post-funeral rites for peace of the departed soul and family protection.';
  } else if (overallSeverity === 'moderate') {
    verdictTitleOr =
      pushkaraGrade !== 'none'
        ? pushkaraTitleOr
        : 'ସାମାନ୍ୟ ତିଥି/ଯୋଗ ସୂଚନା (ସମ୍ପୂର୍ଣ୍ଣ ପୁଷ୍କର ବା ପଞ୍ଚକ ନାହିଁ)';
    verdictTitleEn =
      pushkaraGrade !== 'none'
        ? pushkaraTitleEn
        : 'Minor Tithi/Yoga Advisory (No Full Pushkara or Panchaka)';
    verdictSummaryOr =
      'ସମ୍ପୂର୍ଣ୍ଣ ତ୍ରିପୁଷ୍କର ବା ପଞ୍ଚକ ଦୋଷ ନାହିଁ, କେବଳ ଆଂଶିକ ଅଂଶ ବା ତିଥି/ଯୋଗ ପ୍ରଭାବ ଅଛି। ସାଧାରଣ ଦାନ, ତିଳ ତର୍ପଣ ଓ ପୁରୋହିତଙ୍କ ଦ୍ୱାରା ସଂକ୍ଷିପ୍ତ ଶାନ୍ତି ସଙ୍କଳ୍ପ ଯଥେଷ୍ଟ।';
    verdictSummaryEn =
      'Full Tripushkara and Panchaka are absent; only a mild factor is present. Simple Dana, Tarpanam, and a brief priest Sankalpa easily pacify it.';
  }

  // --- 5. BUILD PERSONALIZED PRATIKAR LIST ---
  const pratikarList: PratikarItem[] = [];

  if (isPanchaka) {
    pratikarList.push({
      id: 'panchaka_shanti',
      categoryOr: 'ପଞ୍ଚକ ପ୍ରତିକାର',
      categoryEn: 'Panchaka Pratikar',
      titleOr: 'ପଞ୍ଚ ପୁତ୍ତଳୀ (କୁଶ ପୁତ୍ତଳୀ) ଦାହ ଓ ପଞ୍ଚକ ଶାନ୍ତି',
      titleEn: 'Pancha Putala Vidhana & Dhanishta Panchaka Shanti',
      timingOr: 'ଅନ୍ତ୍ୟେଷ୍ଟି ସମୟରେ (କିମ୍ବା ଦାହ ପରେ ୧୧ଶ / ୧୩ଶ ଦିନ / ୩ ମାସ ମଧ୍ୟରେ ହୋମ)',
      timingEn: 'During cremation (or Shanti Homam on 11th/13th day / within 3 months if already cremated)',
      stepsOr: [
        'କୁଶ ଘାସ କିମ୍ବା ଅଟାରେ ୫ଟି ପ୍ରତୀକାତ୍ମକ ପୁତ୍ତଳୀ (ଧନିଷ୍ଠା, ଶତଭିଷା, ପୂର୍ବଭାଦ୍ର, ଉତ୍ତରଭାଦ୍ର, ରେବତୀ ନକ୍ଷତ୍ର ପାଇଁ) ପ୍ରସ୍ତୁତ କରନ୍ତୁ।',
        'ପୁରୋହିତଙ୍କ ଦ୍ୱାରା ମନ୍ତ୍ର ପୂତ କରି ଶବ ସହିତ ଅନ୍ତ୍ୟେଷ୍ଟିରେ ସେହି ୫ଟି ପୁତ୍ତଳୀକୁ ଦାହ କରନ୍ତୁ।',
        'ଯଦି ପୂର୍ବରୁ ପୁତ୍ତଳୀ ବିନା ଦାହ ହୋଇସାରିଛି, ତେବେ ଏକାଦଶାହ/ତ୍ରୟୋଦଶାହ କିମ୍ବା ଶୁଭ ଦିନରେ ୫ କଳସ ସ୍ଥାପନ କରି ପଞ୍ଚକ ଶାନ୍ତି ହୋମ, ରୁଦ୍ରାଭିଷେକ ଓ ପଞ୍ଚ-ବସ୍ତ୍ର/ଅନ୍ନ ଦାନ କରନ୍ତୁ।',
      ],
      stepsEn: [
        'Prepare 5 symbolic effigies (Putalas) of Kusha grass (Darbha) or wheat flour representing the 5 Panchaka Nakshatras (Dhanishta through Revati).',
        'Consecrate them with Vedic mantras through a qualified priest and place them alongside the body during cremation.',
        'If cremation has already been completed without Putalas, perform a dedicated Panchaka Shanti Homam with 5 Kalashas and Rudrabhishekam on the 11th/13th day or within 3 months.',
      ],
    });
  }

  if (isFullTripushkara || isFullDwipushkara || pushkaraGrade !== 'none') {
    const isFull = isFullTripushkara || isFullDwipushkara;
    const danaVara = varaPushkara
      ? 'ବାର ଦୋଷ (ରବି/ମଙ୍ଗଳ/ଶନି) ପାଇଁ ଭୂ-ଦାନ ବା ତତ୍‌ସମ ତିଳ-ତାମ୍ର-ଅନ୍ନ ଦାନ'
      : '';
    const danaTithi = tithiPushkara
      ? 'ତିଥି ଦୋଷ (ଭଦ୍ରା ୨/୭/୧୨) ପାଇଁ ଅନ୍ନ-ଦାନ, ପିଠା/ମିଷ୍ଟାନ୍ନ ଓ ବସ୍ତ୍ର ଦାନ'
      : '';
    const danaNak =
      nakshatraPushkaraGroup !== 'none'
        ? `${NAKSHATRAS[nakshatraIndex].or} ନକ୍ଷତ୍ର ଶାନ୍ତି ପାଇଁ ତିଳ, ସ୍ୱର୍ଣ୍ଣ/ରୂପା/ତାମ୍ର ପାତ୍ର ଦାନ ଓ ନକ୍ଷତ୍ର ଜପ`
        : '';

    const houseGuidelineOr =
      pushkaraGrade === 'tripada'
        ? 'ପାରମ୍ପରିକ ଓଡ଼ିଆ କୁଳାଚାର ଅନୁସାରେ କେତେକ ପରିବାର ତ୍ରିପୁଷ୍କରରେ ୧ ବର୍ଷ (କିମ୍ବା ଅତି କମ୍‌ରେ ୩/୬ ମାସ) ପର୍ଯ୍ୟନ୍ତ ନୂତନ ଗୃହ ପ୍ରବେଶ/ଶୁଭ କାର୍ଯ୍ୟ ସ୍ଥଗିତ ରଖନ୍ତି କିମ୍ବା ଶାସ୍ତ୍ରୀୟ ପୁଷ୍କର ଶାନ୍ତି + ଚଣ୍ଡୀ/ରୁଦ୍ର ଯଜ୍ଞ ପରେ ଗୃହ ଶୁଦ୍ଧି କରି ବାସ କରନ୍ତି।'
        : pushkaraGrade === 'dwipada'
          ? 'ପାରମ୍ପରିକ ନିୟମ ଅନୁସାରେ ଦ୍ୱିପାଦରେ ୬ ମାସ (କିମ୍ବା ପୁରୋହିତଙ୍କ ମତରେ ପୁଷ୍କର ଶାନ୍ତି ହୋମ ପରେ ଶୀଘ୍ର ଶୁଦ୍ଧି) ପାଳନ କରାଯାଏ।'
          : 'ଏକପାଦ ଆଂଶିକ ସ୍ଥିତିରେ କେବଳ ସାଧାରଣ ଗୃହ ଶୁଦ୍ଧି, ତୁଳସୀ/ଗଙ୍ଗାଜଳ ସିଞ୍ଚନ ଏବଂ ନବଗ୍ରହ/ନକ୍ଷତ୍ର ଶାନ୍ତି ଦାନ ଯଥେଷ୍ଟ।';

    const houseGuidelineEn =
      pushkaraGrade === 'tripada'
        ? 'Per Dharmashastra & regional Odia custom, major auspicious home ceremonies are paused or a formal Pushkara Shanti + Chandi/Rudra Homam with Panchagavya house purification is performed before resuming residence/auspicious functions (traditional texts cite up to 1 year caution for unmitigated Tripada, mitigated by Shanti).'
        : pushkaraGrade === 'dwipada'
          ? 'Traditional rules advise Pushkara Shanti Homam and household purification (classical unmitigated caution is up to 6 months for full Dwipada, shortened upon formal Shanti).'
          : 'For mild Ekapada factors, no house relocation is required; standard post-funeral home purification and Dana suffice.';

    pratikarList.push({
      id: 'pushkara_shanti',
      categoryOr: 'ପୁଷ୍କର ପ୍ରତିକାର',
      categoryEn: 'Pushkara Shanti & Dana',
      titleOr: isFull ? 'ତ୍ରିପୁଷ୍କର / ଦ୍ୱିପୁଷ୍କର ଶାନ୍ତି ଯଜ୍ଞ ଓ ଅଙ୍ଗ-ଦାନ' : 'ଆଂଶିକ ପୁଷ୍କର ନକ୍ଷତ୍ର-ତିଥି ଶାନ୍ତି ଓ ଦାନ',
      titleEn: isFull ? 'Tripushkara / Dwipushkara Shanti Homam & Prescribed Dana' : 'Targeted Nakshatra / Vara Shanti & Dana',
      timingOr: 'ଏକାଦଶାହ / ଦ୍ୱାଦଶାହ / ତ୍ରୟୋଦଶାହ କିମ୍ବା ମାସିକ ଶ୍ରାଦ୍ଧରେ',
      timingEn: 'During 11th / 12th / 13th day rites or the following auspicious Nakshatra',
      stepsOr: [
        isFull
          ? 'ବ୍ରାହ୍ମଣ/ପୁରୋହିତଙ୍କ ଦ୍ୱାରା ସଂକଳ୍ପ ପୂର୍ବକ ପୁଷ୍କର ଶାନ୍ତି ପୂଜା, ମହାମୃତ୍ୟୁଞ୍ଜୟ ଜପ (୧୦୮ ବା ୧୦୦୮) ଏବଂ ନବଗ୍ରହ ହୋମ କରନ୍ତୁ।'
          : 'ଦଶାହ-ଏକାଦଶାହ ସମୟରେ ନକ୍ଷତ୍ର ଦେବତା ଉଦ୍ଦେଶ୍ୟରେ ଶାନ୍ତି ସଂକଳ୍ପ ଓ ମହାମୃତ୍ୟୁଞ୍ଜୟ ମନ୍ତ୍ର ପାଠ କରନ୍ତୁ।',
        [danaVara, danaTithi, danaNak].filter(Boolean).join(' · ') || 'ତିଳ, ଚାଉଳ, ଗୁଡ଼ ଓ ବସ୍ତ୍ର ଦାନ କରନ୍ତୁ।',
        houseGuidelineOr,
      ],
      stepsEn: [
        isFull
          ? 'Perform Pushkara Shanti Puja, Navagraha Homam, and Mahamrityunjaya Mantra Japa (108 or 1,008 times) through a qualified Vedic priest.'
          : 'Include Nakshatra Devata Shanti Sankalpa and Mahamrityunjaya Japa during the 10th/11th/12th day rituals.',
        [
          varaPushkara
            ? 'Vara (Sun/Tue/Sat): Til, copper, or Bhu-dana equivalent'
            : '',
          tithiPushkara
            ? 'Bhadra Tithi (2/7/12): Anna-dana (grains), sweets, and cloth'
            : '',
          nakshatraPushkaraGroup !== 'none'
            ? `${NAKSHATRAS[nakshatraIndex].en} Nakshatra: Sesame/metal Dana and Nakshatra Japa`
            : '',
        ]
          .filter(Boolean)
          .join(' · ') || 'Offer sesame, rice, jaggery, and cloth in charity.',
        houseGuidelineEn,
      ],
    });
  }

  pratikarList.push({
    id: 'universal_mukti',
    categoryOr: 'ସର୍ବଜନୀନ ଶାନ୍ତି ବିଧି',
    categoryEn: 'Universal Liberation & Household Peace',
    titleOr: 'ଆତ୍ମ-ସଦ୍‌ଗତି ଓ ପରିବାର ରକ୍ଷା ବିଧାନ',
    titleEn: 'Gati & Household Harmony Practices',
    timingOr: 'ଦଶାହରୁ ବର୍ଷିକିଆ ପର୍ଯ୍ୟନ୍ତ',
    timingEn: 'From Dasaha through Varshika Shraddha',
    stepsOr: [
      'ଗରୁଡ଼ ପୁରାଣ ଶ୍ରବଣ (ଅଧ୍ୟାୟ ପାଠ), ବିଷ୍ଣୁ ସହସ୍ରନାମ ଏବଂ ଭଗବଦ୍‌ଗୀତା ଦ୍ୱାଦଶ/ପଞ୍ଚଦଶ ଅଧ୍ୟାୟ ପାଠ କରନ୍ତୁ।',
      'ଦିବଙ୍ଗତ ଆତ୍ମାଙ୍କ ନାମରେ କଳା ତିଳ ଓ ଜଳରେ ତର୍ପଣ, ଗାଈକୁ ଘାସ-ଅନ୍ନ ଓ ଦରିଦ୍ର ନାରାୟଣ ସେବା କରନ୍ତୁ।',
      'ଦ୍ୱାଦଶାହ/ତ୍ରୟୋଦଶାହ ପରେ ଗୃହରେ ପଞ୍ଚଗବ୍ୟ ଓ ଗଙ୍ଗାଜଳ ସିଞ୍ଚନ କରି ଶାନ୍ତି ଦୀପ ପ୍ରଜ୍ଜ୍ୱଳନ କରନ୍ତୁ।',
    ],
    stepsEn: [
      'Recite or listen to Garuda Purana, Vishnu Sahasranama, and Bhagavad Gita (Chapters 12 & 15) for peaceful transit of the soul.',
      'Offer black sesame (Til) water Tarpanam, feed cows and the needy in the departed person’s name.',
      'Purify the home with Ganga Jal / Panchagavya after the 12th/13th day rites and light a ghee lamp.',
    ],
  });

  return {
    date: query.date,
    time: timeNorm,
    sunriseTime,
    sunsetTime,
    beforeSunrise,
    civilVaraIndex,
    civilVaraOr: WEEKDAY_NAMES[civilVaraIndex].or,
    civilVaraEn: WEEKDAY_NAMES[civilVaraIndex].en,
    vedicVaraIndex,
    vedicVaraOr: WEEKDAY_NAMES[vedicVaraIndex].or,
    vedicVaraEn: WEEKDAY_NAMES[vedicVaraIndex].en,
    tithiIndex,
    tithiNumber15,
    paksha,
    tithiNameOr: TITHI_NAMES[tithiIndex].or,
    tithiNameEn: TITHI_NAMES[tithiIndex].en,
    tithiEndDate: tEndLocal.date,
    tithiEndTime: tEndLocal.time,
    nakshatraIndex,
    nakshatraPada,
    nakshatraEndDate: nEndLocal.date,
    nakshatraEndTime: nEndLocal.time,
    yogaIndex,
    yogaNameOr: NITYA_YOGA_NAMES[yogaIndex].or,
    yogaNameEn: NITYA_YOGA_NAMES[yogaIndex].en,
    karanaNameOr: KARANA_NAMES_11[karanaIdx].or,
    karanaNameEn: KARANA_NAMES_11[karanaIdx].en,
    isBhadra,
    moonRashiIndex,
    moonDegInSign,
    lagnaRashiIndex,
    lagnaDegStr,
    varaPushkara,
    tithiPushkara,
    nakshatraPushkaraGroup,
    matchedFactorsCount,
    isFullTripushkara,
    isFullDwipushkara,
    pushkaraGrade,
    pushkaraTitleOr,
    pushkaraTitleEn,
    pushkaraExplanationOr,
    pushkaraExplanationEn,
    isPanchaka,
    panchakaTypeOr,
    panchakaTypeEn,
    panchakaNoteOr,
    panchakaNoteEn,
    extraDoshas,
    overallSeverity,
    verdictTitleOr,
    verdictTitleEn,
    verdictSummaryOr,
    verdictSummaryEn,
    pratikarList,
  };
}
