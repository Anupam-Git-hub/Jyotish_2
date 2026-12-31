/**
 * Ganda Mula Nakshatra, Abhukta Mula (3 Eastern/classical ghati variants),
 * Tithi Gandanta, Lagna Gandanta, 27-day Shanti return date, 24-Pada reference,
 * and tailored bilingual remedies (Pratikar / Shanti Vidhi).
 * Runs 100% statically in-browser via swisseph-wasm.
 */

import {
  formatDms,
  localToUtcDate,
  norm360,
  signedDeltaDeg,
  type AyanamsaId,
} from './astronomy.ts';
import { TITHI_NAMES } from './extendedPanchanga.ts';
import { NAKSHATRAS, RASHIS } from './i18n.ts';
import { getSwissEph } from './swissEngine.ts';

export type AbhuktaVariant = '2_2' | '2_4' | '1_1';
export type GandaMulaSeverity = 'clear' | 'favorable' | 'moderate' | 'high';
export type PadaSeverity = 'favorable' | 'mild' | 'moderate' | 'high';

export interface GandaMulaQuery {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS or HH:MM
  tzOffsetHours: number;
  lat: number;
  lon: number;
  ayanamsa: AyanamsaId;
  customOffsetDeg: number;
}

export interface AbhuktaVariantMeta {
  id: AbhuktaVariant;
  beforeGhati: number;
  afterGhati: number;
  beforeMin: number;
  afterMin: number;
  shortOr: string;
  shortEn: string;
  descOr: string;
  descEn: string;
}

export const ABHUKTA_VARIANTS: ReadonlyArray<AbhuktaVariantMeta> = [
  {
    id: '2_2',
    beforeGhati: 2,
    afterGhati: 2,
    beforeMin: 48,
    afterMin: 48,
    shortOr: '୨+୨ ଘଡ଼ି',
    shortEn: '2+2 ghati',
    descOr: 'ଜ୍ୟେଷ୍ଠା ଶେଷ ୨ ଘଡ଼ି (୪୮ ମି.) + ମୂଳ ଆରମ୍ଭ ୨ ଘଡ଼ି (୪୮ ମି.)',
    descEn: 'Last 2 ghati (48 min) of Jyeshtha + first 2 ghati (48 min) of Mula',
  },
  {
    id: '2_4',
    beforeGhati: 2,
    afterGhati: 4,
    beforeMin: 48,
    afterMin: 96,
    shortOr: '୨+୪ ଘଡ଼ି',
    shortEn: '2+4 ghati',
    descOr: 'ଜ୍ୟେଷ୍ଠା ଶେଷ ୨ ଘଡ଼ି (୪୮ ମି.) + ମୂଳ ଆରମ୍ଭ ୪ ଘଡ଼ି (୯୬ ମି.) — ନାରଦ/କଠୋର ମତ',
    descEn: 'Last 2 ghati (48 min) of Jyeshtha + first 4 ghati (96 min) of Mula (strict)',
  },
  {
    id: '1_1',
    beforeGhati: 1,
    afterGhati: 1,
    beforeMin: 24,
    afterMin: 24,
    shortOr: '୧+୧ ଘଡ଼ି',
    shortEn: '1+1 ghati',
    descOr: 'ଜ୍ୟେଷ୍ଠା ଶେଷ ୧ ଘଡ଼ି (୨୪ ମି.) + ମୂଳ ଆରମ୍ଭ ୧ ଘଡ଼ି (୨୪ ମି.) — ସୂକ୍ଷ୍ମ ପୂର୍ବ-ଭାରତୀୟ ମତ',
    descEn: 'Last 1 ghati (24 min) of Jyeshtha + first 1 ghati (24 min) of Mula (narrow)',
  },
];

export interface PadaDetail {
  nakshatraIndex: number; // 0, 8, 9, 17, 18, 26
  nakshatraOr: string;
  nakshatraEn: string;
  pada: number; // 1..4
  ruler: 'ketu' | 'mercury';
  isStrictNak: boolean; // Ashlesha, Jyeshtha, Mula in Odisha practice
  severity: PadaSeverity;
  spanLabel: string;
  resultOr: string;
  resultEn: string;
  noteOr: string;
  noteEn: string;
}

export const GANDA_MULA_NAKSHATRAS = new Set([0, 8, 9, 17, 18, 26]);
export const STRICT_ODISHA_NAKS = new Set([8, 17, 18]);

