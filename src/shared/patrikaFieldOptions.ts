import { localizeDigits } from './astronomy.ts';
import { WEEKDAY_NAMES, NITYA_YOGA_NAMES } from './extendedPanchanga.ts';
import { NAKSHATRAS, RASHIS, type Language } from './i18n.ts';
import { DASHA_LORD_LABELS } from './patrikaI18n.ts';
import { VIMSHOTTARI_ORDER } from './vimshottari.ts';

export interface FieldSelectOption {
  valueOr: string;
  valueEn: string;
  labelOr: string;
  labelEn: string;
}

export interface FieldOptionGroup {
  groupOr?: string;
  groupEn?: string;
  options: ReadonlyArray<FieldSelectOption>;
}

export type FieldControlSpec =
  | {
      kind: 'select';
      groups: ReadonlyArray<FieldOptionGroup>;
    }
  | {
      kind: 'date';
    };

const ODIA_TO_ASCII_DIGITS: Record<string, string> = {
  '୦': '0',
  '୧': '1',
  '୨': '2',
  '୩': '3',
  '୪': '4',
  '୫': '5',
  '୬': '6',
  '୭': '7',
  '୮': '8',
  '୯': '9',
};

export function toAsciiDigits(text: string): string {
  return text.replace(/[୦-୯]/g, (ch) => ODIA_TO_ASCII_DIGITS[ch] ?? ch);
}

/**
 * Convert stored text dates (YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, or Odia digits)
 * into ISO YYYY-MM-DD for standard <input type="date">. Returns '' if unparseable.
 */
export function toIsoDateInput(raw: string): string {
  const ascii = toAsciiDigits(raw).trim();
  if (!ascii) return '';

  const isoMatch = ascii.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const mm = m.padStart(2, '0');
    const dd = d.padStart(2, '0');
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      return `${y}-${mm}-${dd}`;
    }
  }

  const dmyMatch = ascii.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    const mm = m.padStart(2, '0');
    const dd = d.padStart(2, '0');
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      return `${y}-${mm}-${dd}`;
    }
  }

  return '';
}

/**
 * Format ISO YYYY-MM-DD from <input type="date"> into DD/MM/YYYY for A4 sheet display.
 */
export function formatDateFromIsoInput(
  iso: string,
  useOdiaDigits: boolean
): string {
  if (!iso) return '';
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  const [, y, m, d] = match;
  return localizeDigits(`${d}/${m}/${y}`, useOdiaDigits);
}

// --- Core Option Arrays ---

const RASHI_OPTIONS: ReadonlyArray<FieldSelectOption> = RASHIS.map((r) => ({
  valueOr: r.or,
  valueEn: r.en,
  labelOr: r.or,
  labelEn: r.en,
}));

const NAKSHATRA_OPTIONS: ReadonlyArray<FieldSelectOption> = NAKSHATRAS.map((n) => ({
  valueOr: n.or,
  valueEn: n.en,
  labelOr: n.or,
  labelEn: n.en,
}));

const WEEKDAY_OPTIONS: ReadonlyArray<FieldSelectOption> = WEEKDAY_NAMES.map((w) => ({
  valueOr: w.or,
  valueEn: w.en,
  labelOr: w.or,
  labelEn: w.en,
}));

