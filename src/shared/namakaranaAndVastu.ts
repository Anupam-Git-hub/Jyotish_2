/**
 * Namakarana 108 Nakshatra Pada Aksharas, Daily Tarabala & Chandrabala Transit Checker,
 * Ankajyotisha (Mulanka/Bhagyanka), and Personal Vastu & Lucky Profile.
 * Runs 100% deterministically in-browser via swisseph-wasm.
 */

import { localToUtcDate, norm360, type ChartResponse } from './astronomy.ts';
import { BODY_LABELS, NAKSHATRAS, RASHIS } from './i18n.ts';
import { getSwissEph } from './swissEngine.ts';
import { GHATAKA_TABLE, WEEKDAY_NAMES } from './extendedPanchanga.ts';
import { SIGN_LORDS, type ClassicalGrahaId } from './yogas.ts';

export interface PadaSyllable {
  or: string;
  en: string;
}

/** Complete classical 27 Nakshatra × 4 Pada Aksharas (108 Namakarana syllables) */
export const NAKSHATRA_PADA_AKSHARAS: ReadonlyArray<
  readonly [PadaSyllable, PadaSyllable, PadaSyllable, PadaSyllable]
> = [
  // 0 Ashwini
  [{ or: 'ଚୁ', en: 'Chu' }, { or: 'ଚେ', en: 'Che' }, { or: 'ଚୋ', en: 'Cho' }, { or: 'ଲା', en: 'La' }],
  // 1 Bharani
  [{ or: 'ଲି', en: 'Li' }, { or: 'ଲୁ', en: 'Lu' }, { or: 'ଲେ', en: 'Le' }, { or: 'ଲୋ', en: 'Lo' }],
  // 2 Krittika
  [{ or: 'ଅ', en: 'A' }, { or: 'ଇ', en: 'I' }, { or: 'ଉ', en: 'U' }, { or: 'ଏ', en: 'E' }],
  // 3 Rohini
  [{ or: 'ଓ', en: 'O' }, { or: 'ବା / ଭା', en: 'Ba / Va' }, { or: 'ବି / ଭି', en: 'Bi / Vi' }, { or: 'ବୁ / ଭୁ', en: 'Bu / Vu' }],
  // 4 Mrigashira
  [{ or: 'ବେ / ଭେ', en: 'Be / Ve' }, { or: 'ବୋ / ଭୋ', en: 'Bo / Vo' }, { or: 'କା', en: 'Ka' }, { or: 'କି', en: 'Ki' }],
  // 5 Ardra
  [{ or: 'କୁ', en: 'Ku' }, { or: 'ଘ', en: 'Gha' }, { or: 'ଙ', en: 'Nga' }, { or: 'ଛ', en: 'Chha' }],
  // 6 Punarvasu
  [{ or: 'କେ', en: 'Ke' }, { or: 'କୋ', en: 'Ko' }, { or: 'ହା', en: 'Ha' }, { or: 'ହି', en: 'Hi' }],
  // 7 Pushya
  [{ or: 'ହୁ', en: 'Hu' }, { or: 'ହେ', en: 'He' }, { or: 'ହୋ', en: 'Ho' }, { or: 'ଡା / ଦା', en: 'Da' }],
  // 8 Ashlesha
  [{ or: 'ଡି', en: 'Di' }, { or: 'ଡୁ', en: 'Du' }, { or: 'ଡେ', en: 'De' }, { or: 'ଡୋ', en: 'Do' }],
  // 9 Magha
  [{ or: 'ମା', en: 'Ma' }, { or: 'ମି', en: 'Mi' }, { or: 'ମୁ', en: 'Mu' }, { or: 'ମେ', en: 'Me' }],
  // 10 Purva Phalguni
  [{ or: 'ମୋ', en: 'Mo' }, { or: 'ଟା', en: 'Ta' }, { or: 'ଟି', en: 'Ti' }, { or: 'ଟୁ', en: 'Tu' }],
  // 11 Uttara Phalguni
  [{ or: 'ଟେ', en: 'Te' }, { or: 'ଟୋ', en: 'To' }, { or: 'ପା', en: 'Pa' }, { or: 'ପି', en: 'Pi' }],
  // 12 Hasta
  [{ or: 'ପୁ', en: 'Pu' }, { or: 'ଷ', en: 'Sha' }, { or: 'ଣ / ନ', en: 'Na' }, { or: 'ଠ', en: 'Tha' }],
  // 13 Chitra
  [{ or: 'ପେ', en: 'Pe' }, { or: 'ପୋ', en: 'Po' }, { or: 'ରା', en: 'Ra' }, { or: 'ରି', en: 'Ri' }],
  // 14 Swati
  [{ or: 'ରୁ', en: 'Ru' }, { or: 'ରେ', en: 'Re' }, { or: 'ରୋ', en: 'Ro' }, { or: 'ତା', en: 'Ta' }],
  // 15 Vishakha
  [{ or: 'ତି', en: 'Ti' }, { or: 'ତୁ', en: 'Tu' }, { or: 'ତେ', en: 'Te' }, { or: 'ତୋ', en: 'To' }],
  // 16 Anuradha
  [{ or: 'ନା', en: 'Na' }, { or: 'ନି', en: 'Ni' }, { or: 'ନୁ', en: 'Nu' }, { or: 'ନେ', en: 'Ne' }],
  // 17 Jyeshtha
  [{ or: 'ନୋ', en: 'No' }, { or: 'ଯା / ୟା', en: 'Ya' }, { or: 'ଯି / ୟି', en: 'Yi' }, { or: 'ଯୁ / ୟୁ', en: 'Yu' }],
  // 18 Moola
  [{ or: 'ଯେ / ୟେ', en: 'Ye' }, { or: 'ଯୋ / ୟୋ', en: 'Yo' }, { or: 'ଭା', en: 'Bha' }, { or: 'ଭି', en: 'Bhi' }],
  // 19 Purva Ashadha
  [{ or: 'ଭୁ', en: 'Bhu' }, { or: 'ଧା', en: 'Dha' }, { or: 'ଫା', en: 'Pha' }, { or: 'ଢ଼ା / ଢା', en: 'Dha' }],
  // 20 Uttara Ashadha
  [{ or: 'ଭେ', en: 'Bhe' }, { or: 'ଭୋ', en: 'Bho' }, { or: 'ଜା', en: 'Ja' }, { or: 'ଜି', en: 'Ji' }],
  // 21 Shravana
  [{ or: 'ଖି / ଜୁ', en: 'Khi / Ju' }, { or: 'ଖୁ / ଜେ', en: 'Khu / Je' }, { or: 'ଖେ / ଜୋ', en: 'Khe / Jo' }, { or: 'ଖୋ / ଘ', en: 'Kho / Gha' }],
  // 22 Dhanishta
  [{ or: 'ଗା', en: 'Ga' }, { or: 'ଗି', en: 'Gi' }, { or: 'ଗୁ', en: 'Gu' }, { or: 'ଗେ', en: 'Ge' }],
  // 23 Shatabhisha
  [{ or: 'ଗୋ', en: 'Go' }, { or: 'ସା', en: 'Sa' }, { or: 'ସି', en: 'Si' }, { or: 'ସୁ', en: 'Su' }],
  // 24 Purva Bhadrapada
  [{ or: 'ସେ', en: 'Se' }, { or: 'ସୋ', en: 'So' }, { or: 'ଦା', en: 'Da' }, { or: 'ଦି', en: 'Di' }],
  // 25 Uttara Bhadrapada
  [{ or: 'ଦୁ', en: 'Du' }, { or: 'ଥ', en: 'Tha' }, { or: 'ଝ', en: 'Jha' }, { or: 'ଞ / ଦା', en: 'Jna / Da' }],
  // 26 Revati
  [{ or: 'ଦେ', en: 'De' }, { or: 'ଦୋ', en: 'Do' }, { or: 'ଚା', en: 'Cha' }, { or: 'ଚି', en: 'Chi' }],
];