export const GANDA_MULA_PADAS: ReadonlyArray<PadaDetail> = [
  // Ashwini (0) — Ketu — Aries 0°–13°20'
  {
    nakshatraIndex: 0,
    nakshatraOr: 'ଅଶ୍ୱିନୀ',
    nakshatraEn: 'Ashwini',
    pada: 1,
    ruler: 'ketu',
    isStrictNak: false,
    severity: 'high',
    spanLabel: '0°00′–3°20′',
    resultOr: 'ପିତାଙ୍କ ପାଇଁ କଷ୍ଟ/ପ୍ରତିକୂଳତା',
    resultEn: 'Concern for father (strict)',
    noteOr: 'ସନ୍ଧି ପାଦ — ୨୭ ଦିନରେ ଗଣ୍ଡମୂଳ ଶାନ୍ତି ଶୁଭ',
    noteEn: 'Junction pada — 27-day Shanti recommended',
  },
  {
    nakshatraIndex: 0,
    nakshatraOr: 'ଅଶ୍ୱିନୀ',
    nakshatraEn: 'Ashwini',
    pada: 2,
    ruler: 'ketu',
    isStrictNak: false,
    severity: 'favorable',
    spanLabel: '3°20′–6°40′',
    resultOr: 'ଧନ ଓ ସୁଖ-ସମୃଦ୍ଧି',
    resultEn: 'Wealth & comfort',
    noteOr: 'ଶୁଭ ପାଦ — ସାଧାରଣ ପୂଜା ଯଥେଷ୍ଟ',
    noteEn: 'Favorable pada — simple puja suffices',
  },
  {
    nakshatraIndex: 0,
    nakshatraOr: 'ଅଶ୍ୱିନୀ',
    nakshatraEn: 'Ashwini',
    pada: 3,
    ruler: 'ketu',
    isStrictNak: false,
    severity: 'favorable',
    spanLabel: '6°40′–10°00′',
    resultOr: 'ସୁଖ, ପଦବୀ ଓ ଯଶ',
    resultEn: 'Status & happiness',
    noteOr: 'ଶୁଭ ପାଦ',
    noteEn: 'Favorable pada',
  },
  {
    nakshatraIndex: 0,
    nakshatraOr: 'ଅଶ୍ୱିନୀ',
    nakshatraEn: 'Ashwini',
    pada: 4,
    ruler: 'ketu',
    isStrictNak: false,
    severity: 'favorable',
    spanLabel: '10°00′–13°20′',
    resultOr: 'ସମ୍ମାନ ଓ ଉନ୍ନତି',
    resultEn: 'Prosperity & honor',
    noteOr: 'ଶୁଭ ପାଦ',
    noteEn: 'Favorable pada',
  },

  // Ashlesha (8) — Mercury — Cancer 16°40'–30°00'
  {
    nakshatraIndex: 8,
    nakshatraOr: 'ଅଶ୍ଳେଷା',
    nakshatraEn: 'Ashlesha',
    pada: 1,
    ruler: 'mercury',
    isStrictNak: true,
    severity: 'mild',
    spanLabel: '16°40′–20°00′',
    resultOr: 'ସାଧାରଣତଃ ଶୁଭ (ସ୍ୱଳ୍ପ ସୂଚନା)',
    resultEn: 'Generally favorable (mild)',
    noteOr: 'କେତେକ ମତରେ ସାମାନ୍ୟ ଶାନ୍ତି',
    noteEn: 'Optional mild Shanti in some lineages',
  },
  {
    nakshatraIndex: 8,
    nakshatraOr: 'ଅଶ୍ଳେଷା',
    nakshatraEn: 'Ashlesha',
    pada: 2,
    ruler: 'mercury',
    isStrictNak: true,
    severity: 'moderate',
    spanLabel: '20°00′–23°20′',
    resultOr: 'ଧନ ହାନି ବା ଅର୍ଥ-ଚିନ୍ତା',
    resultEn: 'Financial loss / strain',
    noteOr: '୨୭ ଦିନରେ ବୁଧ-ନକ୍ଷତ୍ର ଶାନ୍ତି',
    noteEn: '27-day Shanti advised',
  },
  {
    nakshatraIndex: 8,
    nakshatraOr: 'ଅଶ୍ଳେଷା',
    nakshatraEn: 'Ashlesha',
    pada: 3,
    ruler: 'mercury',
    isStrictNak: true,
    severity: 'high',
    spanLabel: '23°20′–26°40′',
    resultOr: 'ମାତାଙ୍କ ପାଇଁ କଷ୍ଟ/ପ୍ରତିକୂଳତା',
    resultEn: 'Concern for mother',
    noteOr: 'ପ୍ରମୁଖ ପାଦ — ବିଧିବଦ୍ଧ ଶାନ୍ତି ଆବଶ୍ୟକ',
    noteEn: 'Key pada — formal Shanti advised',
  },
  {
    nakshatraIndex: 8,
    nakshatraOr: 'ଅଶ୍ଳେଷା',
    nakshatraEn: 'Ashlesha',
    pada: 4,
    ruler: 'mercury',
    isStrictNak: true,
    severity: 'high',
    spanLabel: '26°40′–30°00′',
    resultOr: 'ପିତାଙ୍କ ପାଇଁ କଷ୍ଟ (ସନ୍ଧି ପାଦ)',
    resultEn: 'Concern for father (junction)',
    noteOr: 'ଗଣ୍ଡାନ୍ତ ସନ୍ଧି — ୨୭ ଦିନରେ ଶାନ୍ତି',
    noteEn: 'Gandanta junction — 27-day Shanti advised',
  },

  // Magha (9) — Ketu — Leo 0°–13°20'
  {
    nakshatraIndex: 9,
    nakshatraOr: 'ମଘା',
    nakshatraEn: 'Magha',
    pada: 1,
    ruler: 'ketu',
    isStrictNak: false,
    severity: 'high',
    spanLabel: '0°00′–3°20′',
    resultOr: 'ମାତାଙ୍କ ପାଇଁ କଷ୍ଟ (ସନ୍ଧି ପାଦ)',
    resultEn: 'Concern for mother (junction)',
    noteOr: 'ଗଣ୍ଡାନ୍ତ ସନ୍ଧି — ଶାନ୍ତି ଶ୍ରେୟସ୍କର',
    noteEn: 'Gandanta junction — Shanti advised',
  },
  {
    nakshatraIndex: 9,
    nakshatraOr: 'ମଘା',
    nakshatraEn: 'Magha',
    pada: 2,
    ruler: 'ketu',
    isStrictNak: false,
    severity: 'moderate',
    spanLabel: '3°20′–6°40′',
    resultOr: 'ପିତାଙ୍କ ପାଇଁ ଚିନ୍ତା',
    resultEn: 'Concern for father',
    noteOr: 'ମଧ୍ୟମ ଦୋଷ — କେତୁ/ପିତୃ ଶାନ୍ତି',
    noteEn: 'Moderate — Ketu/Pitru Shanti',
  },
  {
    nakshatraIndex: 9,
    nakshatraOr: 'ମଘା',
    nakshatraEn: 'Magha',
    pada: 3,
    ruler: 'ketu',
    isStrictNak: false,
    severity: 'favorable',
    spanLabel: '6°40′–10°00′',
    resultOr: 'ସୁଖ ଓ ସନ୍ତୋଷ',
    resultEn: 'Comfort & happiness',
    noteOr: 'ଶୁଭ ପାଦ',
    noteEn: 'Favorable pada',
  },
  {
    nakshatraIndex: 9,
    nakshatraOr: 'ମଘା',
    nakshatraEn: 'Magha',
    pada: 4,
    ruler: 'ketu',
    isStrictNak: false,
    severity: 'favorable',
    spanLabel: '10°00′–13°20′',
    resultOr: 'ଧନ ଓ ବିଦ୍ୟା ଲାଭ',
    resultEn: 'Wealth & learning',
    noteOr: 'ଶୁଭ ପାଦ',
    noteEn: 'Favorable pada',
  },

  // Jyeshtha (17) — Mercury — Scorpio 16°40'–30°00'
  {
    nakshatraIndex: 17,
    nakshatraOr: 'ଜ୍ୟେଷ୍ଠା',
    nakshatraEn: 'Jyeshtha',
    pada: 1,
    ruler: 'mercury',
    isStrictNak: true,
    severity: 'moderate',
    spanLabel: '16°40′–20°00′',
    resultOr: 'ଜ୍ୟେଷ୍ଠ ଭ୍ରାତାଙ୍କ ପାଇଁ ଚିନ୍ତା',
    resultEn: 'Concern for elder brother',
    noteOr: 'ମଧ୍ୟମ ଦୋଷ — ଶାନ୍ତି ଶୁଭ',
    noteEn: 'Moderate — Shanti helpful',
  },
  {
    nakshatraIndex: 17,
    nakshatraOr: 'ଜ୍ୟେଷ୍ଠା',
    nakshatraEn: 'Jyeshtha',
    pada: 2,
    ruler: 'mercury',
    isStrictNak: true,
    severity: 'moderate',
    spanLabel: '20°00′–23°20′',
    resultOr: 'କନିଷ୍ଠ ଭ୍ରାତାଙ୍କ ପାଇଁ ଚିନ୍ତା',
    resultEn: 'Concern for younger brother',
    noteOr: 'ମଧ୍ୟମ ଦୋଷ',
    noteEn: 'Moderate',
  },
  {
    nakshatraIndex: 17,
    nakshatraOr: 'ଜ୍ୟେଷ୍ଠା',
    nakshatraEn: 'Jyeshtha',
    pada: 3,
    ruler: 'mercury',
    isStrictNak: true,
    severity: 'high',
    spanLabel: '23°20′–26°40′',
    resultOr: 'ମାତାଙ୍କ ପାଇଁ କଷ୍ଟ',
    resultEn: 'Concern for mother',
    noteOr: 'ପ୍ରମୁଖ ପାଦ — ଶାନ୍ତି ଆବଶ୍ୟକ',
    noteEn: 'Key pada — Shanti advised',
  },
  {
    nakshatraIndex: 17,
    nakshatraOr: 'ଜ୍ୟେଷ୍ଠା',
    nakshatraEn: 'Jyeshtha',
    pada: 4,
    ruler: 'mercury',
    isStrictNak: true,
    severity: 'high',
    spanLabel: '26°40′–30°00′',
    resultOr: 'ନିଜ/ପିତାଙ୍କ ପାଇଁ ପ୍ରବଳ ଚିନ୍ତା',
    resultEn: 'Concern for self/father (strong)',
    noteOr: 'ଅଭୁକ୍ତ ମୂଳ ସନ୍ଧି — ୨୭ ଦିନରେ ଶାନ୍ତି',
    noteEn: 'Abhukta Mula border — formal 27-day Shanti',
  },

  // Mula (18) — Ketu — Sagittarius 0°–13°20'
  {
    nakshatraIndex: 18,
    nakshatraOr: 'ମୂଳ',
    nakshatraEn: 'Mula',
    pada: 1,
    ruler: 'ketu',
    isStrictNak: true,
    severity: 'high',
    spanLabel: '0°00′–3°20′',
    resultOr: 'ପିତାଙ୍କ ପାଇଁ ପ୍ରବଳ କଷ୍ଟ',
    resultEn: 'Concern for father (strict)',
    noteOr: 'ଅଭୁକ୍ତ ମୂଳ ସନ୍ଧି — ବିଧିବଦ୍ଧ ଶାନ୍ତି',
    noteEn: 'Abhukta Mula border — formal 27-day Shanti',
  },
  {
    nakshatraIndex: 18,
    nakshatraOr: 'ମୂଳ',
    nakshatraEn: 'Mula',
    pada: 2,
    ruler: 'ketu',
    isStrictNak: true,
    severity: 'high',
    spanLabel: '3°20′–6°40′',
    resultOr: 'ମାତାଙ୍କ ପାଇଁ କଷ୍ଟ',
    resultEn: 'Concern for mother',
    noteOr: 'ପ୍ରମୁଖ ପାଦ — ଶାନ୍ତି ଆବଶ୍ୟକ',
    noteEn: 'Key pada — Shanti advised',
  },
  {
    nakshatraIndex: 18,
    nakshatraOr: 'ମୂଳ',
    nakshatraEn: 'Mula',
    pada: 3,
    ruler: 'ketu',
    isStrictNak: true,
    severity: 'moderate',
    spanLabel: '6°40′–10°00′',
    resultOr: 'ଧନ ହାନି/ବ୍ୟୟ ଚିନ୍ତା',
    resultEn: 'Financial loss / expenses',
    noteOr: 'ମଧ୍ୟମ ଦୋଷ',
    noteEn: 'Moderate',
  },
  {
    nakshatraIndex: 18,
    nakshatraOr: 'ମୂଳ',
    nakshatraEn: 'Mula',
    pada: 4,
    ruler: 'ketu',
    isStrictNak: true,
    severity: 'favorable',
    spanLabel: '10°00′–13°20′',
    resultOr: 'ଶୁଭ ଓ ପରିବାର ସହଯୋଗ',
    resultEn: 'Auspicious / family support',
    noteOr: 'ଶୁଭ ପାଦ — କଠୋର ନିଷେଧ ନାହିଁ',
    noteEn: 'Auspicious — no strict restriction',
  },

  // Revati (26) — Mercury — Pisces 16°40'–30°00'
  {
    nakshatraIndex: 26,
    nakshatraOr: 'ରେବତୀ',
    nakshatraEn: 'Revati',
    pada: 1,
    ruler: 'mercury',
    isStrictNak: false,
    severity: 'favorable',
    spanLabel: '16°40′–20°00′',
    resultOr: 'ଧନ ଓ ରାଜସମ୍ମାନ',
    resultEn: 'Wealth & status',
    noteOr: 'ଶୁଭ ପାଦ',
    noteEn: 'Favorable pada',
  },
  {
    nakshatraIndex: 26,
    nakshatraOr: 'ରେବତୀ',
    nakshatraEn: 'Revati',
    pada: 2,
    ruler: 'mercury',
    isStrictNak: false,
    severity: 'favorable',
    spanLabel: '20°00′–23°20′',
    resultOr: 'ଉଚ୍ଚ ପଦବୀ ଓ ସୁଖ',
    resultEn: 'High position & comfort',
    noteOr: 'ଶୁଭ ପାଦ',
    noteEn: 'Favorable pada',
  },
  {
    nakshatraIndex: 26,
    nakshatraOr: 'ରେବତୀ',
    nakshatraEn: 'Revati',
    pada: 3,
    ruler: 'mercury',
    isStrictNak: false,
    severity: 'favorable',
    spanLabel: '23°20′–26°40′',
    resultOr: 'ସମୃଦ୍ଧି ଓ ପ୍ରସନ୍ନତା',
    resultEn: 'Prosperity & joy',
    noteOr: 'ଶୁଭ ପାଦ',
    noteEn: 'Favorable pada',
  },
  {
    nakshatraIndex: 26,
    nakshatraOr: 'ରେବତୀ',
    nakshatraEn: 'Revati',
    pada: 4,
    ruler: 'mercury',
    isStrictNak: false,
    severity: 'moderate',
    spanLabel: '26°40′–30°00′',
    resultOr: 'କଷ୍ଟ/ଅଧିକ ବ୍ୟୟ (ସନ୍ଧି ପାଦ)',
    resultEn: 'Challenges / expense (junction)',
    noteOr: 'ଗଣ୍ଡାନ୍ତ ସନ୍ଧି — ୨୭ ଦିନରେ ଶାନ୍ତି',
    noteEn: 'Gandanta junction — 27-day Shanti advised',
  },
];

