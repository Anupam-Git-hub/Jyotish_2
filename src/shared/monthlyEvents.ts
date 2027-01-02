/**
 * Shared metadata and types for Monthly Shubha Muhurta Calendar major events:
 * - Odia Solar Masa & Sankranti metadata (with Punya Kala rules)
 * - Lunar Masa (Purnimanta & Amanta) & Adhika Masa metadata
 * - Vratas (Ekadashi, Purnima, Amavasya, Pradosha, Sankashti/Vinayaka Chaturthi, Masik Shivaratri)
 * - Eclipses (Solar / Lunar with local visibility & Sutaka notes)
 * - Planetary Rashi Transits, Retrograde/Direct Stations, and Guru/Shukra Asta (Combustion)
 */

export type MonthlyEventCategory = 'solar' | 'eclipse' | 'vrata' | 'planet' | 'yoga';

export type MonthlyEventKind =
  | 'sankranti'
  | 'solar_eclipse'
  | 'lunar_eclipse'
  | 'ekadashi'
  | 'purnima'
  | 'amavasya'
  | 'pradosha'
  | 'sankashti_chaturthi'
  | 'vinayaka_chaturthi'
  | 'masik_shivaratri'
  | 'guru_asta_start'
  | 'guru_asta_end'
  | 'shukra_asta_start'
  | 'shukra_asta_end'
  | 'planet_transit'
  | 'planet_retrograde'
  | 'planet_direct'
  | 'guru_pushya'
  | 'ravi_pushya'
  | 'dwipushkara'
  | 'tripushkara';

export interface MonthlyMajorEvent {
  id: string;
  date: string; // YYYY-MM-DD (local)
  dayOfMonth: number;
  time?: string; // HH:MM (local)
  endTime?: string; // HH:MM (local) for Punya Kala / eclipse window
  category: MonthlyEventCategory;
  kind: MonthlyEventKind;
  titleOr: string;
  titleEn: string;
  detailOr?: string;
  detailEn?: string;
  severity: 'auspicious' | 'sacred' | 'caution' | 'alert';
}

export interface SankrantiInfo {
  rashiIndex: number; // 0=Mesha..11=Meena
  nameOr: string;
  nameEn: string;
  solarMasaOr: string;
  solarMasaEn: string;
  date: string; // YYYY-MM-DD local
  time: string; // HH:MM local
  punyaKalaOr: string;
  punyaKalaEn: string;
  mahaPunyaKala: string; // HH:MM–HH:MM
  specialNoteOr?: string;
  specialNoteEn?: string;
}

export interface EclipseDayInfo {
  type: 'solar' | 'lunar';
  subTypeEn: string;
  subTypeOr: string;
  date: string; // YYYY-MM-DD local (of max)
  maxTime: string;
  beginTime?: string;
  endTime?: string;
  locallyVisible: boolean;
  magnitude?: number;
  sutakaNoteOr: string;
  sutakaNoteEn: string;
}

export interface MonthlyCalendarMeta {
  solarMasasOr: string[];
  solarMasasEn: string[];
  lunarMasasOr: string[];
  lunarMasasEn: string[];
  hasAdhikaMasa: boolean;
  hasKharamasa: boolean;
  hasGuruAsta: boolean;
  hasShukraAsta: boolean;
  sankrantis: SankrantiInfo[];
  eclipses: EclipseDayInfo[];
}

export interface OdiaSolarMasaMeta {
  rashiIndex: number; // Sun's sidereal Rashi 0..11
  masaOr: string;
  masaShortOr: string;
  masaEn: string;
  sankrantiOr: string;
  sankrantiEn: string;
  specialOr?: string;
  specialEn?: string;
  /** Punya Kala window hours before/after exact ingress */
  punyaBeforeHours: number;
  punyaAfterHours: number;
}