export const TARABALA_META: ReadonlyArray<{
  num: number;
  nameOr: string;
  nameEn: string;
  auspicious: 'good' | 'neutral' | 'avoid';
  noteOr: string;
  noteEn: string;
}> = [
  { num: 1, nameOr: 'ଜନ୍ମ ତାରା', nameEn: 'Janma Tara', auspicious: 'neutral', noteOr: 'ମିଶ୍ର ଫଳ — ସାବଧାନତା ସହ ସାଧାରଣ କାର୍ଯ୍ୟ କରନ୍ତୁ', noteEn: 'Mixed/sensitive — routine tasks fine, avoid major risks' },
  { num: 2, nameOr: 'ସମ୍ପତ୍ ତାରା', nameEn: 'Sampat Tara', auspicious: 'good', noteOr: 'ଧନ, ଲାଭ ଓ ଆର୍ଥିକ କାର୍ଯ୍ୟ ପାଇଁ ଅତ୍ୟନ୍ତ ଶୁଭ', noteEn: 'Very auspicious for wealth, gains, and new beginnings' },
  { num: 3, nameOr: 'ବିପତ୍ ତାରା', nameEn: 'Vipat Tara', auspicious: 'avoid', noteOr: 'ବାଧା ଓ ଅସୁବିଧାର ସଙ୍କେତ — ବଡ଼ ନିଷ୍ପତ୍ତି ଟାଳନ୍ତୁ', noteEn: 'Prone to obstacles — postpone major initiatives' },
  { num: 4, nameOr: 'କ୍ଷେମ ତାରା', nameEn: 'Kshema Tara', auspicious: 'good', noteOr: 'ଆରୋଗ୍ୟ, ସୁରକ୍ଷା, ଗୃହ ଓ ପାରିବାରିକ କାର୍ଯ୍ୟ ପାଇଁ ଶୁଭ', noteEn: 'Favorable for health, family, comfort, and safety' },
  { num: 5, nameOr: 'ପ୍ରତ୍ୟରି ତାରା', nameEn: 'Pratyari Tara', auspicious: 'avoid', noteOr: 'ବିରୋଧ ବା ବାଦବିବାଦ ଆଶଙ୍କା — ଶାନ୍ତ ରହନ୍ତୁ', noteEn: 'Friction/opposition possible — handle discussions calmly' },
  { num: 6, nameOr: 'ସାଧକ ତାରା', nameEn: 'Sadhaka Tara', auspicious: 'good', noteOr: 'କାର୍ଯ୍ୟସିଦ୍ଧି, ଶିକ୍ଷା ଓ ମନ୍ତ୍ରସାଧନା ପାଇଁ ଶ୍ରେଷ୍ଠ', noteEn: 'Highly supportive for achievement, study & execution' },
  { num: 7, nameOr: 'ନୈଧନ (ବଧ) ତାରା', nameEn: 'Naidhana (Vadha)', auspicious: 'avoid', noteOr: 'ଶୁଭ ଆରମ୍ଭ ଓ ଦୂର ଯାତ୍ରା ପାଇଁ ବର୍ଜ୍ୟ', noteEn: 'Avoid new starts, medical procedures, or long travel' },
  { num: 8, nameOr: 'ମିତ୍ର ତାରା', nameEn: 'Mitra Tara', auspicious: 'good', noteOr: 'ସହଯୋଗ, ବନ୍ଧୁତା ଓ ମିଳାମିଶା ପାଇଁ ଉତ୍ତମ', noteEn: 'Great for partnerships, meetings, and goodwill' },
  { num: 9, nameOr: 'ପରମ ମିତ୍ର ତାରା', nameEn: 'Parama Mitra', auspicious: 'good', noteOr: 'ସର୍ବକାର୍ଯ୍ୟରେ ଶ୍ରେଷ୍ଠ ସଫଳତା ଓ ପ୍ରଗତି', noteEn: 'Most auspicious — strong support across all undertakings' },
];

