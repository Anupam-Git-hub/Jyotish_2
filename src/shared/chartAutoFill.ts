import {
  formatDm,
  localizeDigits,
  type ChartResponse,
} from './astronomy.ts';
import {
  computeExtendedPanjika,
  WEEKDAY_NAMES,
} from './extendedPanchanga.ts';
import { NAKSHATRAS, RASHIS, type Language } from './i18n.ts';
import { formatDateFromIsoInput } from './patrikaFieldOptions.ts';
import { DASHA_LORD_LABELS, PATRIKA_TEXT } from './patrikaI18n.ts';
import type {
  ManualLagnaChartState,
  ManualPlanetId,
  PersonProfile,
} from './profiles.ts';
import { computeVargaSign } from './vargasAndConditions.ts';
import { computeVimshottariDasha, formatDurationYMD } from './vimshottari.ts';
import { SIGN_LORDS, type ClassicalGrahaId } from './yogas.ts';

const SAPTA_OR: Record<ClassicalGrahaId, string> = {
  sun: 'ରବି',
  moon: 'ଚନ୍ଦ୍ର',
  mars: 'ମଙ୍ଗଳ',
  mercury: 'ବୁଧ',
  jupiter: 'ଗୁରୁ',
  venus: 'ଶୁକ୍ର',
  saturn: 'ଶନି',
};

const SAPTA_EN: Record<ClassicalGrahaId, string> = {
  sun: 'Sun',
  moon: 'Moon',
  mars: 'Mars',
  mercury: 'Mercury',
  jupiter: 'Jupiter',
  venus: 'Venus',
  saturn: 'Saturn',
};

const TITHI_14_EN: ReadonlyArray<string> = [
  'Pratipada (1)',
  'Dwitiya (2)',
  'Tritiya (3)',
  'Chaturthi (4)',
  'Panchami (5)',
  'Shashthi (6)',
  'Saptami (7)',
  'Ashtami (8)',
  'Navami (9)',
  'Dashami (10)',
  'Ekadashi (11)',
  'Dwadashi (12)',
  'Trayodashi (13)',
  'Chaturdashi (14)',
];

const TITHI_14_OR: ReadonlyArray<string> = [
  'ପ୍ରତିପଦା',
  'ଦ୍ୱିତୀୟା',
  'ତୃତୀୟା',
  'ଚତୁର୍ଥୀ',
  'ପଞ୍ଚମୀ',
  'ଷଷ୍ଠୀ',
  'ସପ୍ତମୀ',
  'ଅଷ୍ଟମୀ',
  'ନବମୀ',
  'ଦଶମୀ',
  'ଏକାଦଶୀ',
  'ଦ୍ୱାଦଶୀ',
  'ତ୍ରୟୋଦଶୀ',
  'ଚତୁର୍ଦ୍ଦଶୀ',
];

const KARANA_OR_MAP: Record<string, string> = {
  Bava: 'ବବ',
  Balava: 'ବାଳବ',
  Kaulava: 'କୌଳବ',
  Taitila: 'ତୈତିଳ',
  Garaja: 'ଗରଜ',
  Vanija: 'ବଣିଜ',
  Vishti: 'ବିଷ୍ଟି',
  'Vishti (Bhadra)': 'ବିଷ୍ଟି',
  Shakuni: 'ଶକୁନି',
  Chatushpada: 'ଚତୁଷ୍ପଦ',
  Naga: 'ନାଗ',
  Kimstughna: 'କିଂସ୍ତୁଘ୍ନ',
};

const VARNA_OR_TO_OPT: Record<string, string> = {
  ବ୍ରାହ୍ମଣ: 'ବ୍ରାହ୍ମଣ',
  କ୍ଷତ୍ରିୟ: 'କ୍ଷତ୍ରିୟ',
  ବୈଶ୍ୟ: 'ବୈଶ୍ୟ',
  ଶୂଦ୍ର: 'ଶୂଦ୍ର',
};

const VARNA_EN_TO_OPT: Record<string, string> = {
  Brahmana: 'Brahmana',
  Brahmin: 'Brahmana',
  Kshatriya: 'Kshatriya',
  Vaishya: 'Vaishya',
  Shudra: 'Shudra',
};

function parseHmsToSeconds(hms: string | null): number | null {
  if (!hms) return null;
  const parts = hms.split(':').map(Number);
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) return null;
  return (parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0);
}

function formatSecToDandaPala(totalSec: number, useOdiaDigits: boolean): string {
  const norm = ((totalSec % 86400) + 86400) % 86400;
  const totalDanda = (norm / 86400) * 60;
  const danda = Math.floor(totalDanda);
  const palaFloat = (totalDanda - danda) * 60;
  const pala = Math.floor(palaFloat);
  const bipala = Math.round((palaFloat - pala) * 60);
  const text = `${String(danda).padStart(2, '0')}/${String(pala).padStart(2, '0')}/${String(Math.min(59, bipala)).padStart(2, '0')}`;
  return localizeDigits(text, useOdiaDigits);
}