export interface AbhuktaEvaluation {
  variant: AbhuktaVariant;
  active: boolean;
  windowStartDate: string | null;
  windowStartTime: string | null;
  windowEndDate: string | null;
  windowEndTime: string | null;
  borderDate: string | null;
  borderTime: string | null;
  minutesFromBorder: number | null;
}

export interface NakshatraGandantaResult {
  moonLon: number;
  nakshatraIndex: number; // 0..26
  nakshatraOr: string;
  nakshatraEn: string;
  pada: number; // 1..4
  ruler: 'ketu' | 'mercury' | null;
  isGandaMula: boolean;
  isStrictOdishaNak: boolean;
  nakStartDate: string;
  nakStartTime: string;
  nakEndDate: string;
  nakEndTime: string;
  junctionDeg: number | null; // 0, 120, 240
  junctionLabelOr: string | null;
  junctionLabelEn: string | null;
  junctionDate: string | null;
  junctionTime: string | null;
  absDistDeg: number | null;
  minutesFromJunction: number | null;
  inOnePadaSandhi: boolean;
  inTwoGhatiSandhi: boolean;
  inOneGhatiSandhi: boolean;
  activePadaDetail: PadaDetail | null;
  shantiReturnDate: string | null;
  shantiReturnTime: string | null;
  shantiReturnEndDate: string | null;
  shantiReturnEndTime: string | null;
  abhuktaChecks: Record<AbhuktaVariant, AbhuktaEvaluation>;
}

export interface TithiGandantaResult {
  tithiIndex: number; // 0..29
  tithiNumber15: number; // 1..15
  paksha: 'shukla' | 'krishna';
  tithiNameOr: string;
  tithiNameEn: string;
  tithiStartDate: string;
  tithiStartTime: string;
  tithiEndDate: string;
  tithiEndTime: string;
  active: boolean; // within 2 ghatis (48 min) of a Purna->Nanda junction
  inTwoGhati: boolean;
  inOneGhati: boolean;
  isPurnaEdge: boolean; // 5, 10, 15 near end
  isNandaEdge: boolean; // 1, 6, 11 near start
  pairLabelOr: string | null;
  pairLabelEn: string | null;
  junctionDate: string | null;
  junctionTime: string | null;
  minutesFromJunction: number | null;
}