const PLANET_DIRECTION: Record<ClassicalGrahaId, { or: string; en: string }> = {
  sun: { or: 'ପୂର୍ବ (East)', en: 'East' },
  moon: { or: 'ବାୟବ୍ୟ / ଉତ୍ତର-ପଶ୍ଚିମ (NW)', en: 'North-West' },
  mars: { or: 'ଦକ୍ଷିଣ (South)', en: 'South' },
  mercury: { or: 'ଉତ୍ତର (North)', en: 'North' },
  jupiter: { or: 'ଈଶାନ୍ୟ / ଉତ୍ତର-ପୂର୍ବ (NE)', en: 'North-East (Ishanya)' },
  venus: { or: 'ଆଗ୍ନେୟ / ଦକ୍ଷିଣ-ପୂର୍ବ (SE)', en: 'South-East' },
  saturn: { or: 'ପଶ୍ଚିମ (West)', en: 'West' },
};

const PLANET_WEEKDAY: Record<ClassicalGrahaId, { or: string; en: string }> = {
  sun: { or: 'ରବିବାର', en: 'Sunday' },
  moon: { or: 'ସୋମବାର', en: 'Monday' },
  mars: { or: 'ମଙ୍ଗଳବାର', en: 'Tuesday' },
  mercury: { or: 'ବୁଧବାର', en: 'Wednesday' },
  jupiter: { or: 'ଗୁରୁବାର', en: 'Thursday' },
  venus: { or: 'ଶୁକ୍ରବାର', en: 'Friday' },
  saturn: { or: 'ଶନିବାର', en: 'Saturday' },
};

