/**
 * Classical Parashari & Jaimini Guidance, Career Prediction, and Navagraha Remedies Engine
 * (Bijamantra, Ratna, Uparatna, Dhatu, Deity, Dana, and Personalized Caution Rules).
 * Runs 100% deterministically in-browser on any ChartResponse.
 */

import {
  localToUtcDate,
  type ChartResponse,
  type NodeDisplayMode,
} from './astronomy.ts';
import { BODY_LABELS, NAKSHATRAS, RASHIS } from './i18n.ts';
import {
  CLASSICAL_ORDER,
  computeStrengthsReport,
  type StrengthsReport,
} from './strengths.ts';
import { computeVargaSign } from './vargasAndConditions.ts';
import {
  computeVimshottariDasha,
  findActiveDashaChain,
  formatDashaTimestamp,
  type ActiveDashaChain,
  type DashaLordId,
  type VimshottariResult,
} from './vimshottari.ts';
import {
  evaluateVedicYogas,
  DEBILITATION_SIGN,
  EXALTATION_SIGN,
  OWN_SIGNS,
  SIGN_LORDS,
  type ClassicalGrahaId,
  type YogaAnalysisReport,
} from './yogas.ts';

export type NavagrahaId = DashaLordId;

export interface GrahaRemedySpec {
  id: NavagrahaId;
  nameOr: string;
  nameEn: string;
  bijamantraOr: string;
  bijamantraEn: string;
  japaCount: number;
  ratnaOr: string;
  ratnaEn: string;
  uparatnaOr: string;
  uparatnaEn: string;
  dhatuOr: string;
  dhatuEn: string;
  fingerOr: string;
  fingerEn: string;
  varaOr: string;
  varaEn: string;
  colorOr: string;
  colorEn: string;
  deityOr: string;
  deityEn: string;
  danaOr: string;
  danaEn: string;
  rootOr: string;
  rootEn: string;
}

export const NAVAGRAHA_ORDER: ReadonlyArray<NavagrahaId> = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
  'rahu',
  'ketu',
];