function computeShakaYear(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  // Shaka Samvat starts around March 21/22 (Chaitra Shukla Pratipada)
  const beforeNewYear = m < 3 || (m === 3 && d < 22);
  return y - (beforeNewYear ? 79 : 78);
}

function buildManualChartFromResponse(chart: ChartResponse): ManualLagnaChartState {
  const planetsByRashi: Record<number, ManualPlanetId[]> = {};
  const addPlanet = (rashiIdx: number, pid: ManualPlanetId) => {
    if (!planetsByRashi[rashiIdx]) planetsByRashi[rashiIdx] = [];
    planetsByRashi[rashiIdx].push(pid);
  };
  const bodyIdMap: Partial<Record<string, ManualPlanetId>> = {
    sun: 'sun',
    moon: 'moon',
    mars: 'mars',
    mercury: 'mercury',
    jupiter: 'jupiter',
    venus: 'venus',
    saturn: 'saturn',
  };
  for (const b of chart.bodies) {
    const mapped = bodyIdMap[b.id];
    if (mapped) addPlanet(b.rashiIndex, mapped);
  }
  // Strictly Medium (Mean) Rahu & Ketu only — never True nodes, no degrees, no retrograde
  if (chart.nodes?.mean) {
    addPlanet(chart.nodes.mean.rahu.rashiIndex, 'rahu');
    addPlanet(chart.nodes.mean.ketu.rashiIndex, 'ketu');
  }
  const moon = chart.bodies.find((b) => b.id === 'moon');
  return {
    lagnaRashiIndex: chart.lagna.rashiIndex,
    centerText: moon ? `${moon.nakshatraIndex + 1}/${moon.rashiIndex + 1}` : '',
    planetsByRashi,
    customTextByRashi: {},
  };
}

function formatTithiForPatrika(tithiIndex: number, lang: Language): string {
  const idx = ((tithiIndex % 30) + 30) % 30;
  if (idx === 14) return lang === 'or' ? 'ଶୁକ୍ଳ ପୂର୍ଣ୍ଣିମା' : 'Purnima (15)';
  if (idx === 29) return lang === 'or' ? 'କୃଷ୍ଣ ଅମାବାସ୍ୟା' : 'Amavasya (30)';
  const isShukla = idx < 15;
  const sub = idx % 15;
  return lang === 'or'
    ? `${isShukla ? 'ଶୁକ୍ଳ' : 'କୃଷ୍ଣ'} ${TITHI_14_OR[sub]}`
    : `${isShukla ? 'Shukla' : 'Krishna'} ${TITHI_14_EN[sub]}`;
}

function formatTithiSingleForJataka(tithiIndex: number, lang: Language): string {
  const idx = ((tithiIndex % 30) + 30) % 30;
  if (idx === 14) return lang === 'or' ? 'ପୂର୍ଣ୍ଣିମା' : 'Purnima';
  if (idx === 29) return lang === 'or' ? 'ଅମାବାସ୍ୟା' : 'Amavasya';
  const sub = idx % 15;
  return lang === 'or' ? TITHI_14_OR[sub] : TITHI_14_EN[sub];
}

function formatGanaForPatrika(ganaEn: string, lang: Language): string {
  if (ganaEn.startsWith('Deva')) return lang === 'or' ? 'ଦେବ ଗଣ' : 'Deva Gana';
  if (ganaEn.startsWith('Manushya')) return lang === 'or' ? 'ମନୁଷ୍ୟ ଗଣ' : 'Manushya Gana';
  return lang === 'or' ? 'ରାକ୍ଷସ ଗଣ' : 'Rakshasa Gana';
}

function formatGanaForJataka(ganaEn: string, lang: Language): string {
  if (ganaEn.startsWith('Deva')) return lang === 'or' ? 'ଦେବ ଗଣ' : 'Deva Gana';
  if (ganaEn.startsWith('Manushya')) return lang === 'or' ? 'ମନୁଷ୍ୟ ଗଣ' : 'Manushya Gana';
  return lang === 'or' ? 'ଦେବାରୀ ଗଣ' : 'Debari Gana';
}

export interface ChartAutoFillPayload {
  manualChart: ManualLagnaChartState;
  patrikaFields: Partial<PersonProfile>;
  jatakaFields: Record<string, string>;
}

/**
 * Compute bilingual auto-fill payloads for Janma Patrika and Jataka strictly
 * from the active Lagna Chart (always Medium Rahu/Ketu, never True nodes).
 * Never overwrites personal name/family/gender/garbha notes when applied.
 */