export const ODIA_SOLAR_MASAS: ReadonlyArray<OdiaSolarMasaMeta> = [
  {
    rashiIndex: 0,
    masaOr: 'ବୈଶାଖ',
    masaShortOr: 'ବୈ',
    masaEn: 'Baisakha',
    sankrantiOr: 'ମେଷ ସଂକ୍ରାନ୍ତି (ମହା ବିଷୁବ / ପଣା ସଂକ୍ରାନ୍ତି)',
    sankrantiEn: 'Mesha Sankranti (Maha Vishuva / Pana)',
    specialOr: 'ଓଡ଼ିଆ ନବବର୍ଷ',
    specialEn: 'Odia New Year',
    punyaBeforeHours: 6,
    punyaAfterHours: 6,
  },
  {
    rashiIndex: 1,
    masaOr: 'ଜ୍ୟେଷ୍ଠ',
    masaShortOr: 'ଜ୍ୟେ',
    masaEn: 'Jyeshtha',
    sankrantiOr: 'ବୃଷ ସଂକ୍ରାନ୍ତି',
    sankrantiEn: 'Vrishabha Sankranti',
    punyaBeforeHours: 6,
    punyaAfterHours: 0,
  },
  {
    rashiIndex: 2,
    masaOr: 'ଆଷାଢ଼',
    masaShortOr: 'ଆଷା',
    masaEn: 'Ashadha',
    sankrantiOr: 'ମିଥୁନ ସଂକ୍ରାନ୍ତି (ରଜ ସଂକ୍ରାନ୍ତି)',
    sankrantiEn: 'Mithuna Sankranti (Raja)',
    specialOr: 'ରଜ ପର୍ବ',
    specialEn: 'Raja Parba',
    punyaBeforeHours: 0,
    punyaAfterHours: 6,
  },
  {
    rashiIndex: 3,
    masaOr: 'ଶ୍ରାବଣ',
    masaShortOr: 'ଶ୍ରା',
    masaEn: 'Shravana',
    sankrantiOr: 'କର୍କଟ ସଂକ୍ରାନ୍ତି (ଦକ୍ଷିଣାୟନ)',
    sankrantiEn: 'Karka Sankranti (Dakshinayana)',
    specialOr: 'ଦକ୍ଷିଣାୟନ ଆରମ୍ଭ',
    specialEn: 'Dakshinayana begins',
    punyaBeforeHours: 8,
    punyaAfterHours: 0,
  },
  {
    rashiIndex: 4,
    masaOr: 'ଭାଦ୍ରବ',
    masaShortOr: 'ଭା',
    masaEn: 'Bhadraba',
    sankrantiOr: 'ସିଂହ ସଂକ୍ରାନ୍ତି',
    sankrantiEn: 'Simha Sankranti',
    punyaBeforeHours: 6,
    punyaAfterHours: 0,
  },
  {
    rashiIndex: 5,
    masaOr: 'ଆଶ୍ୱିନ',
    masaShortOr: 'ଆଶ୍ୱି',
    masaEn: 'Ashwina',
    sankrantiOr: 'କନ୍ୟା ସଂକ୍ରାନ୍ତି',
    sankrantiEn: 'Kanya Sankranti',
    punyaBeforeHours: 0,
    punyaAfterHours: 6,
  },
  {
    rashiIndex: 6,
    masaOr: 'କାର୍ତ୍ତିକ',
    masaShortOr: 'କା',
    masaEn: 'Kartika',
    sankrantiOr: 'ତୁଳା ସଂକ୍ରାନ୍ତି (ଗର୍ଭଣା ସଂକ୍ରାନ୍ତି)',
    sankrantiEn: 'Tula Sankranti (Garbhana)',
    punyaBeforeHours: 6,
    punyaAfterHours: 6,
  },
  {
    rashiIndex: 7,
    masaOr: 'ମାର୍ଗଶିର',
    masaShortOr: 'ମା',
    masaEn: 'Margashira',
    sankrantiOr: 'ବିଛା ସଂକ୍ରାନ୍ତି',
    sankrantiEn: 'Vrischika Sankranti',
    punyaBeforeHours: 6,
    punyaAfterHours: 0,
  },
  {
    rashiIndex: 8,
    masaOr: 'ପୌଷ',
    masaShortOr: 'ପୌ',
    masaEn: 'Pausha',
    sankrantiOr: 'ଧନୁ ସଂକ୍ରାନ୍ତି',
    sankrantiEn: 'Dhanu Sankranti',
    specialOr: 'ଖରମାସ ଆରମ୍ଭ',
    specialEn: 'Kharamasa begins',
    punyaBeforeHours: 0,
    punyaAfterHours: 6,
  },
  {
    rashiIndex: 9,
    masaOr: 'ମାଘ',
    masaShortOr: 'ମାଘ',
    masaEn: 'Magha',
    sankrantiOr: 'ମକର ସଂକ୍ରାନ୍ତି (ଉତ୍ତରାୟଣ)',
    sankrantiEn: 'Makara Sankranti (Uttarayana)',
    specialOr: 'ଉତ୍ତରାୟଣ ଆରମ୍ଭ',
    specialEn: 'Uttarayana begins',
    punyaBeforeHours: 0,
    punyaAfterHours: 8,
  },
  {
    rashiIndex: 10,
    masaOr: 'ଫାଲ୍‌ଗୁନ',
    masaShortOr: 'ଫା',
    masaEn: 'Phalguna',
    sankrantiOr: 'କୁମ୍ଭ ସଂକ୍ରାନ୍ତି',
    sankrantiEn: 'Kumbha Sankranti',
    punyaBeforeHours: 6,
    punyaAfterHours: 0,
  },
  {
    rashiIndex: 11,
    masaOr: 'ଚୈତ୍ର',
    masaShortOr: 'ଚୈ',
    masaEn: 'Chaitra',
    sankrantiOr: 'ମୀନ ସଂକ୍ରାନ୍ତି',
    sankrantiEn: 'Meena Sankranti',
    specialOr: 'ଖରମାସ (ମୀନ ମାସ)',
    specialEn: 'Kharamasa (Meena)',
    punyaBeforeHours: 0,
    punyaAfterHours: 6,
  },
];