export const NAVAGRAHA_REMEDIES: Record<NavagrahaId, GrahaRemedySpec> = {
  sun: {
    id: 'sun',
    nameOr: 'ରବି (ସୂର୍ଯ୍ୟ)',
    nameEn: 'Sun (Surya)',
    bijamantraOr: 'ଓଁ ହ୍ରାଂ ହ୍ରୀଂ ହ୍ରୌଂ ସଃ ସୂର୍ଯ୍ୟାୟ ନମଃ',
    bijamantraEn: 'Om Hraam Hreem Hraum Sah Suryaya Namah',
    japaCount: 7000,
    ratnaOr: 'ମାଣିକ୍ୟ (Ruby)',
    ratnaEn: 'Ruby (Manikya)',
    uparatnaOr: 'ଲାଲ୍ ତାମଡ଼ା / ସୂର୍ଯ୍ୟକାନ୍ତ ମଣି',
    uparatnaEn: 'Red Garnet / Sunstone',
    dhatuOr: 'ସୁନା କିମ୍ବା ତମ୍ବା',
    dhatuEn: 'Gold or Copper',
    fingerOr: 'ଅନାମିକା (Ring Finger)',
    fingerEn: 'Ring finger (Anamika)',
    varaOr: 'ରବିବାର (ସୂର୍ଯ୍ୟୋଦୟ ସମୟ)',
    varaEn: 'Sunday (morning)',
    colorOr: 'ସିନ୍ଦୂର ଲାଲ୍ / ଗୈରିକ',
    colorEn: 'Crimson / Saffron',
    deityOr: 'ଭଗବାନ ସୂର୍ଯ୍ୟନାରାୟଣ / ଶ୍ରୀଶିବ',
    deityEn: 'Lord Suryanarayana / Shiva',
    danaOr: 'ଗହମ, ଗୁଡ଼, ତମ୍ବା ପାତ୍ର, ଲାଲ୍ ବସ୍ତ୍ର',
    danaEn: 'Wheat, jaggery, copper vessel, red cloth',
    rootOr: 'ବେଲ ମୂଳ (Bilva Moola)',
    rootEn: 'Bilva root (Bael)',
  },
  moon: {
    id: 'moon',
    nameOr: 'ଚନ୍ଦ୍ର',
    nameEn: 'Moon (Chandra)',
    bijamantraOr: 'ଓଁ ଶ୍ରାଂ ଶ୍ରୀଂ ଶ୍ରୌଂ ସଃ ଚନ୍ଦ୍ରମସେ ନମଃ',
    bijamantraEn: 'Om Shraam Shreem Shraum Sah Chandramase Namah',
    japaCount: 11000,
    ratnaOr: 'ମୁକ୍ତା (Natural Pearl)',
    ratnaEn: 'Natural Pearl (Mukta)',
    uparatnaOr: 'ଚନ୍ଦ୍ରକାନ୍ତ ମଣି (Moonstone)',
    uparatnaEn: 'Moonstone',
    dhatuOr: 'ରୂପା (Silver)',
    dhatuEn: 'Silver',
    fingerOr: 'କନିଷ୍ଠା (Little Finger)',
    fingerEn: 'Little finger (Kanishtha)',
    varaOr: 'ସୋମବାର (ସନ୍ଧ୍ୟା / ପ୍ରଭାତ)',
    varaEn: 'Monday (morning/evening)',
    colorOr: 'ଧଳା / ରୂପାଳି',
    colorEn: 'Pure White / Silver',
    deityOr: 'ମାଆ ପାର୍ବତୀ / ଭଗବାନ ଶିବ (ସୋମନାଥ)',
    deityEn: 'Devi Parvati / Lord Shiva',
    danaOr: 'ଚାଉଳ, କ୍ଷୀର, ମିଶ୍ରି, ଧଳା ବସ୍ତ୍ର, ରୂପା',
    danaEn: 'Raw rice, milk, sugar candy, white cloth',
    rootOr: 'ଖିରିଣୀ ମୂଳ (Khirni Moola)',
    rootEn: 'Khirni root',
  },
  mars: {
    id: 'mars',
    nameOr: 'ମଙ୍ଗଳ',
    nameEn: 'Mars (Mangala)',
    bijamantraOr: 'ଓଁ କ୍ରାଂ କ୍ରୀଂ କ୍ରୌଂ ସଃ ଭୌମାୟ ନମଃ',
    bijamantraEn: 'Om Kraam Kreem Kraum Sah Bhaumaya Namah',
    japaCount: 10000,
    ratnaOr: 'ପ୍ରବାଳ / ମୁଙ୍ଗା (Red Coral)',
    ratnaEn: 'Red Coral (Moonga / Praval)',
    uparatnaOr: 'ଲାଲ୍ ହକିକ୍ / କାର୍ନେଲିଆନ୍',
    uparatnaEn: 'Red Agate / Carnelian',
    dhatuOr: 'ତମ୍ବା କିମ୍ବା ସୁନା',
    dhatuEn: 'Copper or Gold',
    fingerOr: 'ଅନାମିକା (Ring Finger)',
    fingerEn: 'Ring finger (Anamika)',
    varaOr: 'ମଙ୍ଗଳବାର',
    varaEn: 'Tuesday',
    colorOr: 'ଗାଢ଼ ଲାଲ୍ / ସିନ୍ଦୂର',
    colorEn: 'Scarlet / Coral Red',
    deityOr: 'ଶ୍ରୀ ହନୁମାନ / କାର୍ତ୍ତିକେୟ / ମାଆ ମଙ୍ଗଳା',
    deityEn: 'Lord Hanuman / Kartikeya / Maa Mangala',
    danaOr: 'ମସୁର ଡାଲି, ଗୁଡ଼, ତମ୍ବା, ଲାଲ୍ ଫୁଲ',
    danaEn: 'Red masoor lentils, jaggery, copper',
    rootOr: 'ଅନନ୍ତମୂଳ (Anantamoola)',
    rootEn: 'Anantamoola root',
  },
  mercury: {
    id: 'mercury',
    nameOr: 'ବୁଧ',
    nameEn: 'Mercury (Budha)',
    bijamantraOr: 'ଓଁ ବ୍ରାଂ ବ୍ରୀଂ ବ୍ରୌଂ ସଃ ବୁଧାୟ ନମଃ',
    bijamantraEn: 'Om Braam Breem Braum Sah Budhaya Namah',
    japaCount: 9000,
    ratnaOr: 'ପାନ୍ନା (Emerald)',
    ratnaEn: 'Emerald (Panna)',
    uparatnaOr: 'ପେରିଡୋଟ୍ / ସବୁଜ ତୁର୍ମଳି',
    uparatnaEn: 'Peridot / Green Tourmaline',
    dhatuOr: 'ସୁନା କିମ୍ବା ପିତ୍ତଳ / ରୂପା',
    dhatuEn: 'Gold, Brass, or Silver',
    fingerOr: 'କନିଷ୍ଠା (Little Finger)',
    fingerEn: 'Little finger (Kanishtha)',
    varaOr: 'ବୁଧବାର',
    varaEn: 'Wednesday',
    colorOr: 'ସବୁଜ',
    colorEn: 'Emerald Green',
    deityOr: 'ଶ୍ରୀବିଷ୍ଣୁ / ନାରାୟଣ / ବୁଧଦେବ',
    deityEn: 'Lord Vishnu / Narayana',
    danaOr: 'ସବୁଜ ମୁଗ, ସବୁଜ ଶାଗପତ୍ର, ପୁସ୍ତକ, କଂସା',
    danaEn: 'Whole green moong, greens, books, bronze',
    rootOr: 'ବିଧାରା ମୂଳ (Vidhara)',
    rootEn: 'Vidhara root',
  },
  jupiter: {
    id: 'jupiter',
    nameOr: 'ଗୁରୁ (ବୃହସ୍ପତି)',
    nameEn: 'Jupiter (Brihaspati)',
    bijamantraOr: 'ଓଁ ଗ୍ରାଂ ଗ୍ରୀଂ ଗ୍ରୌଂ ସଃ ଗୁରବେ ନମଃ',
    bijamantraEn: 'Om Graam Greem Graum Sah Gurave Namah',
    japaCount: 19000,
    ratnaOr: 'ପୋଖରାଜ (Yellow Sapphire)',
    ratnaEn: 'Yellow Sapphire (Pukhraj)',
    uparatnaOr: 'ସୁନେଲା / ହଳଦିଆ ପୋଖରାଜ (Citrine)',
    uparatnaEn: 'Yellow Topaz / Citrine',
    dhatuOr: 'ସୁନା କିମ୍ବା ପଞ୍ଚଧାତୁ',
    dhatuEn: 'Gold or Panchadhatu',
    fingerOr: 'ତର୍ଜନୀ (Index Finger)',
    fingerEn: 'Index finger (Tarjani)',
    varaOr: 'ଗୁରୁବାର',
    varaEn: 'Thursday',
    colorOr: 'ହଳଦିଆ / ସୁନେଲି',
    colorEn: 'Turmeric Yellow / Gold',
    deityOr: 'ଭଗବାନ ଦକ୍ଷିଣାମୂର୍ତ୍ତି / ଶ୍ରୀବିଷ୍ଣୁ / ଗୁରୁ',
    deityEn: 'Lord Dakshinamurthy / Vishnu',
    danaOr: 'ବୁଟ ଡାଲି, ହଳଦୀ, କଦଳୀ, ହଳଦିଆ ବସ୍ତ୍ର, ଗୁଡ଼',
    danaEn: 'Chana dal, turmeric, yellow cloth, books',
    rootOr: 'କଦଳୀ ମୂଳ / ଭାରଙ୍ଗୀ',
    rootEn: 'Banana root / Bharangi',
  },
  venus: {
    id: 'venus',
    nameOr: 'ଶୁକ୍ର',
    nameEn: 'Venus (Shukra)',
    bijamantraOr: 'ଓଁ ଦ୍ରାଂ ଦ୍ରୀଂ ଦ୍ରୌଂ ସଃ ଶୁକ୍ରାୟ ନମଃ',
    bijamantraEn: 'Om Draam Dreem Draum Sah Shukraya Namah',
    japaCount: 16000,
    ratnaOr: 'ହୀରା (Diamond)',
    ratnaEn: 'Diamond (Heera)',
    uparatnaOr: 'ଧଳା ପୋଖରାଜ / ସ୍ଫଟିକ / ଓପାଲ୍',
    uparatnaEn: 'White Sapphire / White Opal / Zircon',
    dhatuOr: 'ରୂପା କିମ୍ବା ପ୍ଲାଟିନମ୍ / ଧଳା ସୁନା',
    dhatuEn: 'Silver or White Gold / Platinum',
    fingerOr: 'ମଧ୍ୟମା କିମ୍ବା କନିଷ୍ଠା (Middle / Little)',
    fingerEn: 'Middle or Little finger',
    varaOr: 'ଶୁକ୍ରବାର',
    varaEn: 'Friday',
    colorOr: 'ଧଳା / କ୍ରିମ୍ / ଗୋଲାପୀ',
    colorEn: 'Cream White / Pastel',
    deityOr: 'ମାଆ ମହାଲକ୍ଷ୍ମୀ / ଇନ୍ଦ୍ରାଣୀ',
    deityEn: 'Maa Mahalakshmi',
    danaOr: 'ଧଳା ଚାଉଳ, ଦହି, ଘିଅ, ଚିନି, ଧଳା ବସ୍ତ୍ର',
    danaEn: 'Rice, curd, ghee, sugar, white garment',
    rootOr: 'ସରପଙ୍ଖା / ଅରଣ୍ଡ ମୂଳ',
    rootEn: 'Sarapunkha / Arand root',
  },
  saturn: {
    id: 'saturn',
    nameOr: 'ଶନି',
    nameEn: 'Saturn (Shani)',
    bijamantraOr: 'ଓଁ ପ୍ରାଂ ପ୍ରୀଂ ପ୍ରୌଂ ସଃ ଶନୈଶ୍ଚରାୟ ନମଃ',
    bijamantraEn: 'Om Praam Preem Praum Sah Shanaischaraya Namah',
    japaCount: 23000,
    ratnaOr: 'ନୀଳା (Blue Sapphire)',
    ratnaEn: 'Blue Sapphire (Neelam)',
    uparatnaOr: 'କଟେଲା / ନୀଳମଣି (Amethyst / Iolite)',
    uparatnaEn: 'Amethyst / Iolite (Neeli)',
    dhatuOr: 'ଲୁହା (ଘୋଡ଼ା ନାଲ) କିମ୍ବା ପଞ୍ଚଧାତୁ',
    dhatuEn: 'Iron or Panchadhatu',
    fingerOr: 'ମଧ୍ୟମା (Middle Finger)',
    fingerEn: 'Middle finger (Madhyama)',
    varaOr: 'ଶନିବାର (ସନ୍ଧ୍ୟା)',
    varaEn: 'Saturday (evening)',
    colorOr: 'ଗାଢ଼ ନୀଳ / କଳା',
    colorEn: 'Indigo / Deep Blue / Black',
    deityOr: 'ଭଗବାନ ଶନିଦେବ / ଶ୍ରୀ ହନୁମାନ / କାଳଭୈରବ',
    deityEn: 'Lord Shani / Hanuman / Bhairava',
    danaOr: 'କଳା ରାଶି, ସୋରିଷ ତେଲ, କଳା ବିରି, ଲୁହା, କମ୍ବଳ',
    danaEn: 'Black sesame, mustard oil, black urad, iron, blanket',
    rootOr: 'ଶମୀ ମୂଳ (Shami Moola)',
    rootEn: 'Shami root',
  },
  rahu: {
    id: 'rahu',
    nameOr: 'ରାହୁ',
    nameEn: 'Rahu',
    bijamantraOr: 'ଓଁ ଭ୍ରାଂ ଭ୍ରୀଂ ଭ୍ରୌଂ ସଃ ରାହବେ ନମଃ',
    bijamantraEn: 'Om Bhraam Bhreem Bhraum Sah Rahave Namah',
    japaCount: 18000,
    ratnaOr: 'ଗୋମେଦ (Hessonite Garnet)',
    ratnaEn: 'Hessonite Garnet (Gomed)',
    uparatnaOr: 'ତୁର୍ଷା / ସ୍ପେସାର୍ଟାଇଟ୍',
    uparatnaEn: 'Spessartite / Zircon',
    dhatuOr: 'ଅଷ୍ଟଧାତୁ କିମ୍ବା ରୂପା',
    dhatuEn: 'Ashtadhatu or Silver',
    fingerOr: 'ମଧ୍ୟମା (Middle Finger)',
    fingerEn: 'Middle finger (Madhyama)',
    varaOr: 'ଶନିବାର / ବୁଧବାର',
    varaEn: 'Saturday / Wednesday',
    colorOr: 'ଧୂସର / ଗାଢ଼ ନୀଳ',
    colorEn: 'Smoky Grey / Charcoal Blue',
    deityOr: 'ମାଆ ଦୁର୍ଗା / ମାଆ ସରସ୍ୱତୀ / ଭୈରବ',
    deityEn: 'Maa Durga / Saraswati',
    danaOr: 'କଳା ବିରି, ନଡ଼ିଆ, ସୋରିଷ ତେଲ, ନୀଳ ବସ୍ତ୍ର',
    danaEn: 'Black urad, coconut, mustard oil, dark cloth',
    rootOr: 'ଧଳା ଚନ୍ଦନ କାଠ (Safed Chandan)',
    rootEn: 'White Sandalwood piece',
  },
  ketu: {
    id: 'ketu',
    nameOr: 'କେତୁ',
    nameEn: 'Ketu',
    bijamantraOr: 'ଓଁ ସ୍ରାଂ ସ୍ରୀଂ ସ୍ରୌଂ ସଃ କେତବେ ନମଃ',
    bijamantraEn: 'Om Sraam Sreem Sraum Sah Ketave Namah',
    japaCount: 17000,
    ratnaOr: 'ବୈଦୂର୍ଯ୍ୟ / ଲସୁନିଆ (Cat’s Eye)',
    ratnaEn: "Cat's Eye Chrysoberyl (Vaidurya)",
    uparatnaOr: 'ଟାଇଗର୍ ଆଇ / ଫିରୋଜା',
    uparatnaEn: "Tiger's Eye / Quartz Cat's Eye",
    dhatuOr: 'ପଞ୍ଚଧାତୁ କିମ୍ବା ରୂପା',
    dhatuEn: 'Panchadhatu or Silver',
    fingerOr: 'କନିଷ୍ଠା କିମ୍ବା ମଧ୍ୟମା',
    fingerEn: 'Little or Middle finger',
    varaOr: 'ମଙ୍ଗଳବାର / ଗୁରୁବାର',
    varaEn: 'Tuesday / Thursday',
    colorOr: 'ଧୂସର / ଚିତ୍ର-ବିଚିତ୍ର / ଗୈରିକ',
    colorEn: 'Ash Grey / Earthy Saffron',
    deityOr: 'ଶ୍ରୀ ଗଣେଶ / ମତ୍ସ୍ୟ ଅବତାର / ଚିତ୍ରଗୁପ୍ତ',
    deityEn: 'Lord Ganesha / Matsya Avatar',
    danaOr: 'ସାତ ପ୍ରକାର ଶସ୍ୟ, କମ୍ବଳ, ରାଶି, କୁକୁରକୁ ଖାଦ୍ୟ',
    danaEn: 'Seven-grain mix, blanket, sesame, feeding dogs',
    rootOr: 'ଅଶ୍ୱଗନ୍ଧା ମୂଳ (Ashwagandha)',
    rootEn: 'Ashwagandha root',
  },
};