const PLANET_COLOR: Record<ClassicalGrahaId, { or: string; en: string }> = {
  sun: { or: 'ଗୈରିକ / ଲାଲ୍ / ସୁନେଲି', en: 'Saffron, Gold, Coral Red' },
  moon: { or: 'ଧଳା / ରୂପାଳି / କ୍ରିମ୍', en: 'Pure White, Cream, Silver' },
  mars: { or: 'ସିନ୍ଦୂର ଲାଲ୍ / ମେରୁନ୍', en: 'Scarlet Red, Coral' },
  mercury: { or: 'ସବୁଜ / ହାଲୁକା ପେସ୍ତା', en: 'Emerald Green, Mint' },
  jupiter: { or: 'ହଳଦିଆ / କେଶରୀ', en: 'Turmeric Yellow, Ochre' },
  venus: { or: 'ଧଳା / ଗୋଲାପୀ / ଆକାଶୀ', en: 'White, Soft Pink, Pastel Blue' },
  saturn: { or: 'ନୀଳ / ସ୍ଲେଟ୍ / କଳା', en: 'Deep Blue, Indigo, Charcoal' },
};

const NUMBER_RULER: ReadonlyArray<{
  num: number;
  planet: ClassicalGrahaId;
  friendly: number[];
}> = [
  { num: 1, planet: 'sun', friendly: [1, 2, 3, 9] },
  { num: 2, planet: 'moon', friendly: [1, 2, 3, 5] },
  { num: 3, planet: 'jupiter', friendly: [1, 2, 3, 9] },
  { num: 4, planet: 'sun', friendly: [1, 5, 6, 8] }, // Rahu/4 harmonic
  { num: 5, planet: 'mercury', friendly: [1, 4, 5, 6] },
  { num: 6, planet: 'venus', friendly: [4, 5, 6, 8] },
  { num: 7, planet: 'moon', friendly: [2, 5, 6, 7] }, // Ketu/7 harmonic
  { num: 8, planet: 'saturn', friendly: [4, 5, 6, 8] },
  { num: 9, planet: 'mars', friendly: [1, 2, 3, 9] },
];

function reduceToSingleDigit(n: number): number {
  let x = Math.abs(Math.floor(n));
  if (x === 0) return 1;
  while (x > 9) {
    let s = 0;
    while (x > 0) {
      s += x % 10;
      x = Math.floor(x / 10);
    }
    x = s;
  }
  return x;
}

export interface PersonalVastuAndLuckyProfile {
  birthNakIndex: number;
  birthPada: number;
  namakaranaAkshara: PadaSyllable;
  lagnaLord: ClassicalGrahaId;
  fifthLord: ClassicalGrahaId;
  ninthLord: ClassicalGrahaId;
  deskDirectionOr: string;
  deskDirectionEn: string;
  prayerDirectionOr: string;
  prayerDirectionEn: string;
  homeElementDirectionOr: string;
  homeElementDirectionEn: string;
  luckyDaysOr: string;
  luckyDaysEn: string;
  luckyColorsOr: string;
  luckyColorsEn: string;
  mulanka: number;
  bhagyanka: number;
  luckyNumbers: number[];
}

export interface DailyTransitAlignment {
  targetDate: string;
  weekdayOr: string;
  weekdayEn: string;
  transitMoonRashi: number;
  transitMoonNak: number;
  tarabala: (typeof TARABALA_META)[number];
  chandrabalaHouse: number;
  chandrabalaGood: boolean;
  ghatakaAlertsOr: string[];
  ghatakaAlertsEn: string[];
  overallStatus: 'favorable' | 'mixed' | 'caution';
}