const ODIA_MONTH_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ବୈଶାଖ', valueEn: 'Baishakha', labelOr: 'ବୈଶାଖ', labelEn: 'Baishakha (Apr–May)' },
  { valueOr: 'ଜ୍ୟେଷ୍ଠ', valueEn: 'Jyeshtha', labelOr: 'ଜ୍ୟେଷ୍ଠ', labelEn: 'Jyeshtha (May–Jun)' },
  { valueOr: 'ଆଷାଢ଼', valueEn: 'Ashadha', labelOr: 'ଆଷାଢ଼', labelEn: 'Ashadha (Jun–Jul)' },
  { valueOr: 'ଶ୍ରାବଣ', valueEn: 'Shravana', labelOr: 'ଶ୍ରାବଣ', labelEn: 'Shravana (Jul–Aug)' },
  { valueOr: 'ଭାଦ୍ରବ', valueEn: 'Bhadraba', labelOr: 'ଭାଦ୍ରବ', labelEn: 'Bhadraba (Aug–Sep)' },
  { valueOr: 'ଆଶ୍ୱିନ', valueEn: 'Ashwina', labelOr: 'ଆଶ୍ୱିନ', labelEn: 'Ashwina (Sep–Oct)' },
  { valueOr: 'କାର୍ତ୍ତିକ', valueEn: 'Kartika', labelOr: 'କାର୍ତ୍ତିକ', labelEn: 'Kartika (Oct–Nov)' },
  { valueOr: 'ମାର୍ଗଶିର', valueEn: 'Margashira', labelOr: 'ମାର୍ଗଶିର', labelEn: 'Margashira (Nov–Dec)' },
  { valueOr: 'ପୌଷ', valueEn: 'Pausha', labelOr: 'ପୌଷ', labelEn: 'Pausha (Dec–Jan)' },
  { valueOr: 'ମାଘ', valueEn: 'Magha', labelOr: 'ମାଘ', labelEn: 'Magha (Jan–Feb)' },
  { valueOr: 'ଫାଲ୍‌ଗୁନ', valueEn: 'Phalguna', labelOr: 'ଫାଲ୍‌ଗୁନ', labelEn: 'Phalguna (Feb–Mar)' },
  { valueOr: 'ଚୈତ୍ର', valueEn: 'Chaitra', labelOr: 'ଚୈତ୍ର', labelEn: 'Chaitra (Mar–Apr)' },
];

const CHANDRA_MASHA_PAKSHA_SHUKLA: ReadonlyArray<FieldSelectOption> = ODIA_MONTH_OPTIONS.map((m) => ({
  valueOr: `${m.valueOr} ଶୁକ୍ଳ ପକ୍ଷ`,
  valueEn: `${m.valueEn} Shukla Paksha`,
  labelOr: `${m.valueOr} ଶୁକ୍ଳ ପକ୍ଷ`,
  labelEn: `${m.valueEn} Shukla Paksha`,
}));

const CHANDRA_MASHA_PAKSHA_KRISHNA: ReadonlyArray<FieldSelectOption> = ODIA_MONTH_OPTIONS.map((m) => ({
  valueOr: `${m.valueOr} କୃଷ୍ଣ ପକ୍ଷ`,
  valueEn: `${m.valueEn} Krishna Paksha`,
  labelOr: `${m.valueOr} କୃଷ୍ଣ ପକ୍ଷ`,
  labelEn: `${m.valueEn} Krishna Paksha`,
}));

const TITHI_14_BASE: ReadonlyArray<{ or: string; en: string }> = [
  { or: 'ପ୍ରତିପଦା', en: 'Pratipada (1)' },
  { or: 'ଦ୍ୱିତୀୟା', en: 'Dwitiya (2)' },
  { or: 'ତୃତୀୟା', en: 'Tritiya (3)' },
  { or: 'ଚତୁର୍ଥୀ', en: 'Chaturthi (4)' },
  { or: 'ପଞ୍ଚମୀ', en: 'Panchami (5)' },
  { or: 'ଷଷ୍ଠୀ', en: 'Shashthi (6)' },
  { or: 'ସପ୍ତମୀ', en: 'Saptami (7)' },
  { or: 'ଅଷ୍ଟମୀ', en: 'Ashtami (8)' },
  { or: 'ନବମୀ', en: 'Navami (9)' },
  { or: 'ଦଶମୀ', en: 'Dashami (10)' },
  { or: 'ଏକାଦଶୀ', en: 'Ekadashi (11)' },
  { or: 'ଦ୍ୱାଦଶୀ', en: 'Dwadashi (12)' },
  { or: 'ତ୍ରୟୋଦଶୀ', en: 'Trayodashi (13)' },
  { or: 'ଚତୁର୍ଦ୍ଦଶୀ', en: 'Chaturdashi (14)' },
];