export type FunctionalRole =
  | 'yogakaraka'
  | 'trikona_lord'
  | 'kendra_benefic'
  | 'neutral_mixed'
  | 'maraka_badhaka'
  | 'dusthana_lord';

export type RatnaAdvice = 'recommended' | 'conditional' | 'avoid_gem_use_mantra';

export interface PersonalizedGrahaAssessment {
  id: NavagrahaId;
  remedy: GrahaRemedySpec;
  housePlaced: number;
  rashiIndex: number;
  ruledHouses: number[];
  dignityOr: string;
  dignityEn: string;
  shadbalaRatio: number | null; // totalRupa / requiredRupa
  functionalRole: FunctionalRole;
  roleLabelOr: string;
  roleLabelEn: string;
  ratnaAdvice: RatnaAdvice;
  ratnaAdviceOr: string;
  ratnaAdviceEn: string;
  isActiveMahadasha: boolean;
  isActiveAntardasha: boolean;
  needsPacification: boolean;
}

export interface CareerSector {
  or: string;
  en: string;
}

export interface GuidanceReport {
  lagnaRashi: number;
  lagnaLord: ClassicalGrahaId;
  lagnaLordHouse: number;
  moonRashi: number;
  moonNakshatra: number;
  moonPada: number;
  tenthLord: ClassicalGrahaId;
  tenthLordHouse: number;
  planetsInTenth: NavagrahaId[];
  d10LagnaSign: number;
  d10TenthLord: ClassicalGrahaId;
  d9LagnaSign: number;
  d9SeventhLord: ClassicalGrahaId;
  atmakaraka: ClassicalGrahaId;
  amatyakaraka: ClassicalGrahaId;
  karakamshaSign: number;
  careerSectors: CareerSector[];
  personalitySummaryOr: string[];
  personalitySummaryEn: string[];
  careerSummaryOr: string[];
  careerSummaryEn: string[];
  wealthRelationshipOr: string[];
  wealthRelationshipEn: string[];
  healthCautionOr: string[];
  healthCautionEn: string[];
  dashaSummaryOr: string[];
  dashaSummaryEn: string[];
  activeChain: ActiveDashaChain;
  dasha: VimshottariResult;
  strengths: StrengthsReport;
  yogas: YogaAnalysisReport;
  grahaAssessments: PersonalizedGrahaAssessment[];
  primaryGemCandidates: PersonalizedGrahaAssessment[];
  pacificationPriorities: PersonalizedGrahaAssessment[];
}

// Element & Modality copy by Lagna sign (0..11)
const LAGNA_PROFILE_BY_SIGN: ReadonlyArray<{
  natureOr: string;
  natureEn: string;
}> = [
  {
    natureOr: 'ମେଷ ଲଗ୍ନ (ଅଗ୍ନି ତତ୍ତ୍ୱ, ଚର): ସାହସୀ, ଉଦ୍ୟମୀ, ସ୍ୱାଧୀନଚେତା ଓ ନେତୃତ୍ୱଶୀଳ। ଦ୍ରୁତ ନିଷ୍ପତ୍ତି ଓ କର୍ମତତ୍ପରତା ଆପଣଙ୍କ ପ୍ରଧାନ ଶକ୍ତି।',
    natureEn: 'Aries Lagna (Fire, Movable): Courageous, enterprising, decisive, and action-oriented leadership with pioneering drive.',
  },
  {
    natureOr: 'ବୃଷ ଲଗ୍ନ (ପୃଥିବୀ ତତ୍ତ୍ୱ, ସ୍ଥିର): ଧୈର୍ଯ୍ୟଶୀଳ, କଳାପ୍ରିୟ, ସ୍ଥିରମତି ଓ ବ୍ୟବହାରିକ। ସମ୍ପଦ ସଞ୍ଚୟ ଓ ବିଶ୍ୱସ୍ତ ସମ୍ପର୍କ ଗଠନରେ ନିପୁଣ।',
    natureEn: 'Taurus Lagna (Earth, Fixed): Patient, steady, refined, and practical—skilled at building lasting resources and trusted bonds.',
  },
  {
    natureOr: 'ମିଥୁନ ଲଗ୍ନ (ବାୟୁ ତତ୍ତ୍ୱ, ଦ୍ୱିସ୍ୱଭାବ): ବୁଦ୍ଧିମାନ, ବାକ୍‌ପଟୁ, ବିଶ୍ଳେଷଣଧର୍ମୀ ଓ ବହୁମୁଖୀ ପ୍ରତିଭାସମ୍ପନ୍ନ। ଯୋଗାଯୋଗ ଓ ଶିକ୍ଷାରେ ରୁଚି।',
    natureEn: 'Gemini Lagna (Air, Dual): Curious, articulate, analytical, and adaptable—thriving in communication, learning, and multi-disciplinary work.',
  },
  {
    natureOr: 'କର୍କଟ ଲଗ୍ନ (ଜଳ ତତ୍ତ୍ୱ, ଚର): ସମ୍ବେଦନଶୀଳ, ଯତ୍ନଶୀଳ, ପରିବାରପ୍ରେମୀ ଓ ତୀକ୍ଷ୍ଣ ଅନ୍ତର୍ଦୃଷ୍ଟିସମ୍ପନ୍ନ। ସ୍ମୃତିଶକ୍ତି ଓ କଳ୍ପନାପ୍ରବଣତା ପ୍ରବଳ।',
    natureEn: 'Cancer Lagna (Water, Movable): Empathetic, nurturing, intuitive, and protective with strong emotional intelligence and memory.',
  },
  {
    natureOr: 'ସିଂହ ଲଗ୍ନ (ଅଗ୍ନି ତତ୍ତ୍ୱ, ସ୍ଥିର): ଆତ୍ମବିଶ୍ୱାସୀ, ଉଦାର, ସମ୍ମାନପ୍ରିୟ ଓ ପ୍ରଶାସନିକ ଦକ୍ଷତାଯୁକ୍ତ। ସ୍ୱାଭାବିକ ନେତୃତ୍ୱ ଓ ସୃଜନଶୀଳତା।',
    natureEn: 'Leo Lagna (Fire, Fixed): Dignified, confident, generous, and authoritative—naturally inclined toward leadership and creative expression.',
  },
  {
    natureOr: 'କନ୍ୟା ଲଗ୍ନ (ପୃଥିବୀ ତତ୍ତ୍ୱ, ଦ୍ୱିସ୍ୱଭାବ): ସୂକ୍ଷ୍ମଦର୍ଶୀ, ତର୍କଶୀଳ, ଶୃଙ୍ଖଳିତ ଓ ସେବାପରାୟଣ। ଗଣିତ, ବିଶ୍ଳେଷଣ ଓ ସମସ୍ୟା ସମାଧାନରେ ଦକ୍ଷ।',
    natureEn: 'Virgo Lagna (Earth, Dual): Detail-oriented, analytical, methodical, and service-minded—excelling in precision, audit, and problem-solving.',
  },
  {
    natureOr: 'ତୁଳା ଲଗ୍ନ (ବାୟୁ ତତ୍ତ୍ୱ, ଚର): ସନ୍ତୁଳନପ୍ରିୟ, ନ୍ୟାୟପରାୟଣ, କୂଟନୈତିକ ଓ ସୌନ୍ଦର୍ଯ୍ୟବୋଧସମ୍ପନ୍ନ। ସହଭାଗିତା ଓ ସାମାଜିକ ସମ୍ପର୍କରେ ସଫଳ।',
    natureEn: 'Libra Lagna (Air, Movable): Balanced, diplomatic, fair-minded, and refined—adept at partnerships, negotiation, and harmony.',
  },
  {
    natureOr: 'ବିଛା ଲଗ୍ନ (ଜଳ ତତ୍ତ୍ୱ, ସ୍ଥିର): ଗଭୀରଚିନ୍ତାଶୀଳ, ଦୃଢ଼ସଂକଳ୍ପୀ, ଗବେଷଣାମନସ୍କ ଓ ରହସ୍ୟଭେଦୀ। ସଂକଟ ସମୟରେ ଅତୁଳନୀୟ ମାନସିକ ଦୃଢ଼ତା।',
    natureEn: 'Scorpio Lagna (Water, Fixed): Intense, determined, investigative, and resilient—drawn to deep research, transformation, and crisis mastery.',
  },
  {
    natureOr: 'ଧନୁ ଲଗ୍ନ (ଅଗ୍ନି ତତ୍ତ୍ୱ, ଦ୍ୱିସ୍ୱଭାବ): ଆଦର୍ଶବାଦୀ, ଜ୍ଞାନପିପାସୁ, ଧର୍ମପରାୟଣ ଓ ଆଶାବାଦୀ। ଉଚ୍ଚଶିକ୍ଷା, ନୀତି ଓ ମାର୍ଗଦର୍ଶନରେ ସ୍ୱତନ୍ତ୍ର ରୁଚି।',
    natureEn: 'Sagittarius Lagna (Fire, Dual): Idealistic, philosophical, optimistic, and principled—drawn to higher learning, ethics, law, and mentorship.',
  },
  {
    natureOr: 'ମକର ଲଗ୍ନ (ପୃଥିବୀ ତତ୍ତ୍ୱ, ଚର): କର୍ମଠ, ସଂଯମୀ, ଦାୟିତ୍ୱଶୀଳ ଓ ଦୀର୍ଘକାଳୀନ ଲକ୍ଷ୍ୟସାଧକ। ନିରନ୍ତର ପରିଶ୍ରମ ଦ୍ୱାରା ଉଚ୍ଚ ସ୍ଥିତି ଲାଭ।',
    natureEn: 'Capricorn Lagna (Earth, Movable): Disciplined, pragmatic, patient, and ambitious—achieving lasting stature through steady perseverance.',
  },
  {
    natureOr: 'କୁମ୍ଭ ଲଗ୍ନ (ବାୟୁ ତତ୍ତ୍ୱ, ସ୍ଥିର): ପ୍ରଗତିଶୀଳ, ମାନବବାଦୀ, ମୌଳିକଚିନ୍ତାଶୀଳ ଓ ସାମାଜିକ ସଂସ୍କାରକ। ବିଜ୍ଞାନ, ପ୍ରଯୁକ୍ତି ଓ ସାମୂହିକ କାର୍ଯ୍ୟରେ ରୁଚି।',
    natureEn: 'Aquarius Lagna (Air, Fixed): Original, humanitarian, visionary, and systemic—drawn to science, technology, communities, and reform.',
  },
  {
    natureOr: 'ମୀନ ଲଗ୍ନ (ଜଳ ତତ୍ତ୍ୱ, ଦ୍ୱିସ୍ୱଭାବ): କରୁଣାମୟ, ଆଧ୍ୟାତ୍ମିକ, କଳାତ୍ମକ ଓ ଜ୍ଞାନଦୀପ୍ତ। ଶିକ୍ଷା, ପରାମର୍ଶ, ସଙ୍ଗୀତ ଓ ମାନବସେବାରେ ଶାନ୍ତି ଲାଭ।',
    natureEn: 'Pisces Lagna (Water, Dual): Compassionate, imaginative, spiritual, and intuitive—finding fulfillment in wisdom, healing, and creative service.',
  },
];

