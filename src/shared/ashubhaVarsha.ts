export type GrahaId =
  | 'ravi'
  | 'chandra'
  | 'mangala'
  | 'budha'
  | 'brihaspati'
  | 'shukra'
  | 'shani'
  | 'rahu'
  | 'ketu';

export interface GrahaMeta {
  id: GrahaId;
  odia: string;
  english: string;
  shortEn: string;
}

export const GRAHAS: Record<GrahaId, GrahaMeta> = {
  ravi: { id: 'ravi', odia: 'ର', english: 'Ravi', shortEn: 'Su' },
  chandra: { id: 'chandra', odia: 'ଚ', english: 'Chandra', shortEn: 'Mo' },
  mangala: { id: 'mangala', odia: 'ମ', english: 'Mangala', shortEn: 'Ma' },
  budha: { id: 'budha', odia: 'ବୁ', english: 'Budha', shortEn: 'Me' },
  brihaspati: { id: 'brihaspati', odia: 'ବୃ', english: 'Brihaspati', shortEn: 'Ju' },
  shukra: { id: 'shukra', odia: 'ଶୁ', english: 'Shukra', shortEn: 'Ve' },
  shani: { id: 'shani', odia: 'ଶ', english: 'Shani', shortEn: 'Sa' },
  rahu: { id: 'rahu', odia: 'ରା', english: 'Rahu', shortEn: 'Ra' },
  ketu: { id: 'ketu', odia: 'କେ', english: 'Ketu', shortEn: 'Ke' },
};

export interface NakshatraInfo {
  number: number;
  english: string;
  odia: string;
}

export const NAKSHATRAS: NakshatraInfo[] = [
  { number: 1, english: 'Ashwini', odia: 'ଅଶ୍ୱିନୀ' },
  { number: 2, english: 'Bharani', odia: 'ଦ୍ୱିଜା' },
  { number: 3, english: 'Krittika', odia: 'କୃତ୍ତିକା' },
  { number: 4, english: 'Rohini', odia: 'ରୋହିଣୀ' },
  { number: 5, english: 'Mrigashira', odia: 'ମୃଗଶିରା' },
  { number: 6, english: 'Ardra', odia: 'ଆର୍ଦ୍ରା' },
  { number: 7, english: 'Punarvasu', odia: 'ପୁନର୍ବସୁ' },
  { number: 8, english: 'Pushya', odia: 'ପୁଷ୍ୟା' },
  { number: 9, english: 'Ashlesha', odia: 'ଅଶ୍ଳେଷା' },
  { number: 10, english: 'Magha', odia: 'ମଘା' },
  { number: 11, english: 'Purva Phalguni', odia: 'ପୂର୍ବାଫାଲ୍‌ଗୁନୀ' },
  { number: 12, english: 'Uttara Phalguni', odia: 'ଉତ୍ତରାଫାଲ୍‌ଗୁନୀ' },
  { number: 13, english: 'Hasta', odia: 'ହସ୍ତା' },
  { number: 14, english: 'Chitra', odia: 'ଚିତ୍ରା' },
  { number: 15, english: 'Swati', odia: 'ସ୍ୱାତୀ' },
  { number: 16, english: 'Vishakha', odia: 'ବିଶାଖା' },
  { number: 17, english: 'Anuradha', odia: 'ଅନୁରାଧା' },
  { number: 18, english: 'Jyeshtha', odia: 'ଜ୍ୟେଷ୍ଠା' },
  { number: 19, english: 'Mula', odia: 'ମୂଳା' },
  { number: 20, english: 'Purva Ashadha', odia: 'ପୂର୍ବାଷାଢ଼ା' },
  { number: 21, english: 'Uttara Ashadha', odia: 'ଉତ୍ତରାଷାଢ଼ା' },
  { number: 22, english: 'Shravana', odia: 'ଶ୍ରବଣା' },
  { number: 23, english: 'Dhanishta', odia: 'ଧନିଷ୍ଠା' },
  { number: 24, english: 'Shatabhisha', odia: 'ଶତଭିଷା' },
  { number: 25, english: 'Purva Bhadrapada', odia: 'ପୂର୍ବଭାଦ୍ରପଦ' },
  { number: 26, english: 'Uttara Bhadrapada', odia: 'ଉତ୍ତରଭାଦ୍ରପଦ' },
  { number: 27, english: 'Revati', odia: 'ରେବତୀ' },
];

export interface ChakraColumn {
  graha: GrahaId;
  slots: (number | null)[];
}

export interface ChakraDefinition {
  id: 'ketu_pataki' | 'ketu_kundali' | 'guru_kundali';
  odiaName: string;
  englishName: string;
  columns: ChakraColumn[];
}