/** Lunar masa names indexed 0=Chaitra .. 11=Phalguna (Amanta rule: (sunRashiAtAmavasya + 1) % 12) */
export const LUNAR_MASA_NAMES: ReadonlyArray<{ or: string; en: string }> = [
  { or: 'ଚୈତ୍ର', en: 'Chaitra' },
  { or: 'ବୈଶାଖ', en: 'Vaishakha' },
  { or: 'ଜ୍ୟେଷ୍ଠ', en: 'Jyeshtha' },
  { or: 'ଆଷାଢ଼', en: 'Ashadha' },
  { or: 'ଶ୍ରାବଣ', en: 'Shravana' },
  { or: 'ଭାଦ୍ରବ', en: 'Bhadrapada' },
  { or: 'ଆଶ୍ୱିନ', en: 'Ashwina' },
  { or: 'କାର୍ତ୍ତିକ', en: 'Kartika' },
  { or: 'ମାର୍ଗଶିର', en: 'Margashira' },
  { or: 'ପୌଷ', en: 'Pausha' },
  { or: 'ମାଘ', en: 'Magha' },
  { or: 'ଫାଲ୍‌ଗୁନ', en: 'Phalguna' },
];

export interface VrataTag {
  kind:
    | 'ekadashi'
    | 'purnima'
    | 'amavasya'
    | 'pradosha'
    | 'sankashti_chaturthi'
    | 'vinayaka_chaturthi'
    | 'masik_shivaratri';
  labelOr: string;
  labelEn: string;
  noteOr?: string;
  noteEn?: string;
}

export const DWIPUSHKARA_NAKS = new Set([4, 13, 22]); // Mrigashira, Chitra, Dhanishta
export const TRIPUSHKARA_NAKS = new Set([2, 6, 11, 15, 20, 24]); // Krittika, Punarvasu, U.Phalguni, Vishakha, U.Ashadha, P.Bhadrapada
export const BHADRA_TITHI_15 = new Set([2, 7, 12]); // Dwitiya, Saptami, Dwadashi
export const PUSHKARA_WEEKDAYS = new Set([0, 2, 6]); // Sun, Tue, Sat

export const TRANSIT_PLANET_META: ReadonlyArray<{
  id: 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn' | 'rahu' | 'ketu';
  or: string;
  en: string;
  canRetrograde: boolean;
}> = [
  { id: 'mars', or: 'ମଙ୍ଗଳ', en: 'Mars', canRetrograde: true },
  { id: 'mercury', or: 'ବୁଧ', en: 'Mercury', canRetrograde: true },
  { id: 'jupiter', or: 'ଗୁରୁ', en: 'Jupiter', canRetrograde: true },
  { id: 'venus', or: 'ଶୁକ୍ର', en: 'Venus', canRetrograde: true },
  { id: 'saturn', or: 'ଶନି', en: 'Saturn', canRetrograde: true },
  { id: 'rahu', or: 'ରାହୁ', en: 'Rahu', canRetrograde: false },
  { id: 'ketu', or: 'କେତୁ', en: 'Ketu', canRetrograde: false },
];

/** Classical combustion (Asta) orb in degrees from the Sun */
export const GURU_ASTA_ORB_DEG = 11;
export const SHUKRA_ASTA_ORB_DIRECT_DEG = 10;
export const SHUKRA_ASTA_ORB_RETRO_DEG = 8;

export function calendarDayDiff(dateA: string, dateB: string): number {
  const [y1, m1, d1] = dateA.split('-').map(Number);
  const [y2, m2, d2] = dateB.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t1 - t2) / 86400000);
}