const TITHI_COMBINED_SHUKLA: ReadonlyArray<FieldSelectOption> = [
  ...TITHI_14_BASE.map((t) => ({
    valueOr: `ଶୁକ୍ଳ ${t.or}`,
    valueEn: `Shukla ${t.en}`,
    labelOr: `ଶୁକ୍ଳ ${t.or}`,
    labelEn: `Shukla ${t.en}`,
  })),
  {
    valueOr: 'ଶୁକ୍ଳ ପୂର୍ଣ୍ଣିମା',
    valueEn: 'Purnima (15)',
    labelOr: 'ଶୁକ୍ଳ ପୂର୍ଣ୍ଣିମା',
    labelEn: 'Purnima (Full Moon)',
  },
];

const TITHI_COMBINED_KRISHNA: ReadonlyArray<FieldSelectOption> = [
  ...TITHI_14_BASE.map((t) => ({
    valueOr: `କୃଷ୍ଣ ${t.or}`,
    valueEn: `Krishna ${t.en}`,
    labelOr: `କୃଷ୍ଣ ${t.or}`,
    labelEn: `Krishna ${t.en}`,
  })),
  {
    valueOr: 'କୃଷ୍ଣ ଅମାବାସ୍ୟା',
    valueEn: 'Amavasya (30)',
    labelOr: 'କୃଷ୍ଣ ଅମାବାସ୍ୟା',
    labelEn: 'Amavasya (New Moon)',
  },
];

const TITHI_SINGLE_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  ...TITHI_14_BASE.map((t) => ({
    valueOr: t.or,
    valueEn: t.en,
    labelOr: t.or,
    labelEn: t.en,
  })),
  { valueOr: 'ପୂର୍ଣ୍ଣିମା', valueEn: 'Purnima', labelOr: 'ପୂର୍ଣ୍ଣିମା', labelEn: 'Purnima' },
  { valueOr: 'ଅମାବାସ୍ୟା', valueEn: 'Amavasya', labelOr: 'ଅମାବାସ୍ୟା', labelEn: 'Amavasya' },
];

const GHATA_TITHI_GROUP_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  {
    valueOr: 'ପ୍ରତିପଦା, ଷଷ୍ଠୀ, ଏକାଦଶୀ (୧-୬-୧୧)',
    valueEn: '1, 6, 11 (Pratipada, Shashthi, Ekadashi)',
    labelOr: 'ପ୍ରତିପଦା, ଷଷ୍ଠୀ, ଏକାଦଶୀ (୧-୬-୧୧)',
    labelEn: '1, 6, 11 (Nanda)',
  },
  {
    valueOr: 'ଦ୍ୱିତୀୟା, ସପ୍ତମୀ, ଦ୍ୱାଦଶୀ (୨-୭-୧୨)',
    valueEn: '2, 7, 12 (Dwitiya, Saptami, Dwadashi)',
    labelOr: 'ଦ୍ୱିତୀୟା, ସପ୍ତମୀ, ଦ୍ୱାଦଶୀ (୨-୭-୧୨)',
    labelEn: '2, 7, 12 (Bhadra)',
  },
  {
    valueOr: 'ତୃତୀୟା, ଅଷ୍ଟମୀ, ତ୍ରୟୋଦଶୀ (୩-୮-୧୩)',
    valueEn: '3, 8, 13 (Tritiya, Ashtami, Trayodashi)',
    labelOr: 'ତୃତୀୟା, ଅଷ୍ଟମୀ, ତ୍ରୟୋଦଶୀ (୩-୮-୧୩)',
    labelEn: '3, 8, 13 (Jaya)',
  },
  {
    valueOr: 'ଚତୁର୍ଥୀ, ନବମୀ, ଚତୁର୍ଦ୍ଦଶୀ (୪-୯-୧୪)',
    valueEn: '4, 9, 14 (Chaturthi, Navami, Chaturdashi)',
    labelOr: 'ଚତୁର୍ଥୀ, ନବମୀ, ଚତୁର୍ଦ୍ଦଶୀ (୪-୯-୧୪)',
    labelEn: '4, 9, 14 (Rikta)',
  },
  {
    valueOr: 'ପଞ୍ଚମୀ, ଦଶମୀ, ପୂର୍ଣ୍ଣିମା/ଅମାବାସ୍ୟା (୫-୧୦-୧୫)',
    valueEn: '5, 10, 15 (Panchami, Dashami, Purnima/Amavasya)',
    labelOr: 'ପଞ୍ଚମୀ, ଦଶମୀ, ପୂର୍ଣ୍ଣିମା/ଅମାବାସ୍ୟା (୫-୧୦-୧୫)',
    labelEn: '5, 10, 15 (Purna)',
  },
];