export const CHAKRAS: ChakraDefinition[] = [
  {
    id: 'ketu_pataki',
    odiaName: 'କେତୁ ପତାକୀ ଚକ୍ର',
    englishName: 'Ketu Pataki Chakra',
    columns: [
      { graha: 'ravi', slots: [3, 12, 21] },
      { graha: 'chandra', slots: [4, 13, 22] },
      { graha: 'mangala', slots: [5, 14, 23] },
      { graha: 'budha', slots: [6, 15, 24] },
      { graha: 'shani', slots: [7, 16, 25] },
      { graha: 'brihaspati', slots: [8, 17, 26] },
      { graha: 'rahu', slots: [9, 18, 27] },
      { graha: 'ketu', slots: [10, 19, 1] },
      { graha: 'shukra', slots: [11, 20, 2] },
    ],
  },
  {
    id: 'ketu_kundali',
    odiaName: 'କେତୁ କୁଣ୍ଡଳୀ ଚକ୍ର',
    englishName: 'Ketu Kundali Chakra',
    columns: [
      { graha: 'ravi', slots: [26, 27, 1] },
      { graha: 'ketu', slots: [2, null, null] },
      { graha: 'budha', slots: [3, 4, 5] },
      { graha: 'mangala', slots: [6, 7, 8] },
      { graha: 'ketu', slots: [9, null, null] },
      { graha: 'brihaspati', slots: [10, 11, 12] },
      { graha: 'chandra', slots: [13, 14, 15] },
      { graha: 'ketu', slots: [16, null, null] },
      { graha: 'shukra', slots: [17, 18, 19] },
      { graha: 'rahu', slots: [20, 21, null] },
      { graha: 'ketu', slots: [22, null, null] },
      { graha: 'shani', slots: [23, 24, 25] },
    ],
  },
  {
    id: 'guru_kundali',
    odiaName: 'ଗୁରୁ କୁଣ୍ଡଳୀ ଚକ୍ର',
    englishName: 'Guru Kundali Chakra',
    columns: [
      { graha: 'ravi', slots: [8, 17, 26] },
      { graha: 'mangala', slots: [9, 18, 27] },
      { graha: 'ketu', slots: [10, 19, 1] },
      { graha: 'chandra', slots: [11, 20, 2] },
      { graha: 'budha', slots: [12, 21, 3] },
      { graha: 'brihaspati', slots: [13, 22, 4] },
      { graha: 'shukra', slots: [14, 23, 5] },
      { graha: 'shani', slots: [15, 24, 6] },
      { graha: 'rahu', slots: [16, 25, 7] },
    ],
  },
];

export interface ChakraMatch {
  chakra: ChakraDefinition;
  columnIndex: number;
  startGraha: GrahaMeta;
  sequence36: GrahaMeta[];
}

export interface OutputChartBlock {
  tableIndex: number;
  title: string;
  topRangeLabel: string;
  bottomRangeLabel: string;
  topNumbers: number[];
  ketuPataki: GrahaMeta[];
  ketuKundali: GrahaMeta[];
  guruKundali: GrahaMeta[];
  bottomNumbers: number[];
}

export function computeChakraMatch(
  chakra: ChakraDefinition,
  nakshatra: number,
): ChakraMatch {
  const columnIndex = chakra.columns.findIndex((col) =>
    col.slots.includes(nakshatra),
  );
  const safeIndex = columnIndex >= 0 ? columnIndex : 0;
  const totalCols = chakra.columns.length;
  const sequence36: GrahaMeta[] = Array.from({ length: 36 }, (_, step) => {
    const col = chakra.columns[(safeIndex + step) % totalCols];
    return GRAHAS[col.graha];
  });

  return {
    chakra,
    columnIndex: safeIndex,
    startGraha: GRAHAS[chakra.columns[safeIndex].graha],
    sequence36,
  };
}

export function buildOutputCharts(nakshatra: number): {
  matches: ChakraMatch[];
  tables: OutputChartBlock[];
} {
  const matches = CHAKRAS.map((chakra) => computeChakraMatch(chakra, nakshatra));
  const [patakiMatch, kundaliMatch, guruMatch] = matches;

  const tables: OutputChartBlock[] = [0, 1, 2].map((tableIndex) => {
    const offset = tableIndex * 12;
    const topStart = offset + 1;
    const topEnd = offset + 12;
    const bottomStart = 36 + offset + 1;
    const bottomEnd = 36 + offset + 12;

    return {
      tableIndex,
      title: `Chart ${tableIndex + 1}`,
      topRangeLabel: `${topStart}–${topEnd}`,
      bottomRangeLabel: `${bottomStart}–${bottomEnd}`,
      topNumbers: Array.from({ length: 12 }, (_, col) => topStart + col),
      ketuPataki: patakiMatch.sequence36.slice(offset, offset + 12),
      ketuKundali: kundaliMatch.sequence36.slice(offset, offset + 12),
      guruKundali: guruMatch.sequence36.slice(offset, offset + 12),
      bottomNumbers: Array.from({ length: 12 }, (_, col) => bottomStart + col),
    };
  });

  return { matches, tables };
}