export async function buildAutoFillFromChart(
  chart: ChartResponse,
  lang: Language,
  useOdiaDigits: boolean
): Promise<ChartAutoFillPayload> {
  const or = lang === 'or';
  const d = (val: string | number) => localizeDigits(val, useOdiaDigits);
  const { input } = chart;

  const panjika = await computeExtendedPanjika({
    date: input.date,
    time: input.time,
    tzOffsetHours: input.tzOffsetHours,
    lat: input.lat,
    lon: input.lon,
    ayanamsa: input.ayanamsa,
    customOffsetDeg: input.customOffsetDeg,
  });

  const moon = chart.bodies.find((b) => b.id === 'moon');
  const sun = chart.bodies.find((b) => b.id === 'sun');
  const birthUtcMs = Date.parse(chart.utcIso);
  const dasha =
    moon && Number.isFinite(birthUtcMs)
      ? computeVimshottariDasha(moon.siderealLon, birthUtcMs)
      : null;

  const shakaYear = computeShakaYear(input.date);
  const gregYear = input.date.slice(0, 4);
  const formattedDate = formatDateFromIsoInput(input.date, useOdiaDigits);
  const timeNorm = input.time.length === 5 ? `${input.time}:00` : input.time;
  const [hhStr = '00', mmStr = '00', ssStr = '00'] = timeNorm.split(':');

  const lagnaRashi = RASHIS[chart.lagna.rashiIndex];
  const moonRashi = moon ? RASHIS[moon.rashiIndex] : null;
  const moonNak = moon ? NAKSHATRAS[moon.nakshatraIndex] : null;
  const sunRashi = sun ? RASHIS[sun.rashiIndex] : null;
  const weekday = WEEKDAY_NAMES[panjika.weekdayIndex];

  const varnaValue = or
    ? (VARNA_OR_TO_OPT[panjika.avakahada.varnaOr] ?? panjika.avakahada.varnaOr)
    : (VARNA_EN_TO_OPT[panjika.avakahada.varnaEn] ?? panjika.avakahada.varnaEn);

  const startingMahadasha = dasha
    ? DASHA_LORD_LABELS[dasha.startingLord][lang]
    : '';

  // Lagna Shadvarga lords
  const kshetraLord = SIGN_LORDS[computeVargaSign(chart.lagna.siderealLon, 'D1')];
  const horaSign = computeVargaSign(chart.lagna.siderealLon, 'D2');
  const horaLabel =
    horaSign === 4
      ? or ? 'ରବି (ସିଂହ)' : 'Sun (Simha Hora)'
      : or ? 'ଚନ୍ଦ୍ର (କର୍କଟ)' : 'Moon (Karkata Hora)';
  const drekkanaLord = SIGN_LORDS[computeVargaSign(chart.lagna.siderealLon, 'D3')];
  const navamsaLord = SIGN_LORDS[computeVargaSign(chart.lagna.siderealLon, 'D9')];
  const dwadasamsaLord = SIGN_LORDS[computeVargaSign(chart.lagna.siderealLon, 'D12')];
  const trimsamshaLord = SIGN_LORDS[computeVargaSign(chart.lagna.siderealLon, 'D30')];

  // Day/Night & Dibamana/Ratrimana from sunrise/sunset
  const birthSec = parseHmsToSeconds(timeNorm);
  const riseSec = parseHmsToSeconds(panjika.sunriseUpper);
  const setSec = parseHmsToSeconds(panjika.sunsetUpper);
  let dibaRatri = '';
  let dibamana = '';
  let ratrimana = '';
  if (birthSec !== null && riseSec !== null && setSec !== null) {
    const isDay = birthSec >= riseSec && birthSec < setSec;
    dibaRatri = isDay
      ? or ? 'ଦିବା' : 'Day'
      : or ? 'ରାତ୍ରି' : 'Night';
    const dayDurSec = setSec - riseSec;
    if (dayDurSec > 0 && dayDurSec < 86400) {
      dibamana = formatSecToDandaPala(dayDurSec, useOdiaDigits);
      ratrimana = formatSecToDandaPala(86400 - dayDurSec, useOdiaDigits);
    }
  }

  const manualChart = buildManualChartFromResponse(chart);

  const patrikaFields: Partial<PersonProfile> = {
    date: input.date,
    time: timeNorm,
    tzOffsetHours: String(input.tzOffsetHours),
    lat: input.lat.toFixed(4),
    lon: input.lon.toFixed(4),
    ayanamsa: input.ayanamsa,
    customOffsetArcmin: Math.round(input.customOffsetDeg * 60 * 2) / 2,
    birthCentury: d(shakaYear),
    birthYearAd: d(gregYear),
    birthDateText: formattedDate,
    birthWeekday: or ? weekday.or : weekday.en,
    birthTithi: formatTithiForPatrika(panjika.tithi.index, lang),
    birthTimeText: d(timeNorm.slice(0, 5)),
    birthLagnaText: or ? lagnaRashi.or : lagnaRashi.en,
    birthNakshatraText: moonNak ? (or ? moonNak.or : moonNak.en) : '',
    birthRashiText: moonRashi ? (or ? moonRashi.or : moonRashi.en) : '',
    birthGana: formatGanaForPatrika(panjika.avakahada.ganaEn, lang),
    birthSamvatYear: varnaValue,
    birthMahadasha: startingMahadasha,
  };

  const lordMap = or ? SAPTA_OR : SAPTA_EN;
  const karanaVal = or
    ? (KARANA_OR_MAP[panjika.karana.nameEn] ?? panjika.karana.nameOr)
    : panjika.karana.nameEn;

  const jatakaFields: Record<string, string> = {
    shakabda: d(shakaYear),
    sana: d(gregYear),
    tarikha: formattedDate,
    saura_masa: sunRashi ? (or ? sunRashi.or : sunRashi.en) : '',
    tithi: formatTithiSingleForJataka(panjika.tithi.index, lang),
    bara: or ? weekday.or : weekday.en,
    nakshatra: moonNak ? (or ? moonNak.or : moonNak.en) : '',
    rashi: moonRashi ? (or ? moonRashi.or : moonRashi.en) : '',
    yoga: or ? panjika.yoga.nameOr : panjika.yoga.nameEn,
    karana: karanaVal,
    ghanta: d(hhStr),
    minute: d(mmStr),
    second: d(ssStr),
    diba_ratri: dibaRatri,
    danda: panjika.ishtakalaDanda !== null ? d(panjika.ishtakalaDanda) : '',
    pala: panjika.ishtakalaPala !== null ? d(panjika.ishtakalaPala) : '',
    bipala: panjika.ishtakalaVipala !== null ? d(panjika.ishtakalaVipala) : '',
    lagna: or ? lagnaRashi.or : lagnaRashi.en,
    gana: formatGanaForJataka(panjika.avakahada.ganaEn, lang),
    barna: varnaValue,
    kshetra: lordMap[kshetraLord],
    hora: horaLabel,
    drekkana: lordMap[drekkanaLord],
    nabamsha: lordMap[navamsaLord],
    dwadasamsha: lordMap[dwadasamsaLord],
    trimsamsha: lordMap[trimsamshaLord],
    dibamana,
    ratrimana,
    ahoratra: dibamana && ratrimana ? d('60/00/00') : '',
    ghatabara: or ? panjika.ghataka.ghatakaVaraOr : panjika.ghataka.ghatakaVaraEn,
    ghata_nakshatra: or
      ? NAKSHATRAS[panjika.ghataka.ghatakaNakshatraIndex].or
      : NAKSHATRAS[panjika.ghataka.ghatakaNakshatraIndex].en,
    // Middle Graha Sphuta column (Rashi + deg/min)
    gl_lagna: d(formatDm(chart.lagna.degInSign)),
  };

  const glBodyMap: Partial<Record<string, string>> = {
    sun: 'gl_sun',
    moon: 'gl_moon',
    mars: 'gl_mars',
    mercury: 'gl_mercury',
    jupiter: 'gl_jupiter',
    venus: 'gl_venus',
    saturn: 'gl_saturn',
  };
  for (const b of chart.bodies) {
    const key = glBodyMap[b.id];
    if (key) jatakaFields[key] = d(formatDm(b.degInSign));
  }
  if (chart.nodes?.mean) {
    jatakaFields.gl_rahu = d(formatDm(chart.nodes.mean.rahu.degInSign));
    jatakaFields.gl_ketu = d(formatDm(chart.nodes.mean.ketu.degInSign));
  }

  // First 6 Vimshottari Mahadashas
  if (dasha) {
    const pt = PATRIKA_TEXT[lang];
    const durLabels = { y: pt.dashaYearShort, m: pt.dashaMonthShort, d: pt.dashaDayShort };
    const firstSix = dasha.mahadashas.slice(0, 6);
    firstSix.forEach((md, idx) => {
      jatakaFields[`d_lord_${idx}`] = DASHA_LORD_LABELS[md.lordId][lang];
      const remLabel = d(formatDurationYMD(md.durationYears, durLabels));
      const elapsedYrs = Math.max(0, md.fullYears - md.durationYears);
      const elapsedLabel = d(formatDurationYMD(elapsedYrs, durLabels));
      jatakaFields[`d_bhoga_${idx}`] = md.isBalance ? elapsedLabel : d(0);
      jatakaFields[`d_bhogya_${idx}`] = remLabel;
      const endIso = md.endIso.slice(0, 10);
      jatakaFields[`d_date_${idx}`] = formatDateFromIsoInput(endIso, useOdiaDigits);
    });
  }

  return { manualChart, patrikaFields, jatakaFields };
}