const NITYA_YOGA_OPTIONS: ReadonlyArray<FieldSelectOption> = NITYA_YOGA_NAMES.map((y) => ({
  valueOr: y.or,
  valueEn: y.en,
  labelOr: y.or,
  labelEn: y.en,
}));

const KARANA_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ବବ', valueEn: 'Bava', labelOr: 'ବବ', labelEn: 'Bava' },
  { valueOr: 'ବାଳବ', valueEn: 'Balava', labelOr: 'ବାଳବ', labelEn: 'Balava' },
  { valueOr: 'କୌଳବ', valueEn: 'Kaulava', labelOr: 'କୌଳବ', labelEn: 'Kaulava' },
  { valueOr: 'ତୈତିଳ', valueEn: 'Taitila', labelOr: 'ତୈତିଳ', labelEn: 'Taitila' },
  { valueOr: 'ଗରଜ', valueEn: 'Garaja', labelOr: 'ଗରଜ', labelEn: 'Garaja' },
  { valueOr: 'ବଣିଜ', valueEn: 'Vanija', labelOr: 'ବଣିଜ', labelEn: 'Vanija' },
  { valueOr: 'ବିଷ୍ଟି', valueEn: 'Vishti', labelOr: 'ବିଷ୍ଟି', labelEn: 'Vishti' },
  { valueOr: 'ଶକୁନି', valueEn: 'Shakuni', labelOr: 'ଶକୁନି', labelEn: 'Shakuni' },
  { valueOr: 'ଚତୁଷ୍ପଦ', valueEn: 'Chatushpada', labelOr: 'ଚତୁଷ୍ପଦ', labelEn: 'Chatushpada' },
  { valueOr: 'ନାଗ', valueEn: 'Naga', labelOr: 'ନାଗ', labelEn: 'Naga' },
  { valueOr: 'କିଂସ୍ତୁଘ୍ନ', valueEn: 'Kimstughna', labelOr: 'କିଂସ୍ତୁଘ୍ନ', labelEn: 'Kimstughna' },
];

const GANA_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ଦେବ ଗଣ', valueEn: 'Deva Gana', labelOr: 'ଦେବ ଗଣ', labelEn: 'Deva Gana' },
  { valueOr: 'ମନୁଷ୍ୟ ଗଣ', valueEn: 'Manushya Gana', labelOr: 'ମନୁଷ୍ୟ ଗଣ', labelEn: 'Manushya Gana' },
  { valueOr: 'ରାକ୍ଷସ ଗଣ', valueEn: 'Rakshasa Gana', labelOr: 'ରାକ୍ଷସ ଗଣ', labelEn: 'Rakshasa Gana' },
];

const JATAKA_GANA_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ଦେବ ଗଣ', valueEn: 'Deva Gana', labelOr: 'ଦେବ ଗଣ', labelEn: 'Deva Gana' },
  { valueOr: 'ମନୁଷ୍ୟ ଗଣ', valueEn: 'Manushya Gana', labelOr: 'ମନୁଷ୍ୟ ଗଣ', labelEn: 'Manushya Gana' },
  { valueOr: 'ଦେବାରୀ ଗଣ', valueEn: 'Debari Gana', labelOr: 'ଦେବାରୀ ଗଣ', labelEn: 'Debari Gana' },
];