export function computePersonalVastuAndLuck(
  chart: ChartResponse
): PersonalVastuAndLuckyProfile {
  const moon = chart.bodies.find((b) => b.id === 'moon')!;
  const birthNakIndex = moon.nakshatraIndex;
  const birthPada = moon.pada;
  const namakaranaAkshara = NAKSHATRA_PADA_AKSHARAS[birthNakIndex][birthPada - 1];

  const lagnaSign = chart.lagna.rashiIndex;
  const lagnaLord = SIGN_LORDS[lagnaSign];
  const fifthLord = SIGN_LORDS[(lagnaSign + 4) % 12];
  const ninthLord = SIGN_LORDS[(lagnaSign + 8) % 12];

  const dayLordSet = Array.from(new Set([lagnaLord, ninthLord, fifthLord]));
  const luckyDaysOr = dayLordSet.map((p) => PLANET_WEEKDAY[p].or).join(' · ');
  const luckyDaysEn = dayLordSet.map((p) => PLANET_WEEKDAY[p].en).join(' · ');

  const luckyColorsOr = Array.from(new Set([lagnaLord, ninthLord]))
    .map((p) => PLANET_COLOR[p].or)
    .join(' / ');
  const luckyColorsEn = Array.from(new Set([lagnaLord, ninthLord]))
    .map((p) => PLANET_COLOR[p].en)
    .join(' / ');

  const [yStr, mStr, dStr] = chart.input.date.split('-');
  const dayNum = Number(dStr) || 1;
  const allDigitsSum = `${yStr ?? ''}${mStr ?? ''}${dStr ?? ''}`
    .split('')
    .reduce((acc, ch) => acc + (Number(ch) || 0), 0);

  const mulanka = reduceToSingleDigit(dayNum);
  const bhagyanka = reduceToSingleDigit(allDigitsSum);
  const mulankaFriendly = NUMBER_RULER[mulanka - 1]?.friendly ?? [mulanka];
  const bhagyankaFriendly = NUMBER_RULER[bhagyanka - 1]?.friendly ?? [bhagyanka];
  const luckyNumbers = Array.from(
    new Set([mulanka, bhagyanka, ...mulankaFriendly.filter((n) => bhagyankaFriendly.includes(n))])
  ).sort((a, b) => a - b);

  // Lagna element directional affinity (Fire=East, Earth=South, Air=West, Water=North)
  const elemIdx = lagnaSign % 4;
  const elemDirs = [
    { or: 'ପୂର୍ବ / ଅଗ୍ନି ଦିଗ (ମେଷ/ସିଂହ/ଧନୁ)', en: 'East (Fire Lagna harmony)' },
    { or: 'ଦକ୍ଷିଣ-ପଶ୍ଚିମ / ପୃଥିବୀ ସ୍ଥିର ଦିଗ', en: 'South / South-West (Earth Lagna stability)' },
    { or: 'ଉତ୍ତର-ପଶ୍ଚିମ / ପଶ୍ଚିମ (ବାୟୁ ଦିଗ)', en: 'West / North-West (Air Lagna flow)' },
    { or: 'ଉତ୍ତର / ଈଶାନ୍ୟ (ଜଳ ତତ୍ତ୍ୱ)', en: 'North / North-East (Water Lagna clarity)' },
  ];

  return {
    birthNakIndex,
    birthPada,
    namakaranaAkshara,
    lagnaLord,
    fifthLord,
    ninthLord,
    deskDirectionOr: PLANET_DIRECTION[lagnaLord].or,
    deskDirectionEn: PLANET_DIRECTION[lagnaLord].en,
    prayerDirectionOr: PLANET_DIRECTION[ninthLord].or,
    prayerDirectionEn: PLANET_DIRECTION[ninthLord].en,
    homeElementDirectionOr: elemDirs[elemIdx].or,
    homeElementDirectionEn: elemDirs[elemIdx].en,
    luckyDaysOr,
    luckyDaysEn,
    luckyColorsOr,
    luckyColorsEn,
    mulanka,
    bhagyanka,
    luckyNumbers,
  };
}