export interface LagnaGandantaResult {
  lagnaSidDeg: number;
  rashiIndex: number;
  rashiOr: string;
  rashiEn: string;
  degInSignStr: string;
  junctionDeg: number; // 0, 120, 240
  junctionLabelOr: string;
  junctionLabelEn: string;
  signedDistDeg: number; // negative = water side, positive = fire side
  absDistDeg: number;
  crossingDate: string | null;
  crossingTime: string | null;
  minutesFromJunction: number | null;
  inOnePada: boolean; // <= 3°20'
  inOneDeg: boolean; // <= 1°
  inOneGhati: boolean; // <= 24 min
  inHalfGhati: boolean; // <= 12 min
  active: boolean; // within 1 ghati (24 min) or <= 1°
}

export interface RemedyItem {
  id: string;
  categoryOr: string;
  categoryEn: string;
  titleOr: string;
  titleEn: string;
  timingOr: string;
  timingEn: string;
  stepsOr: string[];
  stepsEn: string[];
  noteOr?: string;
  noteEn?: string;
}

export interface GandaMulaReport {
  date: string;
  time: string;
  nakshatra: NakshatraGandantaResult;
  tithi: TithiGandantaResult;
  lagna: LagnaGandantaResult;
  remedies: RemedyItem[];
}

const UNIX_EPOCH_JD = 2440587.5;
const MS_PER_DAY = 86400000;
const NAK_SPAN = 360 / 27;
const PADA_SPAN = NAK_SPAN / 4; // 3°20' = 3.3333°

const JUNCTION_LABELS: Record<number, { or: string; en: string }> = {
  0: { or: 'ମୀନ → ମେଷ (ରେବତୀ–ଅଶ୍ୱିନୀ · ୦°)', en: 'Pisces → Aries (Revati–Ashwini · 0°)' },
  120: { or: 'କର୍କଟ → ସିଂହ (ଅଶ୍ଳେଷା–ମଘା · ୧୨୦°)', en: 'Cancer → Leo (Ashlesha–Magha · 120°)' },
  240: { or: 'ବିଛା → ଧନୁ (ଜ୍ୟେଷ୍ଠା–ମୂଳ · ୨୪୦°)', en: 'Scorpio → Sagittarius (Jyeshtha–Mula · 240°)' },
};

const LAGNA_JUNCTION_LABELS: Record<number, { or: string; en: string }> = {
  0: { or: 'ମୀନ → ମେଷ (୦°)', en: 'Pisces → Aries (0°)' },
  120: { or: 'କର୍କଟ → ସିଂହ (୧୨୦°)', en: 'Cancer → Leo (120°)' },
  240: { or: 'ବିଛା → ଧନୁ (୨୪୦°)', en: 'Scorpio → Sagittarius (240°)' },
};

function jdToLocal(jdUT: number, tzOffsetHours: number): { date: string; time: string } {
  const localMs = (jdUT - UNIX_EPOCH_JD) * MS_PER_DAY + tzOffsetHours * 3600000;
  const iso = new Date(localMs).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
}