const VARNA_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ବ୍ରାହ୍ମଣ', valueEn: 'Brahmana', labelOr: 'ବ୍ରାହ୍ମଣ', labelEn: 'Brahmana' },
  { valueOr: 'କ୍ଷତ୍ରିୟ', valueEn: 'Kshatriya', labelOr: 'କ୍ଷତ୍ରିୟ', labelEn: 'Kshatriya' },
  { valueOr: 'ବୈଶ୍ୟ', valueEn: 'Vaishya', labelOr: 'ବୈଶ୍ୟ', labelEn: 'Vaishya' },
  { valueOr: 'ଶୂଦ୍ର', valueEn: 'Shudra', labelOr: 'ଶୂଦ୍ର', labelEn: 'Shudra' },
];

const MAHADASHA_LORD_OPTIONS: ReadonlyArray<FieldSelectOption> = VIMSHOTTARI_ORDER.map(({ id }) => ({
  valueOr: DASHA_LORD_LABELS[id].or,
  valueEn: DASHA_LORD_LABELS[id].en,
  labelOr: DASHA_LORD_LABELS[id].or,
  labelEn: DASHA_LORD_LABELS[id].en,
}));

const NAVAGRAHA_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ରବି', valueEn: 'Sun (Ravi)', labelOr: 'ରବି (ସୂର୍ଯ୍ୟ)', labelEn: 'Sun (Ravi)' },
  { valueOr: 'ଚନ୍ଦ୍ର', valueEn: 'Moon (Chandra)', labelOr: 'ଚନ୍ଦ୍ର', labelEn: 'Moon (Chandra)' },
  { valueOr: 'ମଙ୍ଗଳ', valueEn: 'Mars (Mangala)', labelOr: 'ମଙ୍ଗଳ', labelEn: 'Mars (Mangala)' },
  { valueOr: 'ବୁଧ', valueEn: 'Mercury (Budha)', labelOr: 'ବୁଧ', labelEn: 'Mercury (Budha)' },
  { valueOr: 'ଗୁରୁ (ବୃହସ୍ପତି)', valueEn: 'Jupiter (Guru)', labelOr: 'ଗୁରୁ (ବୃହସ୍ପତି)', labelEn: 'Jupiter (Guru)' },
  { valueOr: 'ଶୁକ୍ର', valueEn: 'Venus (Shukra)', labelOr: 'ଶୁକ୍ର', labelEn: 'Venus (Shukra)' },
  { valueOr: 'ଶନି', valueEn: 'Saturn (Shani)', labelOr: 'ଶନି', labelEn: 'Saturn (Shani)' },
  { valueOr: 'ରାହୁ', valueEn: 'Rahu', labelOr: 'ରାହୁ', labelEn: 'Rahu' },
  { valueOr: 'କେତୁ', valueEn: 'Ketu', labelOr: 'କେତୁ', labelEn: 'Ketu' },
];

const HORA_SHADVARGA_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ରବି (ସିଂହ)', valueEn: 'Sun (Simha Hora)', labelOr: 'ରବି (ସିଂହ ହୋରା)', labelEn: 'Sun (Simha Hora)' },
  { valueOr: 'ଚନ୍ଦ୍ର (କର୍କଟ)', valueEn: 'Moon (Karkata Hora)', labelOr: 'ଚନ୍ଦ୍ର (କର୍କଟ ହୋରା)', labelEn: 'Moon (Karkata Hora)' },
];