const CAREER_DOMAINS_BY_PLANET: Record<ClassicalGrahaId, CareerSector[]> = {
  sun: [
    { or: 'ପ୍ରଶାସନ ଓ ସରକାରୀ ସେବା', en: 'Administration & Public Leadership' },
    { or: 'ପରିଚାଳନା, ରାଜନୀତି ଓ ନୀତିନିର୍ଦ୍ଧାରଣ', en: 'Executive Management & Governance' },
    { or: 'ଚିକିତ୍ସା (ହୃଦ୍-ସ୍ନାୟୁ) ଓ ଉଚ୍ଚ ପ୍ରାଧିକାର', en: 'Medicine & Institutional Authority' },
  ],
  moon: [
    { or: 'ଜନସମ୍ପର୍କ, ଆତିଥ୍ୟ ଓ ସେବା', en: 'Public Relations, Hospitality & Care' },
    { or: 'ଖାଦ୍ୟ, ପାନୀୟ, ଜଳ ଓ ପରିବହନ', en: 'Food, Dairy, Maritime & Logistics' },
    { or: 'ମନୋବିଜ୍ଞାନ, ଶିକ୍ଷା ଓ ସୃଜନଶୀଳ ଲେଖନ', en: 'Counseling, Nursing & Creative Arts' },
  ],
  mars: [
    { or: 'ଯାନ୍ତ୍ରିକୀ, ପ୍ରଯୁକ୍ତି ଓ ନିର୍ମାଣ', en: 'Engineering, Manufacturing & Construction' },
    { or: 'ପ୍ରତିରକ୍ଷା, ପୋଲିସ୍, ସର୍ଜରୀ ଓ କ୍ରୀଡ଼ା', en: 'Defense, Surgery, Athletics & Security' },
    { or: 'ଭୂମି, ରିଅଲ୍ ଇଷ୍ଟେଟ୍ ଓ ଶକ୍ତି କ୍ଷେତ୍ର', en: 'Real Estate, Energy & Metallurgy' },
  ],
  mercury: [
    { or: 'ଆଇଟି, ସଫ୍ଟୱେର୍, ଗଣିତ ଓ ତଥ୍ୟ ବିଶ୍ଳେଷଣ', en: 'Software, IT, Analytics & Mathematics' },
    { or: 'ବାଣିଜ୍ୟ, ହିସାବ, ବ୍ୟାଙ୍କିଂ ଓ ଅଡିଟ୍', en: 'Commerce, Accounting, Finance & Trade' },
    { or: 'ସାମ୍ବାଦିକତା, ଶିକ୍ଷା, ପ୍ରକାଶନ ଓ ଯୋଗାଯୋଗ', en: 'Media, Teaching, Writing & Communications' },
  ],
  jupiter: [
    { or: 'ଶିକ୍ଷା, ଗବେଷଣା ଓ ପ୍ରଶିକ୍ଷଣ', en: 'Education, Academia & Advisory' },
    { or: 'ଆଇନ, ନ୍ୟାୟ, ଅର୍ଥ ଓ ବ୍ୟାଙ୍କିଂ', en: 'Law, Judiciary, Banking & Wealth Advisory' },
    { or: 'ଆଧ୍ୟାତ୍ମିକ ମାର୍ଗଦର୍ଶନ ଓ ସାମାଜିକ କଲ୍ୟାଣ', en: 'Spiritual Mentorship & Institutional Dharma' },
  ],
  venus: [
    { or: 'କଳା, ଡିଜାଇନ୍, ସ୍ଥାପତ୍ୟ ଓ ସୌନ୍ଦର୍ଯ୍ୟ', en: 'Design, Architecture, Media & Aesthetics' },
    { or: 'ବସ୍ତ୍ର, ରତ୍ନ, ବିଳାସ ସାମଗ୍ରୀ ଓ ଆତିଥ୍ୟ', en: 'Textiles, Luxury Retail, Gems & Hospitality' },
    { or: 'ସଙ୍ଗୀତ, ଚଳଚ୍ଚିତ୍ର ଓ ସମ୍ପର୍କ ପରିଚାଳନା', en: 'Performing Arts & Diplomacy' },
  ],
  saturn: [
    { or: 'ଶିଳ୍ପ, ଖଣିଜ, ନିର୍ମାଣ ଓ ଭିତ୍ତିଭୂମି', en: 'Heavy Industry, Mining & Infrastructure' },
    { or: 'ଆଇନ, ଶ୍ରମ, ପ୍ରଶାସନ ଓ ଦୀର୍ଘକାଳୀନ ପ୍ରକଳ୍ପ', en: 'Law, Operations, Public Works & Logistics' },
    { or: 'କୃଷି, ଭୂ-ସମ୍ପଦ ଓ ସେବା ସଂଗଠନ', en: 'Agriculture, Real Estate & Civic Service' },
  ],
};

const HEALTH_REGION_BY_PLANET: Record<ClassicalGrahaId, { or: string; en: string }> = {
  sun: { or: 'ଦୃଷ୍ଟିଶକ୍ତି, ହୃଦ୍‌ୟ ଓ ଅସ୍ଥି-ମେରୁଦଣ୍ଡ ଯତ୍ନ', en: 'eyesight, heart, vitality, and spine' },
  moon: { or: 'ମାନସିକ ଶାନ୍ତି, ଜଳସନ୍ତୁଳନ ଓ ଶ୍ୱାସ-କଫ', en: 'emotional balance, fluids, and respiratory system' },
  mars: { or: 'ରକ୍ତଚାପ, ଅଗ୍ନି-ପାଚନ ଓ ଆଘାତରୁ ସତର୍କତା', en: 'blood pressure, inflammation, and physical safety' },
  mercury: { or: 'ସ୍ନାୟୁ, ଚର୍ମ ଓ ପାଚନ ତନ୍ତ୍ର ଯତ୍ନ', en: 'nervous system, skin, and digestion' },
  jupiter: { or: 'ଯକୃତ, ମଧୁମେହ ଓ ଓଜନ ନିୟନ୍ତ୍ରଣ', en: 'liver, metabolism, and weight balance' },
  venus: { or: 'ବୃକ୍କ, ପ୍ରଜନନ ଓ ହରମୋନ୍ ସନ୍ତୁଳନ', en: 'kidneys, hormonal balance, and throat' },
  saturn: { or: 'ଗଣ୍ଠି, ହାଡ଼, ଦାନ୍ତ ଓ ବାୟୁଜନିତ କ୍ଳାନ୍ତି', en: 'joints, bones, teeth, and chronic fatigue' },
};