function buildRemedies(nak: NakshatraGandantaResult): RemedyItem[] {
  const items: RemedyItem[] = [];
  const isKetu = nak.ruler === 'ketu';
  const isMercury = nak.ruler === 'mercury';

  // 1. Standard 27-day Ganda Mula Shanti Vidhi
  items.push({
    id: 'shanti_27day',
    categoryOr: 'ପ୍ରମୁଖ ଶାନ୍ତି ବିଧି',
    categoryEn: 'Primary Shanti Ritual',
    titleOr: '୨୭ ଦିନରେ ଗଣ୍ଡମୂଳ ଶାନ୍ତି ପୂଜା (ଜନ୍ମ ନକ୍ଷତ୍ର ପ୍ରତ୍ୟାବର୍ତ୍ତନ)',
    titleEn: '27-Day Ganda Mula Shanti Puja (Nakshatra Return)',
    timingOr:
      nak.shantiReturnDate && nak.shantiReturnTime
        ? `ପରବର୍ତ୍ତୀ ଜନ୍ମ ନକ୍ଷତ୍ର: ${nak.shantiReturnDate} (${nak.shantiReturnTime.slice(0, 5)})`
        : 'ଜନ୍ମର ପ୍ରାୟ ୨୭ ଦିନ ପରେ ସେହି ନକ୍ଷତ୍ର ଫେରିଲେ',
    timingEn:
      nak.shantiReturnDate && nak.shantiReturnTime
        ? `Next return of birth Nakshatra: ${nak.shantiReturnDate} (${nak.shantiReturnTime.slice(0, 5)})`
        : 'Performed ~27 days after birth when the same Nakshatra returns',
    stepsOr: [
      'ସପ୍ତକୂପ/ସପ୍ତସମୁଦ୍ର ଜଳ, ସପ୍ତମୃତ୍ତିକା ଓ ପଞ୍ଚପଲ୍ଲବ ସହିତ କଳଶ ସ୍ଥାପନ କରନ୍ତୁ।',
      'ପାରମ୍ପରିକ ବିଧି ଅନୁଯାୟୀ ୨୭ଟି ବୃକ୍ଷପତ୍ର/ଡାଳ (ସପ୍ତବିଂଶତି) ଓ ସାତ ପ୍ରକାର ଶସ୍ୟ ବ୍ୟବହାର କରନ୍ତୁ।',
      'ଗଣେଶ, ନବଗ୍ରହ, ରୁଦ୍ର (ମହାମୃତ୍ୟୁଞ୍ଜୟ) ଏବଂ ଜନ୍ମ ନକ୍ଷତ୍ରର ଅଧିଷ୍ଠାତ୍ରୀ ଦେବତାଙ୍କ ପୂଜା ଓ ହୋମ କରାନ୍ତୁ।',
      'ପୂଜା ଶେଷରେ ମାତାପିତା ଓ ଶିଶୁ କଳଶ ଜଳରେ ଅଭିଷେକ ହୋଇ ବ୍ରାହ୍ମଣ ଭୋଜନ ଓ ଅନ୍ନ/ବସ୍ତ୍ର ଦାନ ଦିଅନ୍ତୁ।',
    ],
    stepsEn: [
      'Install a Kalasha with water from 7 wells/rivers (Saptakoopa), soil from 7 sacred spots (Saptamrittika), and Panchapallava leaves.',
      'Include 27 traditional leaves/twigs (Saptavimshati) and 7 sacred grains (Saptadhanya) per purohit vidhi.',
      'Perform Ganesh, Navagraha, Rudra/Mahamrityunjaya, and birth Nakshatra deity worship with Homa.',
      'Conclude with Kalasha water blessing for child and parents, followed by anna/vastra dana.',
    ],
    noteOr:
      'ଓଡ଼ିଶାର ଅନେକ ପରିବାରରେ ପୁରୋହିତଙ୍କ ପରାମର୍ଶ ଅନୁଯାୟୀ ୨୧ତମ ଦିନ (ଏକୁଇଶିଆ) କିମ୍ବା ଅଶୌଚ ଶେଷ ୧୨ତମ ଦିନରେ ସଂଯୁକ୍ତ ଶାନ୍ତି କରାଯାଇଥାଏ।',
    noteEn:
      'In many Odisha traditions, families coordinate Shanti with the 21st-day Ekuishia or 12th day post-Ashaucha when advised by their purohit.',
  });

  // 2. Traditional Father Viewing Rule (Pita Darshana Nishedha)
  items.push({
    id: 'pita_darshana',
    categoryOr: 'ନବଜାତ ପରମ୍ପରା',
    categoryEn: 'Newborn Custom',
    titleOr: 'ପିତା ଦର୍ଶନ ନିଷେଧ (କଠୋର ପାଦ / ଅଭୁକ୍ତ ମୂଳ ପାଇଁ)',
    titleEn: 'Pita Darshana Custom (Strict Padas / Abhukta Mula)',
    timingOr: 'ଶାନ୍ତି ପୂଜା ସମାପ୍ତ ହେବା ପର୍ଯ୍ୟନ୍ତ',
    timingEn: 'Until the Shanti ritual is completed',
    stepsOr: [
      'ମୂଳ ୧ମ, ଅଶ୍ୱିନୀ ୧ମ, ଜ୍ୟେଷ୍ଠା ୪ର୍ଥ, ଅଶ୍ଳେଷା ୪ର୍ଥ କିମ୍ବା ଅଭୁକ୍ତ ମୂଳ ହେଲେ ପାରମ୍ପରିକ ବିଧି ଅନୁସାରେ ପିତା ପ୍ରଥମେ ଶିଶୁର ଛବି ଘିଅ/ତେଲ ବା ଜଳପାତ୍ରରେ ଦେଖିବାର ପ୍ରଥା ଅଛି।',
      'ଶାନ୍ତି ପୂଜା ଦିନ ସ୍ୱସ୍ତିବାଚନ ପରେ ସ୍ୱାଭାବିକ ଭାବରେ ଦର୍ଶନ ଓ ଆଶୀର୍ବାଦ ନିଆଯାଏ।',
    ],
    stepsEn: [
      'For strict junction padas (Mula P1, Ashwini P1, Jyeshtha P4, Ashlesha P4, or Abhukta Mula), traditional custom suggests the father first see the newborn’s reflection in ghee, oil, or a bowl of water.',
      'After the Shanti puja and blessings, normal interaction follows immediately.',
    ],
    noteOr: 'ସୂଚନା: ଏହା ଏକ ପ୍ରତୀକାତ୍ମକ ଧାର୍ମିକ ପରମ୍ପରା, କୌଣସି ଚିକିତ୍ସାଗତ ବା ବାଧ୍ୟତାମୂଳକ ପ୍ରତିବନ୍ଧକ ନୁହେଁ।',
    noteEn: 'Note: This is a symbolic cultural tradition, not a medical restriction.',
  });

  // 3. Nakshatra Lord Specific Mantra & Dana
  if (isKetu || !isMercury) {
    items.push({
      id: 'ketu_remedy',
      categoryOr: 'କେତୁ-ନକ୍ଷତ୍ର ଉପାୟ',
      categoryEn: 'Ketu-Ruled Remedy',
      titleOr: 'ଅଶ୍ୱିନୀ / ମଘା / ମୂଳ — କେତୁ ବୀଜ ମନ୍ତ୍ର ଓ ଦାନ',
      titleEn: 'Ashwini / Magha / Mula — Ketu Mantra & Dana',
      timingOr: 'ମଙ୍ଗଳବାର କିମ୍ବା ଶନିବାର (ଏବଂ ଜନ୍ମ ନକ୍ଷତ୍ର ଦିନ)',
      timingEn: 'Tuesdays, Saturdays, or monthly birth Nakshatra',
      stepsOr: [
        'ଶ୍ରୀ ଗଣେଶଙ୍କ ଉପାସନା ଓ “ଓଁ ସ୍ରାଂ ସ୍ରୀଂ ସ୍ରୌଂ ସଃ କେତବେ ନମଃ” ମନ୍ତ୍ର ୧୦୮ ଥର ଜପ କରନ୍ତୁ।',
        'କଳା/ଧଳା ରାଶି, କମ୍ବଳ, ସପ୍ତଧାନ୍ୟ ବା ବସ୍ତ୍ର ଅସହାୟଙ୍କୁ ଦାନ କରନ୍ତୁ।',
        'କୁକୁର ବା ଗୋମାତାଙ୍କୁ ଅନ୍ନ/ରୁଟି ଖାଇବାକୁ ଦିଅନ୍ତୁ।',
      ],
      stepsEn: [
        'Worship Lord Ganesha and chant “Om Sram Srim Sraum Sah Ketave Namah” 108 times.',
        'Donate sesame seeds, warm blankets, or mixed grains (Saptadhanya) to those in need.',
        'Feed stray dogs or cows regularly as a gentle Ketu pacification.',
      ],
    });
  }

  if (isMercury || !isKetu) {
    items.push({
      id: 'mercury_remedy',
      categoryOr: 'ବୁଧ-ନକ୍ଷତ୍ର ଉପାୟ',
      categoryEn: 'Mercury-Ruled Remedy',
      titleOr: 'ଅଶ୍ଳେଷା / ଜ୍ୟେଷ୍ଠା / ରେବତୀ — ବୁଧ ବୀଜ ମନ୍ତ୍ର ଓ ଦାନ',
      titleEn: 'Ashlesha / Jyeshtha / Revati — Mercury Mantra & Dana',
      timingOr: 'ବୁଧବାର (ଏବଂ ଜନ୍ମ ନକ୍ଷତ୍ର ଦିନ)',
      timingEn: 'Wednesdays or monthly birth Nakshatra',
      stepsOr: [
        'ବିଷ୍ଣୁ ସହସ୍ରନାମ ପାଠ/ଶ୍ରବଣ, ତୁଳସୀ ଅର୍ପଣ ଓ “ଓଁ ବ୍ରାଂ ବ୍ରୀଂ ବ୍ରୌଂ ସଃ ବୁଧାୟ ନମଃ” ୧୦୮ ଥର ଜପ କରନ୍ତୁ।',
        'ସବୁଜ ମୁଗ, ସବୁଜ ବସ୍ତ୍ର ବା ଶାଗସବଜି ଦାନ କରନ୍ତୁ।',
        'ଗୋମାତାଙ୍କୁ ସବୁଜ ଘାସ/ମୁଗ ଓ ଶିଶୁଙ୍କୁ ବିଦ୍ୟା ସାମଗ୍ରୀ ଦାନ ଶୁଭ।',
      ],
      stepsEn: [
        'Recite/listen to Vishnu Sahasranama, offer Tulasi, and chant “Om Bram Brim Braum Sah Budhaya Namah” 108 times.',
        'Donate whole green moong, green cloth, or fresh vegetables.',
        'Feed green fodder to cows or support students with books/supplies.',
      ],
    });
  }

  // 4. Ongoing / Adult Remedies
  items.push({
    id: 'adult_remedy',
    categoryOr: 'ବୟସ୍କ / ବିଳମ୍ବିତ ଶାନ୍ତି',
    categoryEn: 'Adult / Later-Life Remedies',
    titleOr: 'ଶୈଶବରେ ଶାନ୍ତି ହୋଇନଥିଲେ ପରବର୍ତ୍ତୀ ପ୍ରତିକାର',
    titleEn: 'If Shanti Was Missed in Infancy',
    timingOr: 'ଯେକୌଣସି ଶୁଭ ଜନ୍ମ ନକ୍ଷତ୍ର ପ୍ରତ୍ୟାବର୍ତ୍ତନରେ',
    timingEn: 'Any auspicious return of the birth Nakshatra',
    stepsOr: [
      'ବୟସ ଯେତେ ହେଲେ ମଧ୍ୟ ଜନ୍ମ ନକ୍ଷତ୍ର ଦିନ ସଂକ୍ଷିପ୍ତ ଗଣ୍ଡମୂଳ ଶାନ୍ତି, ରୁଦ୍ରାଭିଷେକ ବା ମହାମୃତ୍ୟୁଞ୍ଜୟ ଜପ କରାଇ ପାରିବେ।',
      'ମଙ୍ଗଳବାର ଓ ବୁଧବାର ଘିଅ ଦୀପ ଜଳାଇ ଇଷ୍ଟଦେବତାଙ୍କ ସ୍ମରଣ ଓ ନିୟମିତ ଅନ୍ନଦାନ କରନ୍ତୁ।',
      'ଶକ୍ତିଶାଳୀ ଲଗ୍ନ, ଗୁରୁ ଦୃଷ୍ଟି ଓ ଶୁଭ ଦଶା ଦୋଷର ପ୍ରଭାବକୁ ବହୁତ କମ୍ କରିଥାଏ।',
    ],
    stepsEn: [
      'A concise Ganda Mula Shanti, Rudrabhisheka, or Mahamrityunjaya japa can still be performed on any return of the birth Nakshatra.',
      'Light a ghee lamp on Tuesdays/Wednesdays and practice periodic anna-dana.',
      'Classical texts also emphasize that a strong Lagna and Jupiter’s aspect greatly soften Gandanta effects.',
    ],
  });

  return items;
}