const HORA_PLANETARY_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ରବି', valueEn: 'Sun', labelOr: 'ରବି', labelEn: 'Sun (Ravi)' },
  { valueOr: 'ଚନ୍ଦ୍ର', valueEn: 'Moon', labelOr: 'ଚନ୍ଦ୍ର', labelEn: 'Moon (Chandra)' },
  { valueOr: 'ମଙ୍ଗଳ', valueEn: 'Mars', labelOr: 'ମଙ୍ଗଳ', labelEn: 'Mars (Mangala)' },
  { valueOr: 'ବୁଧ', valueEn: 'Mercury', labelOr: 'ବୁଧ', labelEn: 'Mercury (Budha)' },
  { valueOr: 'ଗୁରୁ', valueEn: 'Jupiter', labelOr: 'ଗୁରୁ', labelEn: 'Jupiter (Guru)' },
  { valueOr: 'ଶୁକ୍ର', valueEn: 'Venus', labelOr: 'ଶୁକ୍ର', labelEn: 'Venus (Shukra)' },
  { valueOr: 'ଶନି', valueEn: 'Saturn', labelOr: 'ଶନି', labelEn: 'Saturn (Shani)' },
];

// Classical 7 planets (Saptakagraha) excluding Rahu & Ketu
const SAPTAGRAHA_OPTIONS: ReadonlyArray<FieldSelectOption> = HORA_PLANETARY_OPTIONS;

const GARBHA_ORDER_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ପ୍ରଥମ', valueEn: '1st', labelOr: 'ପ୍ରଥମ (୧ମ)', labelEn: '1st' },
  { valueOr: 'ଦ୍ୱିତୀୟ', valueEn: '2nd', labelOr: 'ଦ୍ୱିତୀୟ (୨ୟ)', labelEn: '2nd' },
  { valueOr: 'ତୃତୀୟ', valueEn: '3rd', labelOr: 'ତୃତୀୟ (୩ୟ)', labelEn: '3rd' },
  { valueOr: 'ଚତୁର୍ଥ', valueEn: '4th', labelOr: 'ଚତୁର୍ଥ (୪ର୍ଥ)', labelEn: '4th' },
  { valueOr: 'ପଞ୍ଚମ', valueEn: '5th', labelOr: 'ପଞ୍ଚମ (୫ମ)', labelEn: '5th' },
  { valueOr: 'ଷଷ୍ଠ', valueEn: '6th', labelOr: 'ଷଷ୍ଠ (୬ଷ୍ଠ)', labelEn: '6th' },
];

const DIBA_RATRI_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ଦିବା', valueEn: 'Day', labelOr: 'ଦିବା (ଦିନ)', labelEn: 'Day (Diba)' },
  { valueOr: 'ରାତ୍ରି', valueEn: 'Night', labelOr: 'ରାତ୍ରି (ରାତି)', labelEn: 'Night (Ratri)' },
];

const GENDER_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ପୁରୁଷ', valueEn: 'Male', labelOr: 'ପୁରୁଷ', labelEn: 'Male' },
  { valueOr: 'ସ୍ତ୍ରୀ', valueEn: 'Female', labelOr: 'ସ୍ତ୍ରୀ', labelEn: 'Female' },
];

const PUTRA_KANYA_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ପୁତ୍ର', valueEn: 'Son', labelOr: 'ପୁତ୍ର', labelEn: 'Son (Putra)' },
  { valueOr: 'କନ୍ୟା', valueEn: 'Daughter', labelOr: 'କନ୍ୟା', labelEn: 'Daughter (Kanya)' },
];

const LUCKY_COLOR_OPTIONS: ReadonlyArray<FieldSelectOption> = [
  { valueOr: 'ଧଳା (ଶ୍ୱେତ)', valueEn: 'White', labelOr: 'ଧଳା (ଶ୍ୱେତ)', labelEn: 'White' },
  { valueOr: 'ଲାଲ (ରକ୍ତବର୍ଣ୍ଣ)', valueEn: 'Red', labelOr: 'ଲାଲ (ରକ୍ତବର୍ଣ୍ଣ)', labelEn: 'Red' },
  { valueOr: 'ସବୁଜ (ହରିତ୍)', valueEn: 'Green', labelOr: 'ସବୁଜ (ହରିତ୍)', labelEn: 'Green' },
  { valueOr: 'ହଳଦିଆ (ପୀତ)', valueEn: 'Yellow', labelOr: 'ହଳଦିଆ (ପୀତ)', labelEn: 'Yellow' },
  { valueOr: 'ନୀଳ', valueEn: 'Blue', labelOr: 'ନୀଳ', labelEn: 'Blue' },
  { valueOr: 'କଳା (କୃଷ୍ଣ)', valueEn: 'Black', labelOr: 'କଳା (କୃଷ୍ଣ)', labelEn: 'Black' },
  { valueOr: 'କେଶରୀ / ଗେରୁଆ', valueEn: 'Saffron / Orange', labelOr: 'କେଶରୀ / ଗେରୁଆ', labelEn: 'Saffron / Orange' },
  { valueOr: 'ଧୂସର', valueEn: 'Grey', labelOr: 'ଧୂସର', labelEn: 'Grey' },
];