const TENTH_LORD_HOUSE_TEXT: Record<number, { or: string; en: string }> = {
  1: {
    or: 'ଦଶମାଧିପତି ଲଗ୍ନରେ ଥିବାରୁ ସ୍ୱୟଂ-ଉଦ୍ୟମ, ଆତ୍ମନିର୍ଭରଶୀଳତା ଓ ନିଜ ନାମରେ ପରିଚୟ ଗଠନର ସଙ୍କେତ ଅଛି।',
    en: '10th lord in the 1st favors self-made enterprise, independence, and strong personal identity in work.',
  },
  2: {
    or: 'ଦଶମାଧିପତି ଦ୍ୱିତୀୟରେ ଥିବାରୁ ବାଣୀ, ଅର୍ଥ, ପାରିବାରିକ ବ୍ୟବସାୟ କିମ୍ବା ପରାମର୍ଶ କ୍ଷେତ୍ରରୁ ଆୟର ଯୋଗ।',
    en: '10th lord in the 2nd links career with finance, speech, teaching, or family enterprise.',
  },
  3: {
    or: 'ଦଶମାଧିପତି ତୃତୀୟରେ ଥିବାରୁ ଯୋଗାଯୋଗ, ମିଡିଆ, ଯାତ୍ରା, ଲେଖନ ଓ ସ୍ୱ-ପରାକ୍ରମରେ ସଫଳତା।',
    en: '10th lord in the 3rd highlights media, writing, short travel, technology, and self-driven initiative.',
  },
  4: {
    or: 'ଦଶମାଧିପତି ଚତୁର୍ଥରେ ଥିବାରୁ ଶିକ୍ଷା, ଗୃହ-ଭୂମି, ଜନସେବା କିମ୍ବା ସ୍ଥାନୀୟ ଅନୁଷ୍ଠାନରେ ପ୍ରତିଷ୍ଠା।',
    en: '10th lord in the 4th supports education, real estate, public institutions, or homeland-anchored work.',
  },
  5: {
    or: 'ଦଶମାଧିପତି ପଞ୍ଚମରେ ଥିବାରୁ ବିଦ୍ୟା, ମନ୍ତ୍ରଣା, ସୃଜନଶୀଳତା, ନିବେଶ ଓ ପରାମର୍ଶ କ୍ଷେତ୍ରରେ ଉନ୍ନତି।',
    en: '10th lord in the 5th connects career with education, advisory roles, creativity, and intellect.',
  },
  6: {
    or: 'ଦଶମାଧିପତି ଷଷ୍ଠରେ ଥିବାରୁ ଚିକିତ୍ସା, ଆଇନ, ସେବା, ପ୍ରଶାସନିକ ପ୍ରତିଯୋଗିତା ଓ ବିଶ୍ଳେଷଣରେ କର୍ମ।',
    en: '10th lord in the 6th points toward service sectors, healthcare, legal dispute resolution, or analytics.',
  },
  7: {
    or: 'ଦଶମାଧିପତି ସପ୍ତମରେ ଥିବାରୁ ବ୍ୟବସାୟ, ଭାଗୀଦାରୀ, ବାଣିଜ୍ୟ ଓ ଦୂର-ସମ୍ପର୍କ ମାଧ୍ୟମରେ କର୍ମୋନ୍ନତି।',
    en: '10th lord in the 7th favors trade, client partnerships, consulting, or work involving travel.',
  },
  8: {
    or: 'ଦଶମାଧିପତି ଅଷ୍ଟମରେ ଥିବାରୁ ଗଭୀର ଗବେଷଣା, ବିଜ୍ଞାନ, ବୀମା, ଔଷଧ କିମ୍ବା ଅପ୍ରତ୍ୟାଶିତ ପରିବର୍ତ୍ତନଶୀଳ କର୍ମ।',
    en: '10th lord in the 8th indicates deep research, diagnostics, insurance, auditing, or transformative roles.',
  },
  9: {
    or: 'ଦଶମାଧିପତି ନବମରେ ଥିବାରୁ ଧର୍ମ, ନ୍ୟାୟ, ଉଚ୍ଚଶିକ୍ଷା, ପ୍ରକାଶନ ଓ ଭାଗ୍ୟ-ସହାୟକ ଉଚ୍ଚ କର୍ମର ଯୋଗ।',
    en: '10th lord in the 9th brings fortune through higher learning, law, mentorship, publishing, or ethics.',
  },
  10: {
    or: 'ଦଶମାଧିପତି ଦଶମରେ (ସ୍ୱଗୃହୀ) ଥିବାରୁ କର୍ମକ୍ଷେତ୍ରରେ ଦୃଢ଼ ସ୍ଥିତି, ଅଧିକାର ଓ ସ୍ଥାୟୀ ସମ୍ମାନ ପ୍ରାପ୍ତ ହୁଏ।',
    en: '10th lord in the 10th (own house) bestows strong professional stability, authority, and recognition.',
  },
  11: {
    or: 'ଦଶମାଧିପତି ଏକାଦଶରେ ଥିବାରୁ ବଡ଼ ସଂଗଠନ, ନେଟୱାର୍କ ଓ ବହୁମୁଖୀ ଲାଭ ମାଧ୍ୟମରେ ଉଚ୍ଚ ଆୟର ଯୋଗ।',
    en: '10th lord in the 11th strongly supports financial gains, large organizations, and broad networks.',
  },
  12: {
    or: 'ଦଶମାଧିପତି ଦ୍ୱାଦଶରେ ଥିବାରୁ ବିଦେଶ ସଂଯୋଗ, ଡାକ୍ତରଖାନା, ଆଶ୍ରମ, ଗବେଷଣା କିମ୍ବା ବହୁରାଷ୍ଟ୍ରୀୟ କର୍ମ।',
    en: '10th lord in the 12th points to overseas work, multinational teams, hospitals, or behind-the-scenes research.',
  },
};

function getHousesRuled(planet: ClassicalGrahaId, lagnaSign: number): number[] {
  const ruled: number[] = [];
  for (let h = 1; h <= 12; h++) {
    const sign = (lagnaSign + h - 1) % 12;
    if (SIGN_LORDS[sign] === planet) ruled.push(h);
  }
  return ruled;
}

function classifyFunctionalRole(
  planet: NavagrahaId,
  lagnaSign: number,
  ruledHouses: number[],
  badhakaLord: ClassicalGrahaId
): FunctionalRole {
  if (planet === 'rahu' || planet === 'ketu') {
    return 'neutral_mixed';
  }
  const hasLagna = ruledHouses.includes(1);
  const hasTrine = ruledHouses.includes(5) || ruledHouses.includes(9);
  const hasKendra =
    ruledHouses.includes(4) || ruledHouses.includes(7) || ruledHouses.includes(10);
  const hasDusthana =
    ruledHouses.includes(6) || ruledHouses.includes(8) || ruledHouses.includes(12);
  const hasMaraka = ruledHouses.includes(2) || ruledHouses.includes(7);

  // Yogakaraka: simultaneous lordship of a Kendra (4/7/10) and a Trikona (5/9)
  // (Mars for Cancer/Leo, Venus for Capricorn/Aquarius, Saturn for Taurus/Libra)
  if (!hasLagna && hasKendra && hasTrine) {
    return 'yogakaraka';
  }

  if (hasLagna || hasTrine) {
    return 'trikona_lord';
  }

  if (planet === badhakaLord || (hasMaraka && !hasKendra && !hasTrine)) {
    return 'maraka_badhaka';
  }

  if (hasDusthana && !hasKendra) {
    return 'dusthana_lord';
  }

  if (hasKendra && !hasDusthana) {
    return 'kendra_benefic';
  }

  // Remaining mixed lordships (e.g. Sun/Moon ruling 2/12 or planet ruling 3/6/8/11)
  if (ruledHouses.includes(6) || ruledHouses.includes(8) || ruledHouses.includes(12)) {
    return lagnaSign >= 0 ? 'dusthana_lord' : 'neutral_mixed';
  }
  return 'neutral_mixed';
}

function formatHousesList(houses: number[], or: boolean): string {
  if (houses.length === 0) return or ? 'ଛାୟା ଗ୍ରହ' : 'Shadow node';
  return houses.map((h) => (or ? `${h}ମ` : `${h}`)).join(', ');
}