export async function computeDailyTransitAlignment(
  chart: ChartResponse,
  targetDate: string
): Promise<DailyTransitAlignment> {
  const swe = await getSwissEph();
  const sidMode =
    chart.ayanamsaId === 'raman'
      ? swe.SE_SIDM_RAMAN
      : chart.ayanamsaId === 'kp'
        ? swe.SE_SIDM_KRISHNAMURTI
        : swe.SE_SIDM_LAHIRI;
  swe.set_sid_mode(sidMode, 0, 0);

  const utcDate = localToUtcDate(targetDate, '08:00:00', chart.input.tzOffsetHours);
  const jdUT = utcDate.getTime() / 86400000 + 2440587.5;
  const ayan =
    chart.ayanamsaId === 'tropical'
      ? -chart.customOffsetDeg
      : (swe.get_ayanamsa_ex_ut(jdUT, swe.SEFLG_SWIEPH) ?? 0) + chart.customOffsetDeg;

  const sunLon = norm360(swe.calc_ut(jdUT, swe.SE_SUN, swe.SEFLG_SWIEPH)[0] - ayan);
  const moonLon = norm360(swe.calc_ut(jdUT, swe.SE_MOON, swe.SEFLG_SWIEPH)[0] - ayan);

  const transitMoonRashi = Math.floor(moonLon / 30) % 12;
  const transitMoonNak = Math.floor(moonLon / (360 / 27)) % 27;
  const tithi15 = (Math.floor(norm360(moonLon - sunLon) / 12) % 15) + 1;

  const localMs = utcDate.getTime() + chart.input.tzOffsetHours * 3600000;
  const weekdayIndex = new Date(localMs).getUTCDay();

  const nativeMoon = chart.bodies.find((b) => b.id === 'moon')!;
  const taraNum = (((transitMoonNak - nativeMoon.nakshatraIndex + 27) % 27) % 9) + 1;
  const tarabala = TARABALA_META[taraNum - 1];

  const chandrabalaHouse =
    ((transitMoonRashi - nativeMoon.rashiIndex + 12) % 12) + 1;
  const chandrabalaGood = [1, 3, 6, 7, 10, 11].includes(chandrabalaHouse);

  const gh = GHATAKA_TABLE[nativeMoon.rashiIndex];
  const ghatakaAlertsOr: string[] = [];
  const ghatakaAlertsEn: string[] = [];
  if (WEEKDAY_NAMES[weekdayIndex].en === gh.varaEn) {
    ghatakaAlertsOr.push(`ଘାତ ବାର (${gh.varaOr})`);
    ghatakaAlertsEn.push(`Ghataka Vara (${gh.varaEn})`);
  }
  if (gh.nak === transitMoonNak) {
    ghatakaAlertsOr.push(`ଘାତ ନକ୍ଷତ୍ର (${NAKSHATRAS[gh.nak].or})`);
    ghatakaAlertsEn.push(`Ghataka Nakshatra (${NAKSHATRAS[gh.nak].en})`);
  }
  if (gh.rashi === transitMoonRashi) {
    ghatakaAlertsOr.push(`ଘାତ ଚନ୍ଦ୍ର (${RASHIS[gh.rashi].or})`);
    ghatakaAlertsEn.push(`Ghataka Moon (${RASHIS[gh.rashi].en})`);
  }
  const ghatakaTithis = (gh.tithi.match(/\d+/g) ?? []).map((s: string) => Number(s));
  if (ghatakaTithis.includes(tithi15)) {
    ghatakaAlertsOr.push(`ଘାତ ତିଥି (${tithi15})`);
    ghatakaAlertsEn.push(`Ghataka Tithi (${tithi15})`);
  }

  let overallStatus: DailyTransitAlignment['overallStatus'] = 'mixed';
  if (ghatakaAlertsOr.length > 0 || tarabala.auspicious === 'avoid') {
    overallStatus = 'caution';
  } else if (tarabala.auspicious === 'good' && chandrabalaGood) {
    overallStatus = 'favorable';
  }

  return {
    targetDate,
    weekdayOr: WEEKDAY_NAMES[weekdayIndex].or,
    weekdayEn: WEEKDAY_NAMES[weekdayIndex].en,
    transitMoonRashi,
    transitMoonNak,
    tarabala,
    chandrabalaHouse,
    chandrabalaGood,
    ghatakaAlertsOr,
    ghatakaAlertsEn,
    overallStatus,
  };
}

export function getPlanetLabel(id: ClassicalGrahaId, or: boolean): string {
  return or ? BODY_LABELS[id].or : BODY_LABELS[id].en;
}