const SINGLE_DIGIT_OPTIONS: ReadonlyArray<FieldSelectOption> = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
  const orNum = localizeDigits(n, true);
  const enNum = String(n);
  return {
    valueOr: orNum,
    valueEn: enNum,
    labelOr: orNum,
    labelEn: enNum,
  };
});

// --- Field Mappings ---

const PATRIKA_CONTROL_MAP: Record<string, FieldControlSpec> = {
  birthDateText: { kind: 'date' },
  birthWeekday: { kind: 'select', groups: [{ options: WEEKDAY_OPTIONS }] },
  birthMonth: { kind: 'select', groups: [{ options: ODIA_MONTH_OPTIONS }] },
  birthTithi: {
    kind: 'select',
    groups: [
      { groupOr: 'ଶୁକ୍ଳ ପକ୍ଷ', groupEn: 'Shukla Paksha', options: TITHI_COMBINED_SHUKLA },
      { groupOr: 'କୃଷ୍ଣ ପକ୍ଷ', groupEn: 'Krishna Paksha', options: TITHI_COMBINED_KRISHNA },
    ],
  },
  birthLagnaText: { kind: 'select', groups: [{ options: RASHI_OPTIONS }] },
  birthNakshatraText: { kind: 'select', groups: [{ options: NAKSHATRA_OPTIONS }] },
  birthRashiText: { kind: 'select', groups: [{ options: RASHI_OPTIONS }] },
  birthGana: { kind: 'select', groups: [{ options: GANA_OPTIONS }] },
  birthSamvatYear: { kind: 'select', groups: [{ options: VARNA_OPTIONS }] }, // ଜନ୍ମ ବର୍ଣ୍ଣ / Birth Varna
  birthMahadasha: { kind: 'select', groups: [{ options: MAHADASHA_LORD_OPTIONS }] },
  gotra: { kind: 'select', groups: [{ options: GARBHA_ORDER_OPTIONS }] }, // ଗର୍ଭ / Garbha order
  gender: { kind: 'select', groups: [{ options: GENDER_OPTIONS }] }, // ଲିଙ୍ଗ / Gender
};