export async function computeGuidanceReport(
  chart: ChartResponse,
  nodeMode: NodeDisplayMode = 'mean'
): Promise<GuidanceReport> {
  const [strengths, yogas] = await Promise.all([
    computeStrengthsReport(chart),
    Promise.resolve(evaluateVedicYogas(chart, nodeMode)),
  ]);

  const lagnaRashi = chart.lagna.rashiIndex;
  const lagnaLord = SIGN_LORDS[lagnaRashi];
  const moonBody = chart.bodies.find((b) => b.id === 'moon')!;
  const moonRashi = moonBody.rashiIndex;
  const moonNakshatra = moonBody.nakshatraIndex;
  const moonPada = moonBody.pada;

  const birthUtc = localToUtcDate(
    chart.input.date,
    chart.input.time,
    chart.input.tzOffsetHours
  ).getTime();
  const dasha = computeVimshottariDasha(moonBody.siderealLon, birthUtc);
  const activeChain = findActiveDashaChain(dasha);

  const classicalById = Object.fromEntries(
    chart.bodies.map((b) => [b.id, b])
  ) as Record<ClassicalGrahaId, (typeof chart.bodies)[number]>;

  const shadbalaById = Object.fromEntries(
    strengths.shadbala.map((s) => [s.id, s])
  );

  // Determine active node positions (prefer Mean or True per nodeMode)
  const useTrueNode = nodeMode === 'true';
  const rahuPos = chart.nodes
    ? useTrueNode
      ? chart.nodes.true.rahu
      : chart.nodes.mean.rahu
    : null;
  const ketuPos = chart.nodes
    ? useTrueNode
      ? chart.nodes.true.ketu
      : chart.nodes.mean.ketu
    : null;

  // Compute D-10 (Dashamsa) & D-9 (Navamsa) Ascendants & Lords
  const d10LagnaSign = computeVargaSign(chart.lagna.siderealLon, 'D10');
  const d10TenthSign = (d10LagnaSign + 9) % 12;
  const d10TenthLord = SIGN_LORDS[d10TenthSign];

  const d9LagnaSign = computeVargaSign(chart.lagna.siderealLon, 'D9');
  const d9SeventhSign = (d9LagnaSign + 6) % 12;
  const d9SeventhLord = SIGN_LORDS[d9SeventhSign];

  // Key houses in D-1
  const lagnaLordHouse = classicalById[lagnaLord].houseFromLagna;
  const secondSign = (lagnaRashi + 1) % 12;
  const seventhSign = (lagnaRashi + 6) % 12;
  const tenthSign = (lagnaRashi + 9) % 12;
  const eleventhSign = (lagnaRashi + 10) % 12;

  const secondLord = SIGN_LORDS[secondSign];
  const seventhLord = SIGN_LORDS[seventhSign];
  const tenthLord = SIGN_LORDS[tenthSign];
  const eleventhLord = SIGN_LORDS[eleventhSign];
  const tenthLordHouse = classicalById[tenthLord].houseFromLagna;

  const planetsInTenth: NavagrahaId[] = [];
  for (const id of CLASSICAL_ORDER) {
    if (classicalById[id].houseFromLagna === 10) planetsInTenth.push(id);
  }
  if (rahuPos?.houseFromLagna === 10) planetsInTenth.push('rahu');
  if (ketuPos?.houseFromLagna === 10) planetsInTenth.push('ketu');

  const atmakaraka = strengths.jaimini.atmakaraka;
  const amatyakaraka =
    strengths.jaimini.karakas.find((k) => k.code === 'AmK')?.planet ?? tenthLord;
  const karakamshaSign = strengths.jaimini.karakamshaSign;

  // Synthesize top career indicators: planets in 10th + 10th lord + AmK + D10 10th lord + strongest Shadbala
  const strongestByRatio = [...strengths.shadbala].sort((a, b) => b.ratio - a.ratio);
  const careerDriverScore = new Map<ClassicalGrahaId, number>();
  for (const p of CLASSICAL_ORDER) careerDriverScore.set(p, 0);
  careerDriverScore.set(tenthLord, (careerDriverScore.get(tenthLord) ?? 0) + 3);
  careerDriverScore.set(amatyakaraka, (careerDriverScore.get(amatyakaraka) ?? 0) + 2.5);
  careerDriverScore.set(d10TenthLord, (careerDriverScore.get(d10TenthLord) ?? 0) + 2);
  for (const p of planetsInTenth) {
    if (p !== 'rahu' && p !== 'ketu') {
      careerDriverScore.set(p, (careerDriverScore.get(p) ?? 0) + 2.2);
    }
  }
  if (strongestByRatio[0]) {
    careerDriverScore.set(
      strongestByRatio[0].id,
      (careerDriverScore.get(strongestByRatio[0].id) ?? 0) + 1.5
    );
  }

  const topCareerPlanets = [...careerDriverScore.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([id]) => id);

  const careerSectors: CareerSector[] = [];
  const seenSector = new Set<string>();
  for (const p of topCareerPlanets) {
    for (const sec of CAREER_DOMAINS_BY_PLANET[p]) {
      if (!seenSector.has(sec.en)) {
        seenSector.add(sec.en);
        careerSectors.push(sec);
      }
    }
  }

  // Evaluate all 9 Grahas for Remedies & Personal Caution
  const activeMdId = activeChain.md?.lordId ?? null;
  const activeAdId = activeChain.ad?.lordId ?? null;

  const grahaAssessments: PersonalizedGrahaAssessment[] = NAVAGRAHA_ORDER.map((id) => {
    const remedy = NAVAGRAHA_REMEDIES[id];
    const isNode = id === 'rahu' || id === 'ketu';
    const pos = isNode
      ? id === 'rahu'
        ? rahuPos
        : ketuPos
      : classicalById[id as ClassicalGrahaId];

    const housePlaced = pos?.houseFromLagna ?? 1;
    const rashiIndex = pos?.rashiIndex ?? 0;
    const ruledHouses = isNode
      ? []
      : getHousesRuled(id as ClassicalGrahaId, lagnaRashi);

    let dignityOr = 'ସାଧାରଣ';
    let dignityEn = 'Neutral';
    if (!isNode) {
      const cid = id as ClassicalGrahaId;
      if (EXALTATION_SIGN[cid] === rashiIndex) {
        dignityOr = 'ଉଚ୍ଚ (Exalted)';
        dignityEn = 'Exalted';
      } else if (DEBILITATION_SIGN[cid] === rashiIndex) {
        dignityOr = 'ନୀଚ୍ଚ (Debilitated)';
        dignityEn = 'Debilitated';
      } else if (OWN_SIGNS[cid].includes(rashiIndex)) {
        dignityOr = 'ସ୍ୱଗୃହୀ (Own Sign)';
        dignityEn = 'Own Sign';
      }
    } else {
      dignityOr = 'ଛାୟା ଗ୍ରହ';
      dignityEn = 'Shadow Node';
    }

    const shad = isNode ? null : shadbalaById[id as ClassicalGrahaId];
    const shadbalaRatio = shad ? shad.ratio : null;

    const functionalRole = classifyFunctionalRole(
      id,
      lagnaRashi,
      ruledHouses,
      strengths.jaimini.badhakaLord
    );

    const roleLabelMap: Record<FunctionalRole, { or: string; en: string }> = {
      yogakaraka: { or: 'ଯୋଗକାରୀ (କେନ୍ଦ୍ର+ତ୍ରିକୋଣ)', en: 'Yogakaraka (Kendra + Trikona)' },
      trikona_lord: { or: 'ଶୁଭ ଲଗ୍ନ/ତ୍ରିକୋଣ ଅଧିପତି', en: 'Benefic Lagna/Trikona Lord' },
      kendra_benefic: { or: 'କେନ୍ଦ୍ର ଅଧିପତି', en: 'Kendra Lord' },
      neutral_mixed: { or: 'ମିଶ୍ର / ପରିସ୍ଥିତି-ଆଧାରିତ', en: 'Neutral / Situational' },
      maraka_badhaka: { or: 'ମାରକ / ବାଧକ ଅଧିପତି', en: 'Maraka / Badhaka Lord' },
      dusthana_lord: { or: 'ତ୍ରିକ (୬/୮/୧୨) ଅଧିପତି', en: 'Dusthana (6/8/12) Lord' },
    };

    const isWeak =
      (!isNode && DEBILITATION_SIGN[id as ClassicalGrahaId] === rashiIndex) ||
      (shadbalaRatio !== null && shadbalaRatio < 1.0) ||
      housePlaced === 6 ||
      housePlaced === 8 ||
      housePlaced === 12;

    const isActiveMahadasha = activeMdId === id;
    const isActiveAntardasha = activeAdId === id;

    let ratnaAdvice: RatnaAdvice = 'conditional';
    let ratnaAdviceOr = 'ଜ୍ୟୋତିଷ ପରାମର୍ଶ ପରେ ବିଚାରଯୋଗ୍ୟ — ମନ୍ତ୍ର ଓ ଦାନ ନିରାପଦ।';
    let ratnaAdviceEn = 'Optional with consultation — Bijamantra & Dana are always safe.';

    if (functionalRole === 'yogakaraka' || functionalRole === 'trikona_lord') {
      ratnaAdvice = 'recommended';
      ratnaAdviceOr = isWeak
        ? 'ଶୁଭ ଫଳ ବୃଦ୍ଧି ପାଇଁ ଧାରଣଯୋଗ୍ୟ (ମନ୍ତ୍ର ସହ)।'
        : 'ଜାତକ ପାଇଁ ଅତ୍ୟନ୍ତ ଅନୁକୂଳ (ଲଗ୍ନ/ତ୍ରିକୋଣ/ଯୋଗକାରୀ)।';
      ratnaAdviceEn = isWeak
        ? 'Benefic Trikona/Yogakaraka lord needing strength — suitable gemstone.'
        : 'Highly auspicious Lagna/Trikona/Yogakaraka lord — supportive gemstone.';
    } else if (
      functionalRole === 'dusthana_lord' ||
      functionalRole === 'maraka_badhaka' ||
      isNode
    ) {
      ratnaAdvice = 'avoid_gem_use_mantra';
      ratnaAdviceOr = isNode
        ? 'ଛାୟା ଗ୍ରହ — ରତ୍ନ ଅପେକ୍ଷା ବୀଜମନ୍ତ୍ର, ଦେବୋପାସନା ଓ ଦାନ ଶ୍ରେଷ୍ଠ।'
        : 'ରତ୍ନ ବର୍ଜନୀୟ — ଶାନ୍ତି ପାଇଁ କେବଳ ବୀଜମନ୍ତ୍ର ଓ ଦାନ କରନ୍ତୁ।';
      ratnaAdviceEn = isNode
        ? 'Shadow node — prioritize Bijamantra, Deity worship & Dana over gemstone.'
        : 'Avoid gemstone (functional Dusthana/Maraka) — use Bijamantra & Dana instead.';
    }

    return {
      id,
      remedy,
      housePlaced,
      rashiIndex,
      ruledHouses,
      dignityOr,
      dignityEn,
      shadbalaRatio,
      functionalRole,
      roleLabelOr: roleLabelMap[functionalRole].or,
      roleLabelEn: roleLabelMap[functionalRole].en,
      ratnaAdvice,
      ratnaAdviceOr,
      ratnaAdviceEn,
      isActiveMahadasha,
      isActiveAntardasha,
      needsPacification: isWeak || isActiveMahadasha || isActiveAntardasha,
    };
  });

  // Top Gemstone Candidates (Yogakaraka / Trikona lords, ordered by priority)
  const primaryGemCandidates = grahaAssessments
    .filter((a) => a.ratnaAdvice === 'recommended')
    .sort((a, b) => {
      const aScore =
        (a.functionalRole === 'yogakaraka' ? 4 : 2) +
        (a.id === lagnaLord ? 2 : 0) +
        (a.shadbalaRatio !== null && a.shadbalaRatio < 1 ? 1.5 : 0) +
        (a.isActiveMahadasha ? 1 : 0);
      const bScore =
        (b.functionalRole === 'yogakaraka' ? 4 : 2) +
        (b.id === lagnaLord ? 2 : 0) +
        (b.shadbalaRatio !== null && b.shadbalaRatio < 1 ? 1.5 : 0) +
        (b.isActiveMahadasha ? 1 : 0);
      return bScore - aScore;
    });

  // Pacification priorities: active Mahadasha/Antardasha + weak/debilitated/Dusthana planets
  const pacificationPriorities = [...grahaAssessments]
    .filter((a) => a.needsPacification)
    .sort((a, b) => {
      const score = (x: PersonalizedGrahaAssessment) =>
        (x.isActiveMahadasha ? 5 : 0) +
        (x.isActiveAntardasha ? 3 : 0) +
        (x.dignityEn === 'Debilitated' ? 2.5 : 0) +
        (x.shadbalaRatio !== null && x.shadbalaRatio < 1 ? 2 : 0) +
        ([6, 8, 12].includes(x.housePlaced) ? 1.2 : 0);
      return score(b) - score(a);
    })
    .slice(0, 4);

  // Build Bilingual Life & Career Narratives
  const lagnaProfile = LAGNA_PROFILE_BY_SIGN[lagnaRashi];
  const moonNakshatraMeta = NAKSHATRAS[moonNakshatra];
  const lagnaLordOr = BODY_LABELS[lagnaLord].or;
  const lagnaLordEn = BODY_LABELS[lagnaLord].en;
  const lagnaLordShad = shadbalaById[lagnaLord];
  const karakaOr = BODY_LABELS[atmakaraka].or;
  const karakaEn = BODY_LABELS[atmakaraka].en;

  const personalitySummaryOr: string[] = [
    lagnaProfile.natureOr,
    `ଲଗ୍ନାଧିପତି ${lagnaLordOr} ${lagnaLordHouse}ମ ଭାବରେ (${RASHIS[classicalById[lagnaLord].rashiIndex].or} ରାଶି, ଷଡ଼ବଳ ଅନୁପାତ ${lagnaLordShad.ratio.toFixed(2)}) ଅବସ୍ଥିତ — ${
      lagnaLordShad.strong
        ? 'ଶରୀର, ଆତ୍ମବିଶ୍ୱାସ ଓ ଜୀବନଧାରା ଦୃଢ଼ ରହିବ।'
        : 'ଧୈର୍ଯ୍ୟ, ନିୟମିତ ଅଭ୍ୟାସ ଓ ଲଗ୍ନାଧିପତିଙ୍କ ମନ୍ତ୍ର-ଉପାସନା ଦ୍ୱାରା ଜୀବନଶକ୍ତି ବୃଦ୍ଧି ପାଇବ।'
    }`,
    `ଜନ୍ମ ରାଶି ${RASHIS[moonRashi].or} ଓ ନକ୍ଷତ୍ର ${moonNakshatraMeta.or} (ପାଦ ${moonPada}) — ଏହା ଆପଣଙ୍କ ମାନସିକ ଚିନ୍ତାଧାରା, ଭାବପ୍ରବଣତା ଓ ଆଚରଣକୁ ନିୟନ୍ତ୍ରଣ କରେ।`,
    `ଜୈମିନୀ ଆତ୍ମକାରକ ${karakaOr} (କାରକାଂଶ: ${RASHIS[karakamshaSign].or}) ଆତ୍ମିକ ଉନ୍ନତି ଓ ଜୀବନର ମୂଳ ଉଦ୍ଦେଶ୍ୟକୁ ସୂଚାଏ।`,
  ];

  const personalitySummaryEn: string[] = [
    lagnaProfile.natureEn,
    `Lagna lord ${lagnaLordEn} is placed in House ${lagnaLordHouse} (${RASHIS[classicalById[lagnaLord].rashiIndex].en}, Shadbala ratio ${lagnaLordShad.ratio.toFixed(2)}) — ${
      lagnaLordShad.strong
        ? 'giving resilient vitality and steady self-direction.'
        : 'benefiting from disciplined routines and Lagna-lord strengthening practices.'
    }`,
    `Moon in ${RASHIS[moonRashi].en} (${moonNakshatraMeta.en}, Pada ${moonPada}) shapes emotional instincts, social warmth, and mental rhythm.`,
    `Jaimini Atmakaraka ${karakaEn} (Karakamsha: ${RASHIS[karakamshaSign].en}) reflects the deeper life theme and inner purpose.`,
  ];

  const tenthInOr =
    planetsInTenth.length > 0
      ? `ଦଶମ (କର୍ମ) ଭାବରେ ${planetsInTenth.map((p) => NAVAGRAHA_REMEDIES[p].nameOr).join(', ')} ଥିବାରୁ କର୍ମକ୍ଷେତ୍ରରେ ପ୍ରତ୍ୟକ୍ଷ ପ୍ରଭାବ ପଡ଼ିବ।`
      : `ଦଶମ (କର୍ମ) ଭାବରେ ${RASHIS[tenthSign].or} ରାଶି ପଡ଼ିଛି; କର୍ମର ପ୍ରଧାନ ନିର୍ଣ୍ଣାୟକ ଦଶମାଧିପତି ${BODY_LABELS[tenthLord].or} ଅଟନ୍ତି।`;
  const tenthInEn =
    planetsInTenth.length > 0
      ? `${planetsInTenth.map((p) => NAVAGRAHA_REMEDIES[p].nameEn).join(', ')} occupy the 10th house (${RASHIS[tenthSign].en}), directly shaping career activity.`
      : `The 10th house falls in ${RASHIS[tenthSign].en}, governed by ${BODY_LABELS[tenthLord].en}.`;

  const careerSummaryOr: string[] = [
    tenthInOr,
    TENTH_LORD_HOUSE_TEXT[tenthLordHouse].or,
    `ଦଶମାଂଶ (D-10) ଲଗ୍ନ ${RASHIS[d10LagnaSign].or} (ଦଶମାଧିପତି: ${BODY_LABELS[d10TenthLord].or}) ଏବଂ ଅମାତ୍ୟକାରକ ${BODY_LABELS[amatyakaraka].or} ବୃତ୍ତିଗତ ସ୍ଥିରତା ଓ ପଦୋନ୍ନତିର ଦିଗ ନିର୍ଦ୍ଦେଶ କରନ୍ତି।`,
  ];
  const careerSummaryEn: string[] = [
    tenthInEn,
    TENTH_LORD_HOUSE_TEXT[tenthLordHouse].en,
    `In Dashamsa (D-10), Lagna rises in ${RASHIS[d10LagnaSign].en} with 10th lord ${BODY_LABELS[d10TenthLord].en}; Jaimini Amatyakaraka is ${BODY_LABELS[amatyakaraka].en}.`,
  ];

  // Wealth & Relationship summary
  const presentAuspiciousYogas = yogas.yogas.filter(
    (y) => y.polarity === 'auspicious' && y.status === 'present'
  );
  const jupShad = shadbalaById.jupiter;
  const secondHouse = classicalById[secondLord].houseFromLagna;
  const eleventhHouse = classicalById[eleventhLord].houseFromLagna;
  const seventhHouse = classicalById[seventhLord].houseFromLagna;

  const mangalikaOr =
    yogas.mangalika.netStatus === 'none'
      ? 'କୁଣ୍ଡଳୀରେ ମାଙ୍ଗଳିକ ଦୋଷ ନାହିଁ।'
      : yogas.mangalika.netStatus === 'cancelled'
        ? 'ମଙ୍ଗଳଙ୍କ ସ୍ଥିତି ଯୋଗୁଁ ମାଙ୍ଗଳିକ ଦୋଷ ଭଙ୍ଗ (Parihara) ହୋଇଛି।'
        : 'ମାଙ୍ଗଳିକ ପ୍ରଭାବ ରହିଛି — ବିବାହ ପୂର୍ବରୁ ଗୁଣ ଓ ମଙ୍ଗଳ ମେଳକ ପରୀକ୍ଷା ଶ୍ରେୟସ୍କର।';
  const mangalikaEn =
    yogas.mangalika.netStatus === 'none'
      ? 'No Mangalika Dosha is active.'
      : yogas.mangalika.netStatus === 'cancelled'
        ? 'Mangalika condition receives classical cancellation (Parihara).'
        : 'Mangalika Dosha is active — compare bride/groom horoscopes before marriage.';

  const wealthRelationshipOr: string[] = [
    `ଧନାଧିପତି ${BODY_LABELS[secondLord].or} (${secondHouse}ମ ଭାବ) ଓ ଲାଭାଧିପତି ${BODY_LABELS[eleventhLord].or} (${eleventhHouse}ମ ଭାବ) ଏବଂ ଗୁରୁ (ଷଡ଼ବଳ ${jupShad.ratio.toFixed(2)}) ସଞ୍ଚୟ ଓ ଆୟ ପ୍ରବାହକୁ ଦର୍ଶାନ୍ତି।`,
    `ସପ୍ତମାଧିପତି ${BODY_LABELS[seventhLord].or} (${seventhHouse}ମ ଭାବ) ଓ ନବାଂଶ (D-9) ଲଗ୍ନ ${RASHIS[d9LagnaSign].or} (ସପ୍ତମାଧିପତି ${BODY_LABELS[d9SeventhLord].or}) ଦାମ୍ପତ୍ୟ ଓ ସହଭାଗିତାର ମୂଳ ଆଧାର।`,
    `${mangalikaOr} (${presentAuspiciousYogas.length}ଟି ପୂର୍ଣ୍ଣ ଶୁଭ ଯୋଗ ସକ୍ରିୟ।)`,
  ];

  const wealthRelationshipEn: string[] = [
    `2nd lord ${BODY_LABELS[secondLord].en} (House ${secondHouse}), 11th lord ${BODY_LABELS[eleventhLord].en} (House ${eleventhHouse}), and Jupiter (Shadbala ${jupShad.ratio.toFixed(2)}) govern savings and income growth.`,
    `7th lord ${BODY_LABELS[seventhLord].en} (House ${seventhHouse}) and Navamsa D-9 Lagna in ${RASHIS[d9LagnaSign].en} (7th lord ${BODY_LABELS[d9SeventhLord].en}) indicate partnership harmony.`,
    `${mangalikaEn} (${presentAuspiciousYogas.length} auspicious yogas are fully active.)`,
  ];

  // Health tendencies & current Dasha summary
  const weakClassical = strengths.shadbala
    .filter((s) => !s.strong)
    .sort((a, b) => a.ratio - b.ratio)
    .slice(0, 2);

  const healthCautionOr: string[] =
    weakClassical.length > 0
      ? [
          `ଷଡ଼ବଳ ଅନୁସାରେ ${weakClassical.map((w) => BODY_LABELS[w.id].or).join(' ଓ ')} ଅପେକ୍ଷାକୃତ ଦୁର୍ବଳ — ଏମାନଙ୍କ ସମ୍ବନ୍ଧୀୟ ${weakClassical.map((w) => HEALTH_REGION_BY_PLANET[w.id].or).join(' ଏବଂ ')} ପ୍ରତି ନିୟମିତ ସଚେତନତା ଉଚିତ।`,
          `ଏହି ଜ୍ୟୋତିଷ ସୂଚନା କେବଳ ପାରମ୍ପରିକ ପ୍ରକୃତି ଓ ସାବଧାନତା ପାଇଁ; କୌଣସି ଚିକିତ୍ସା ବିଷୟରେ ଡାକ୍ତରୀ ପରାମର୍ଶ ସର୍ବୋପରି।`,
        ]
      : [
          `ସମସ୍ତ ସପ୍ତଗ୍ରହଙ୍କ ଷଡ଼ବଳ ଉତ୍ତମ ସ୍ତରରେ ଅଛି — ନିୟମିତ ଦିନଚର୍ଯ୍ୟା, ଯୋଗାଭ୍ୟାସ ଓ ସାତ୍ତ୍ୱିକ ଆହାର ସ୍ୱାସ୍ଥ୍ୟ ରକ୍ଷାରେ ସହାୟକ ହେବ।`,
          `ଏହି ଜ୍ୟୋତିଷ ସୂଚନା କେବଳ ପାରମ୍ପରିକ ପ୍ରକୃତି ଓ ସାବଧାନତା ପାଇଁ; କୌଣସି ଚିକିତ୍ସା ବିଷୟରେ ଡାକ୍ତରୀ ପରାମର୍ଶ ସର୍ବୋପରି।`,
        ];

  const healthCautionEn: string[] =
    weakClassical.length > 0
      ? [
          `In Shadbala, ${weakClassical.map((w) => BODY_LABELS[w.id].en).join(' and ')} fall below required strength — maintain steady care around ${weakClassical.map((w) => HEALTH_REGION_BY_PLANET[w.id].en).join(', and ')}.`,
          `Astrological tendencies are traditional wellness indicators only and never replace medical care.`,
        ]
      : [
          `All seven classical planets meet Shadbala minimums — steady routine, balanced diet, and restful sleep preserve vitality.`,
          `Astrological tendencies are traditional wellness indicators only and never replace medical care.`,
        ];

  const mdLord = activeChain.md?.lordId ?? dasha.startingLord;
  const adLord = activeChain.ad?.lordId ?? dasha.startingLord;
  const mdAssess = grahaAssessments.find((a) => a.id === mdLord)!;
  const adAssess = grahaAssessments.find((a) => a.id === adLord)!;

  const dashaEndStr = activeChain.md
    ? formatDashaTimestamp(activeChain.md.endDate, chart.input.tzOffsetHours, 'none')
    : '—';
  const adEndStr = activeChain.ad
    ? formatDashaTimestamp(activeChain.ad.endDate, chart.input.tzOffsetHours, 'none')
    : '—';

  const dashaSummaryOr: string[] = [
    `ବର୍ତ୍ତମାନ ମହାଦଶା: ${mdAssess.remedy.nameOr} (ଶେଷ: ${dashaEndStr}) — ${mdAssess.housePlaced}ମ ଭାବରେ ସ୍ଥିତ, ଭୂମିକା: ${mdAssess.roleLabelOr}${
      mdAssess.ruledHouses.length > 0 ? ` (${formatHousesList(mdAssess.ruledHouses, true)} ଭାବର ଅଧିପତି)` : ''
    }।`,
    `ଅନ୍ତର୍ଦଶା: ${adAssess.remedy.nameOr} (ଶେଷ: ${adEndStr}) — ${adAssess.housePlaced}ମ ଭାବରେ ସ୍ଥିତ (${adAssess.dignityOr})। ଏହି ସମୟରେ ${mdAssess.remedy.deityOr} ଓ ${adAssess.remedy.deityOr}ଙ୍କ ଉପାସନା ବିଶେଷ ଫଳପ୍ରଦ ହେବ।`,
  ];

  const dashaSummaryEn: string[] = [
    `Active Mahadasha: ${mdAssess.remedy.nameEn} (until ${dashaEndStr}) — placed in House ${mdAssess.housePlaced} (${mdAssess.roleLabelEn}${
      mdAssess.ruledHouses.length > 0 ? `, rules Houses ${formatHousesList(mdAssess.ruledHouses, false)}` : ''
    }).`,
    `Active Antardasha: ${adAssess.remedy.nameEn} (until ${adEndStr}) — placed in House ${adAssess.housePlaced} (${adAssess.dignityEn}). Worship of ${mdAssess.remedy.deityEn} / ${adAssess.remedy.deityEn} harmonizes current results.`,
  ];

  return {
    lagnaRashi,
    lagnaLord,
    lagnaLordHouse,
    moonRashi,
    moonNakshatra,
    moonPada,
    tenthLord,
    tenthLordHouse,
    planetsInTenth,
    d10LagnaSign,
    d10TenthLord,
    d9LagnaSign,
    d9SeventhLord,
    atmakaraka,
    amatyakaraka,
    karakamshaSign,
    careerSectors,
    personalitySummaryOr,
    personalitySummaryEn,
    careerSummaryOr,
    careerSummaryEn,
    wealthRelationshipOr,
    wealthRelationshipEn,
    healthCautionOr,
    healthCautionEn,
    dashaSummaryOr,
    dashaSummaryEn,
    activeChain,
    dasha,
    strengths,
    yogas,
    grahaAssessments,
    primaryGemCandidates,
    pacificationPriorities,
  };
}