export function getEffectiveSeverity(
  report: GandaMulaReport,
  variant: AbhuktaVariant
): {
  level: GandaMulaSeverity;
  titleOr: string;
  titleEn: string;
  summaryOr: string;
  summaryEn: string;
} {
  const abh = report.nakshatra.abhuktaChecks[variant];
  const nak = report.nakshatra;
  const tithi = report.tithi;
  const lagna = report.lagna;

  if (abh.active) {
    return {
      level: 'high',
      titleOr: 'ଅଭୁକ୍ତ ମୂଳ ଦୋଷ ସକ୍ରିୟ',
      titleEn: 'Abhukta Mula Active',
      summaryOr: 'ଜ୍ୟେଷ୍ଠା–ମୂଳ ସନ୍ଧିର ସବୁଠାରୁ ସମ୍ବେଦନଶୀଳ ସମୟ; ୨୭ ଦିନରେ ବିଧିବଦ୍ଧ ଶାନ୍ତି ପରାମର୍ଶ।',
      summaryEn: 'Highest-sensitivity Jyeshtha–Mula border window; formal 27-day Shanti advised.',
    };
  }

  const padaSev = nak.activePadaDetail?.severity ?? null;
  if (
    padaSev === 'high' ||
    nak.inOneGhatiSandhi ||
    tithi.inOneGhati ||
    lagna.inHalfGhati
  ) {
    return {
      level: 'high',
      titleOr: 'ପ୍ରମୁଖ ଗଣ୍ଡମୂଳ / ଗଣ୍ଡାନ୍ତ ସକ୍ରିୟ',
      titleEn: 'Primary Ganda Mula / Gandanta Active',
      summaryOr: 'ସନ୍ଧି ସମୟ କିମ୍ବା ପ୍ରମୁଖ ପାଦ ଯୋଗୁଁ ବିଧିବଦ୍ଧ ଶାନ୍ତି ଓ ପ୍ରତିକାର ଶ୍ରେୟସ୍କର।',
      summaryEn: 'Strict junction window or primary pada detected; Shanti and remedies recommended.',
    };
  }

  if (
    padaSev === 'moderate' ||
    nak.inTwoGhatiSandhi ||
    tithi.inTwoGhati ||
    lagna.active
  ) {
    return {
      level: 'moderate',
      titleOr: 'ମଧ୍ୟମ ଗଣ୍ଡମୂଳ / ଗଣ୍ଡାନ୍ତ ସୂଚନା',
      titleEn: 'Moderate Ganda Mula / Gandanta',
      summaryOr: 'ମଧ୍ୟମ ପ୍ରଭାବ ଅଛି; ସାଧାରଣ ଶାନ୍ତି ପୂଜା, ମନ୍ତ୍ର ଜପ ଓ ଦାନ ଉପକାରୀ।',
      summaryEn: 'Moderate junction/pada indication; gentle Shanti, mantra, and dana are advised.',
    };
  }

  if (nak.isGandaMula && (padaSev === 'favorable' || padaSev === 'mild')) {
    return {
      level: 'favorable',
      titleOr: 'ଗଣ୍ଡମୂଳ ନକ୍ଷତ୍ର (ଶୁଭ/ମୃଦୁ ପାଦ)',
      titleEn: 'Ganda Mula Star (Favorable / Mild Pada)',
      summaryOr: 'ଏହି ପାଦଟି ଶାସ୍ତ୍ରମତେ ଶୁଭ ବା ମୃଦୁ; ସନ୍ଧିର ବାହାରେ ଥିବାରୁ କଠୋର ଦୋଷ ନାହିଁ।',
      summaryEn: 'This pada is classically favorable/mild and outside the tight junction window.',
    };
  }

  return {
    level: 'clear',
    titleOr: 'ଗଣ୍ଡମୂଳ ଓ ତ୍ରି-ଗଣ୍ଡାନ୍ତ ମୁକ୍ତ',
    titleEn: 'Clear of Ganda Mula & Tri-Gandanta',
    summaryOr: 'ଜନ୍ମ ନକ୍ଷତ୍ର, ତିଥି ଏବଂ ଲଗ୍ନ ତିନୋଟି ଯାକ ଜଳ-ଅଗ୍ନି / ପୂର୍ଣ୍ଣା-ନନ୍ଦା ସନ୍ଧିରୁ ମୁକ୍ତ ଅଛି।',
    summaryEn: 'Birth Nakshatra, Tithi, and Lagna are clear of the junction boundaries.',
  };
}