const JATAKA_CONTROL_MAP: Record<string, FieldControlSpec> = {
  tarikha: { kind: 'date' },
  saura_masa: { kind: 'select', groups: [{ options: RASHI_OPTIONS }] },
  chanda_paksha: {
    kind: 'select',
    groups: [
      { groupOr: 'ଶୁକ୍ଳ ପକ୍ଷ', groupEn: 'Shukla Paksha', options: CHANDRA_MASHA_PAKSHA_SHUKLA },
      { groupOr: 'କୃଷ୍ଣ ପକ୍ଷ', groupEn: 'Krishna Paksha', options: CHANDRA_MASHA_PAKSHA_KRISHNA },
    ],
  },
  tithi: { kind: 'select', groups: [{ options: TITHI_SINGLE_OPTIONS }] },
  bara: { kind: 'select', groups: [{ options: WEEKDAY_OPTIONS }] },
  nakshatra: { kind: 'select', groups: [{ options: NAKSHATRA_OPTIONS }] },
  rashi: { kind: 'select', groups: [{ options: RASHI_OPTIONS }] },
  yoga: { kind: 'select', groups: [{ options: NITYA_YOGA_OPTIONS }] },
  karana: { kind: 'select', groups: [{ options: KARANA_OPTIONS }] },
  diba_ratri: { kind: 'select', groups: [{ options: DIBA_RATRI_OPTIONS }] },
  lagna: { kind: 'select', groups: [{ options: RASHI_OPTIONS }] },
  gana: { kind: 'select', groups: [{ options: JATAKA_GANA_OPTIONS }] },
  barna: { kind: 'select', groups: [{ options: VARNA_OPTIONS }] },
  kshetra: { kind: 'select', groups: [{ options: SAPTAGRAHA_OPTIONS }] },
  hora: {
    kind: 'select',
    groups: [
      { groupOr: 'ଷଡ଼୍‌ବର୍ଗ ହୋରା (D-2)', groupEn: 'Shadvarga Hora (D-2)', options: HORA_SHADVARGA_OPTIONS },
      { groupOr: 'ଗ୍ରହ ହୋରା', groupEn: 'Planetary Hora', options: HORA_PLANETARY_OPTIONS },
    ],
  },
  drekkana: { kind: 'select', groups: [{ options: SAPTAGRAHA_OPTIONS }] },
  nabamsha: { kind: 'select', groups: [{ options: SAPTAGRAHA_OPTIONS }] },
  dwadasamsha: { kind: 'select', groups: [{ options: SAPTAGRAHA_OPTIONS }] },
  trimsamsha: { kind: 'select', groups: [{ options: SAPTAGRAHA_OPTIONS }] },
  garbha: { kind: 'select', groups: [{ options: GARBHA_ORDER_OPTIONS }] },
  putra_kanya: {
    kind: 'select',
    groups: [
      { groupOr: 'ଲିଙ୍ଗ', groupEn: 'Gender', options: GENDER_OPTIONS },
      { groupOr: 'ପୁତ୍ର / କନ୍ୟା', groupEn: 'Son / Daughter', options: PUTRA_KANYA_OPTIONS },
    ],
  },
  // Footer Auspicious & Ghataka Fields
  ghatabara: { kind: 'select', groups: [{ options: WEEKDAY_OPTIONS }] },
  ghata_nakshatra: { kind: 'select', groups: [{ options: NAKSHATRA_OPTIONS }] },
  ghata_tithi: {
    kind: 'select',
    groups: [
      { groupOr: 'ପାରମ୍ପରିକ ଘାତ ତିଥି ଗୋଷ୍ଠୀ', groupEn: 'Classical Ghata Tithi Groups', options: GHATA_TITHI_GROUP_OPTIONS },
      { groupOr: 'ଏକକ ତିଥି', groupEn: 'Individual Tithi', options: TITHI_SINGLE_OPTIONS },
    ],
  },
  shubha_graha: { kind: 'select', groups: [{ options: NAVAGRAHA_OPTIONS }] },
  shubha_bara: { kind: 'select', groups: [{ options: WEEKDAY_OPTIONS }] },
  shubha_ranga: { kind: 'select', groups: [{ options: LUCKY_COLOR_OPTIONS }] },
  mulanka: { kind: 'select', groups: [{ options: SINGLE_DIGIT_OPTIONS }] },
  bhagyanka: { kind: 'select', groups: [{ options: SINGLE_DIGIT_OPTIONS }] },
};

export function getPatrikaFieldControl(key: string): FieldControlSpec | null {
  return PATRIKA_CONTROL_MAP[key] ?? null;
}

export function getJatakaFieldControl(key: string): FieldControlSpec | null {
  return JATAKA_CONTROL_MAP[key] ?? null;
}

export const JATAKA_MAHADASHA_LORD_GROUPS: ReadonlyArray<FieldOptionGroup> = [
  { options: MAHADASHA_LORD_OPTIONS },
];

export function hasOptionValue(
  groups: ReadonlyArray<FieldOptionGroup>,
  value: string,
  lang: Language
): boolean {
  if (!value) return true;
  return groups.some((g) =>
    g.options.some((opt) => (lang === 'or' ? opt.valueOr : opt.valueEn) === value)
  );
}