export async function computeGandaMula(
  query: GandaMulaQuery
): Promise<GandaMulaReport> {
  const swe = await getSwissEph();
  const timeNorm = query.time.length === 5 ? `${query.time}:00` : query.time;
  const utcDate = localToUtcDate(query.date, timeNorm, query.tzOffsetHours);

  const jdEvent = swe.julday(
    utcDate.getUTCFullYear(),
    utcDate.getUTCMonth() + 1,
    utcDate.getUTCDate(),
    utcDate.getUTCHours() +
      utcDate.getUTCMinutes() / 60 +
      utcDate.getUTCSeconds() / 3600
  );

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

  const sunSid = (jd: number) =>
    norm360(swe.calc_ut(jd, swe.SE_SUN, swe.SEFLG_SWIEPH)[0] - getAyan(jd));
  const moonSid = (jd: number) =>
    norm360(swe.calc_ut(jd, swe.SE_MOON, swe.SEFLG_SWIEPH)[0] - getAyan(jd));
  const tithiAngle = (jd: number) => norm360(moonSid(jd) - sunSid(jd));
  const ascSid = (jd: number) =>
    norm360(swe.houses(jd, query.lat, query.lon, 'P').ascmc[0] - getAyan(jd));

  const bisectCrossing = (
    fn: (jd: number) => number,
    target: number,
    loInit: number,
    hiInit: number
  ): number => {
    let lo = loInit;
    let hi = hiInit;
    const dLo = signedDeltaDeg(target, fn(lo));
    for (let k = 0; k < 28; k++) {
      const mid = (lo + hi) / 2;
      const dMid = signedDeltaDeg(target, fn(mid));
      if ((dLo <= 0 && dMid <= 0) || (dLo >= 0 && dMid >= 0)) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };

  const findCrossing = (
    fn: (jd: number) => number,
    target: number,
    startJd: number,
    direction: 1 | -1,
    stepDays: number,
    maxSteps: number
  ): number | null => {
    let prevJd = startJd;
    let prevD = signedDeltaDeg(target, fn(prevJd));
    for (let i = 0; i < maxSteps; i++) {
      const nextJd = prevJd + direction * stepDays;
      const nextD = signedDeltaDeg(target, fn(nextJd));
      if (
        Math.abs(prevD) < 90 &&
        Math.abs(nextD) < 90 &&
        ((prevD <= 0 && nextD >= 0) || (prevD >= 0 && nextD <= 0))
      ) {
        return direction === 1
          ? bisectCrossing(fn, target, prevJd, nextJd)
          : bisectCrossing(fn, target, nextJd, prevJd);
      }
      prevJd = nextJd;
      prevD = nextD;
    }
    return null;
  };

  // --- 1. NAKSHATRA GANDA MULA & ABHUKTA MULA ---
  const moonLon = moonSid(jdEvent);
  const nakIndex = Math.floor(moonLon / NAK_SPAN) % 27;
  const degInNak = moonLon - nakIndex * NAK_SPAN;
  const pada = Math.min(3, Math.floor(degInNak / PADA_SPAN)) + 1;
  const isGandaMula = GANDA_MULA_NAKSHATRAS.has(nakIndex);
  const isStrictOdishaNak = STRICT_ODISHA_NAKS.has(nakIndex);
  const ruler: 'ketu' | 'mercury' | null =
    nakIndex === 0 || nakIndex === 9 || nakIndex === 18
      ? 'ketu'
      : nakIndex === 8 || nakIndex === 17 || nakIndex === 26
        ? 'mercury'
        : null;

  const nakStartTarget = norm360(nakIndex * NAK_SPAN);
  const nakEndTarget = norm360((nakIndex + 1) * NAK_SPAN);
  const nakStartJd = findCrossing(moonSid, nakStartTarget, jdEvent, -1, 1 / 24, 48) ?? jdEvent;
  const nakEndJd = findCrossing(moonSid, nakEndTarget, jdEvent, 1, 1 / 24, 48) ?? jdEvent;

  const nakStartLocal = jdToLocal(nakStartJd, query.tzOffsetHours);
  const nakEndLocal = jdToLocal(nakEndJd, query.tzOffsetHours);

  // Nearest Water->Fire junction (0, 120, 240)
  let junctionDeg: number | null = null;
  let junctionJd: number | null = null;
  let absDistDeg: number | null = null;
  if (nakIndex === 26) {
    junctionDeg = 0;
    junctionJd = nakEndJd;
    absDistDeg = Math.abs(signedDeltaDeg(0, moonLon));
  } else if (nakIndex === 0) {
    junctionDeg = 0;
    junctionJd = nakStartJd;
    absDistDeg = Math.abs(signedDeltaDeg(0, moonLon));
  } else if (nakIndex === 8) {
    junctionDeg = 120;
    junctionJd = nakEndJd;
    absDistDeg = Math.abs(signedDeltaDeg(120, moonLon));
  } else if (nakIndex === 9) {
    junctionDeg = 120;
    junctionJd = nakStartJd;
    absDistDeg = Math.abs(signedDeltaDeg(120, moonLon));
  } else if (nakIndex === 17) {
    junctionDeg = 240;
    junctionJd = nakEndJd;
    absDistDeg = Math.abs(signedDeltaDeg(240, moonLon));
  } else if (nakIndex === 18) {
    junctionDeg = 240;
    junctionJd = nakStartJd;
    absDistDeg = Math.abs(signedDeltaDeg(240, moonLon));
  }

  const minutesFromJunction =
    junctionJd !== null ? Math.abs(jdEvent - junctionJd) * 1440 : null;
  const junctionLocal =
    junctionJd !== null ? jdToLocal(junctionJd, query.tzOffsetHours) : null;

  const inOnePadaSandhi = absDistDeg !== null && absDistDeg <= PADA_SPAN + 1e-6;
  const inTwoGhatiSandhi = minutesFromJunction !== null && minutesFromJunction <= 48;
  const inOneGhatiSandhi = minutesFromJunction !== null && minutesFromJunction <= 24;

  const activePadaDetail = isGandaMula
    ? GANDA_MULA_PADAS.find(
        (p) => p.nakshatraIndex === nakIndex && p.pada === pada
      ) ?? null
    : null;

  // Abhukta Mula across all 3 variants (240° Jyeshtha->Mula)
  const j240Jd =
    nakIndex === 17 ? nakEndJd : nakIndex === 18 ? nakStartJd : null;
  const abhuktaChecks = {} as Record<AbhuktaVariant, AbhuktaEvaluation>;
  for (const meta of ABHUKTA_VARIANTS) {
    if (j240Jd === null) {
      abhuktaChecks[meta.id] = {
        variant: meta.id,
        active: false,
        windowStartDate: null,
        windowStartTime: null,
        windowEndDate: null,
        windowEndTime: null,
        borderDate: null,
        borderTime: null,
        minutesFromBorder: null,
      };
    } else {
      const startJd = j240Jd - meta.beforeMin / 1440;
      const endJd = j240Jd + meta.afterMin / 1440;
      const sLoc = jdToLocal(startJd, query.tzOffsetHours);
      const eLoc = jdToLocal(endJd, query.tzOffsetHours);
      const bLoc = jdToLocal(j240Jd, query.tzOffsetHours);
      abhuktaChecks[meta.id] = {
        variant: meta.id,
        active: jdEvent >= startJd && jdEvent <= endJd,
        windowStartDate: sLoc.date,
        windowStartTime: sLoc.time,
        windowEndDate: eLoc.date,
        windowEndTime: eLoc.time,
        borderDate: bLoc.date,
        borderTime: bLoc.time,
        minutesFromBorder: Math.abs(jdEvent - j240Jd) * 1440,
      };
    }
  }

  // Next 27-day Nakshatra Return (Shanti Date)
  let shantiReturnDate: string | null = null;
  let shantiReturnTime: string | null = null;
  let shantiReturnEndDate: string | null = null;
  let shantiReturnEndTime: string | null = null;
  if (isGandaMula) {
    const retStartJd = findCrossing(
      moonSid,
      nakStartTarget,
      jdEvent + 22,
      1,
      2 / 24,
      120
    );
    if (retStartJd !== null) {
      const retStartLoc = jdToLocal(retStartJd, query.tzOffsetHours);
      shantiReturnDate = retStartLoc.date;
      shantiReturnTime = retStartLoc.time;
      const retEndJd = findCrossing(
        moonSid,
        nakEndTarget,
        retStartJd + 0.05,
        1,
        1 / 24,
        48
      );
      if (retEndJd !== null) {
        const retEndLoc = jdToLocal(retEndJd, query.tzOffsetHours);
        shantiReturnEndDate = retEndLoc.date;
        shantiReturnEndTime = retEndLoc.time;
      }
    }
  }

  const nakResult: NakshatraGandantaResult = {
    moonLon,
    nakshatraIndex: nakIndex,
    nakshatraOr: NAKSHATRAS[nakIndex].or,
    nakshatraEn: NAKSHATRAS[nakIndex].en,
    pada,
    ruler,
    isGandaMula,
    isStrictOdishaNak,
    nakStartDate: nakStartLocal.date,
    nakStartTime: nakStartLocal.time,
    nakEndDate: nakEndLocal.date,
    nakEndTime: nakEndLocal.time,
    junctionDeg,
    junctionLabelOr: junctionDeg !== null ? JUNCTION_LABELS[junctionDeg].or : null,
    junctionLabelEn: junctionDeg !== null ? JUNCTION_LABELS[junctionDeg].en : null,
    junctionDate: junctionLocal?.date ?? null,
    junctionTime: junctionLocal?.time ?? null,
    absDistDeg,
    minutesFromJunction,
    inOnePadaSandhi,
    inTwoGhatiSandhi,
    inOneGhatiSandhi,
    activePadaDetail,
    shantiReturnDate,
    shantiReturnTime,
    shantiReturnEndDate,
    shantiReturnEndTime,
    abhuktaChecks,
  };

  // --- 2. TITHI GANDANTA (Purna 5/10/15 -> Nanda 1/6/11) ---
  const tAngle = tithiAngle(jdEvent);
  const tithiIndex = Math.floor(tAngle / 12) % 30;
  const paksha: 'shukla' | 'krishna' = tithiIndex < 15 ? 'shukla' : 'krishna';
  const tithiNumber15 = (tithiIndex % 15) + 1;
  const tStartTarget = norm360(tithiIndex * 12);
  const tEndTarget = norm360((tithiIndex + 1) * 12);
  const tStartJd = findCrossing(tithiAngle, tStartTarget, jdEvent, -1, 1 / 24, 48) ?? jdEvent;
  const tEndJd = findCrossing(tithiAngle, tEndTarget, jdEvent, 1, 1 / 24, 48) ?? jdEvent;

  const isPurna = tithiNumber15 === 5 || tithiNumber15 === 10 || tithiNumber15 === 15;
  const isNanda = tithiNumber15 === 1 || tithiNumber15 === 6 || tithiNumber15 === 11;
  const minToEnd = Math.abs(tEndJd - jdEvent) * 1440;
  const minSinceStart = Math.abs(jdEvent - tStartJd) * 1440;

  let tJunctionJd: number | null = null;
  let tMinFromJunction: number | null = null;
  let tPairOr: string | null = null;
  let tPairEn: string | null = null;
  if (isPurna) {
    tJunctionJd = tEndJd;
    tMinFromJunction = minToEnd;
    const nextNum = tithiNumber15 === 15 ? 1 : tithiNumber15 + 1;
    tPairOr = `${tithiNumber15} → ${nextNum} (ପୂର୍ଣ୍ଣା–ନନ୍ଦା ସନ୍ଧି)`;
    tPairEn = `${tithiNumber15} → ${nextNum} (Purna–Nanda)`;
  } else if (isNanda) {
    tJunctionJd = tStartJd;
    tMinFromJunction = minSinceStart;
    const prevNum = tithiNumber15 === 1 ? 15 : tithiNumber15 - 1;
    tPairOr = `${prevNum} → ${tithiNumber15} (ପୂର୍ଣ୍ଣା–ନନ୍ଦା ସନ୍ଧି)`;
    tPairEn = `${prevNum} → ${tithiNumber15} (Purna–Nanda)`;
  }

  const tInTwoGhati = tMinFromJunction !== null && tMinFromJunction <= 48;
  const tInOneGhati = tMinFromJunction !== null && tMinFromJunction <= 24;
  const tStartLoc = jdToLocal(tStartJd, query.tzOffsetHours);
  const tEndLoc = jdToLocal(tEndJd, query.tzOffsetHours);
  const tJLoc = tJunctionJd !== null ? jdToLocal(tJunctionJd, query.tzOffsetHours) : null;

  const tithiResult: TithiGandantaResult = {
    tithiIndex,
    tithiNumber15,
    paksha,
    tithiNameOr: TITHI_NAMES[tithiIndex].or,
    tithiNameEn: TITHI_NAMES[tithiIndex].en,
    tithiStartDate: tStartLoc.date,
    tithiStartTime: tStartLoc.time,
    tithiEndDate: tEndLoc.date,
    tithiEndTime: tEndLoc.time,
    active: tInTwoGhati,
    inTwoGhati: tInTwoGhati,
    inOneGhati: tInOneGhati,
    isPurnaEdge: isPurna && tInTwoGhati,
    isNandaEdge: isNanda && tInTwoGhati,
    pairLabelOr: tPairOr,
    pairLabelEn: tPairEn,
    junctionDate: tJLoc?.date ?? null,
    junctionTime: tJLoc?.time ?? null,
    minutesFromJunction: tMinFromJunction,
  };

  // --- 3. LAGNA GANDANTA (Water->Fire borders: 0, 120, 240) ---
  const lagnaSidDeg = ascSid(jdEvent);
  const lagnaRashi = Math.floor(lagnaSidDeg / 30) % 12;
  const degInSign = lagnaSidDeg - lagnaRashi * 30;
  const borders = [0, 120, 240];
  let bestBorder = 0;
  let bestSigned = signedDeltaDeg(0, lagnaSidDeg);
  for (const b of borders) {
    const d = signedDeltaDeg(b, lagnaSidDeg);
    if (Math.abs(d) < Math.abs(bestSigned)) {
      bestBorder = b;
      bestSigned = d;
    }
  }
  const lagnaAbsDist = Math.abs(bestSigned);
  let lagnaCrossJd: number | null = null;
  let lagnaMinutes: number | null = null;
  if (lagnaAbsDist <= 18 && Math.abs(query.lat) < 66) {
    // If negative (water side), border is ahead (+1); if positive (fire side), border was behind (-1)
    const dir: 1 | -1 = bestSigned < 0 ? 1 : -1;
    lagnaCrossJd = findCrossing(ascSid, bestBorder, jdEvent, dir, 2 / 1440, 120);
    if (lagnaCrossJd !== null) {
      lagnaMinutes = Math.abs(jdEvent - lagnaCrossJd) * 1440;
    }
  }
  const lagnaCrossLoc =
    lagnaCrossJd !== null ? jdToLocal(lagnaCrossJd, query.tzOffsetHours) : null;
  const lagnaInOnePada = lagnaAbsDist <= PADA_SPAN + 1e-6;
  const lagnaInOneDeg = lagnaAbsDist <= 1.0;
  const lagnaInOneGhati = lagnaMinutes !== null && lagnaMinutes <= 24;
  const lagnaInHalfGhati = lagnaMinutes !== null && lagnaMinutes <= 12;

  const lagnaResult: LagnaGandantaResult = {
    lagnaSidDeg,
    rashiIndex: lagnaRashi,
    rashiOr: RASHIS[lagnaRashi].or,
    rashiEn: RASHIS[lagnaRashi].en.split(' ')[0],
    degInSignStr: formatDms(degInSign),
    junctionDeg: bestBorder,
    junctionLabelOr: LAGNA_JUNCTION_LABELS[bestBorder].or,
    junctionLabelEn: LAGNA_JUNCTION_LABELS[bestBorder].en,
    signedDistDeg: bestSigned,
    absDistDeg: lagnaAbsDist,
    crossingDate: lagnaCrossLoc?.date ?? null,
    crossingTime: lagnaCrossLoc?.time ?? null,
    minutesFromJunction: lagnaMinutes,
    inOnePada: lagnaInOnePada,
    inOneDeg: lagnaInOneDeg,
    inOneGhati: lagnaInOneGhati,
    inHalfGhati: lagnaInHalfGhati,
    active: lagnaInOneGhati || lagnaInOneDeg,
  };

  return {
    date: query.date,
    time: timeNorm,
    nakshatra: nakResult,
    tithi: tithiResult,
    lagna: lagnaResult,
    remedies: buildRemedies(nakResult),
  };
}
