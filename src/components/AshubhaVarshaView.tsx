import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Printer } from 'lucide-react';
import { localizeDigits, type ChartResponse } from '../shared/astronomy.ts';
import {
  GRAHAS,
  NAKSHATRAS,
  buildOutputCharts,
  type GrahaMeta,
} from '../shared/ashubhaVarsha.ts';
import type { Language } from '../shared/i18n.ts';

interface AshubhaVarshaViewProps {
  chart: ChartResponse | null;
  lang: Language;
  useOdiaDigits: boolean;
}

const GRAHA_LIST = Object.values(GRAHAS);

const ODIA_FULL_GRAHA: Record<GrahaMeta['id'], string> = {
  ravi: 'ରବି',
  chandra: 'ଚନ୍ଦ୍ର',
  mangala: 'ମଙ୍ଗଳ',
  budha: 'ବୁଧ',
  brihaspati: 'ବୃହସ୍ପତି (ଗୁରୁ)',
  shukra: 'ଶୁକ୍ର',
  shani: 'ଶନି',
  rahu: 'ରାହୁ',
  ketu: 'କେତୁ',
};

function getChartMoonNakshatra1Based(chart: ChartResponse | null): number | null {
  if (!chart) return null;
  const moon = chart.bodies.find((b) => b.id === 'moon');
  if (!moon || !Number.isFinite(moon.siderealLon)) return null;
  const idx = Math.floor(((moon.siderealLon % 360) + 360) % 360 / (360 / 27)) % 27;
  return idx + 1;
}

export function AshubhaVarshaView({
  chart,
  lang,
  useOdiaDigits,
}: AshubhaVarshaViewProps) {
  const or = lang === 'or';
  const d = (val: string | number) => localizeDigits(val, useOdiaDigits);

  const chartNak = getChartMoonNakshatra1Based(chart);
  const [selectedNak, setSelectedNak] = useState<number>(() => chartNak ?? 1);
  const [highlightAge, setHighlightAge] = useState<string>('');
  const [showMatchesOnly, setShowMatchesOnly] = useState<boolean>(false);
  const [showBaseChakras, setShowBaseChakras] = useState<boolean>(false);

  const parsedAge = useMemo(() => {
    const n = Number(highlightAge.trim());
    if (!Number.isInteger(n) || n < 1 || n > 72) return null;
    return n;
  }, [highlightAge]);

  const { matches, tables } = useMemo(
    () => buildOutputCharts(selectedNak),
    [selectedNak]
  );

  const activeNakInfo = NAKSHATRAS.find((n) => n.number === selectedNak) ?? NAKSHATRAS[0];

  const renderGrahaCell = (g: GrahaMeta, colMatchCount: number, isAgeCol: boolean) => {
    const title = or
      ? `${ODIA_FULL_GRAHA[g.id]} (${g.english})`
      : `${g.english} (${ODIA_FULL_GRAHA[g.id]})`;
    const isTriple = colMatchCount === 3;
    const isDouble = colMatchCount === 2;
    const tone = isTriple
      ? 'bg-red-50 text-red-800 font-bold'
      : isDouble && showMatchesOnly
        ? 'bg-amber-50/80 text-amber-900 font-semibold'
        : isAgeCol
          ? 'bg-orange-50/75 text-slate-900 font-semibold'
          : 'bg-white text-slate-900 font-medium';
    return (
      <td
        title={title}
        className={`py-2 px-1.5 text-center border border-slate-200 text-sm whitespace-nowrap ${tone}`}
      >
        {or ? g.odia : g.shortEn}
      </td>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            {or
              ? 'କେତୁ ପତାକୀ · କେତୁ କୁଣ୍ଡଳୀ · ଗୁରୁ କୁଣ୍ଡଳୀ ଚକ୍ର'
              : 'Ketu Pataki · Ketu Kundali · Guru Kundali Chakras'}
          </p>
          <h1 className="mt-1.5 text-[clamp(1.5rem,2.6vw,2.1rem)] font-bold leading-tight text-slate-900 font-display-odia">
            {or ? 'ନକ୍ଷତ୍ର ଅନୁସାରେ ଅଶୁଭ ବର୍ଷ' : 'Inauspicious Years by Nakshatra'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            {or
              ? 'ଜନ୍ମ ନକ୍ଷତ୍ର ବାଛିଲେ ତିନୋଟି ଚକ୍ର ଆଧାରରେ ୧ ରୁ ୭୨ ବର୍ଷ ପର୍ଯ୍ୟନ୍ତ ଗ୍ରହ କ୍ରମ ୩ଟି ସାରଣୀରେ ଦେଖାଯିବ।'
              : 'Select a birth Nakshatra to generate the 3 stacked year-by-graha charts covering years 1 to 72.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="no-print px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{or ? 'ପ୍ରିଣ୍ଟ କରନ୍ତୁ' : 'Print'}</span>
        </button>
      </section>

      {/* Selector & Quick Options */}
      <section className="no-print bg-white border border-slate-200 rounded-md p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          {/* Birth Nakshatra Dropdown */}
          <div className="space-y-1.5">
            <label
              htmlFor="ashubha-nakshatra"
              className="block text-xs font-semibold text-slate-700 font-display-odia"
            >
              {or ? 'ଜନ୍ମ ନକ୍ଷତ୍ର ବାଛନ୍ତୁ' : 'Birth Nakshatra'}
            </label>
            <select
              id="ashubha-nakshatra"
              value={selectedNak}
              onChange={(e) => setSelectedNak(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C2410C]"
            >
              {NAKSHATRAS.map((n) => (
                <option key={n.number} value={n.number}>
                  {or
                    ? `${d(n.number)}. ${n.odia} (${n.english})`
                    : `${n.number}. ${n.english} (${n.odia})`}
                </option>
              ))}
            </select>
          </div>

          {/* Optional Year/Age Highlighter */}
          <div className="space-y-1.5">
            <label
              htmlFor="ashubha-age"
              className="block text-xs font-semibold text-slate-700 font-display-odia"
            >
              {or ? 'ବର୍ଷ/ବୟସ ଚିହ୍ନଟ (ଇଚ୍ଛାଧୀନ)' : 'Highlight Year (Optional)'}
            </label>
            <input
              id="ashubha-age"
              type="number"
              min={1}
              max={72}
              inputMode="numeric"
              value={highlightAge}
              onChange={(e) => setHighlightAge(e.target.value)}
              placeholder={or ? '୧–୭୨' : '1–72'}
              className="w-full px-3 py-2 text-sm font-data tabular-nums bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C2410C]"
            />
          </div>

          {/* Matching-Graha Highlight Toggle */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700 font-display-odia">
              {or ? 'ସମାନ ଗ୍ରହ ସୂଚନା' : 'Highlight Repeat Grahas'}
            </span>
            <button
              type="button"
              onClick={() => setShowMatchesOnly((v) => !v)}
              className={`w-full px-3 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                showMatchesOnly
                  ? 'bg-[#C2410C] text-white border-[#C2410C]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {showMatchesOnly
                ? or ? '୨+ ସମାନ ଗ୍ରହ ଚିହ୍ନଟ ଚାଲୁ' : '2+ Matches Highlighted'
                : or ? 'ସମାନ ଗ୍ରହ ଚିହ୍ନଟ କରନ୍ତୁ' : 'Highlight 2+ Matches'}
            </button>
          </div>

          {/* Sync from Active Lagna Chart */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700 font-display-odia">
              {or ? 'ଲଗ୍ନ ଚକ୍ରରୁ ନିଅନ୍ତୁ' : 'From Lagna Chart'}
            </span>
            <button
              type="button"
              disabled={chartNak === null}
              onClick={() => {
                if (chartNak !== null) setSelectedNak(chartNak);
              }}
              className="w-full px-3 py-2 text-xs font-semibold text-[#C2410C] bg-white border border-orange-200 hover:bg-orange-50/70 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>
                {chartNak !== null
                  ? or
                    ? `${NAKSHATRAS[chartNak - 1].odia} (${d(chartNak)}) ନିଅନ୍ତୁ`
                    : `Use ${NAKSHATRAS[chartNak - 1].english}`
                  : or ? 'ପ୍ରଥମେ ଚକ୍ର ତିଆରି କରନ୍ତୁ' : 'Generate chart first'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Matched Starting Graha Strip (3 Chakras) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
        {matches.map((m) => (
          <div key={m.chakra.id} className="bg-white p-4">
            <div className="text-xs text-slate-500 font-display-odia">
              {or ? m.chakra.odiaName : m.chakra.englishName}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-bold text-[#C2410C] font-display-odia">
                {or ? ODIA_FULL_GRAHA[m.startGraha.id] : m.startGraha.english}
              </span>
              <span className="text-xs text-slate-500 font-data tabular-nums">
                ({or ? m.startGraha.odia : m.startGraha.shortEn}) ·{' '}
                {or ? `ସ୍ତମ୍ଭ ${d(m.columnIndex + 1)}` : `Col ${m.columnIndex + 1}`}
              </span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {or ? activeNakInfo.odia : activeNakInfo.english} ({d(activeNakInfo.number)})
            </div>
          </div>
        ))}
      </section>

      {/* Three Stacked Output Charts (Years 1–72) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <h2 className="text-base font-semibold text-slate-900 font-display-odia">
            {or
              ? `${activeNakInfo.odia} (${d(activeNakInfo.number)}) — ବର୍ଷ ଅନୁସାରେ ଗ୍ରହ ଚକ୍ର`
              : `${activeNakInfo.english} (${activeNakInfo.number}) — Year-by-Graha Charts`}
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
            <span className="text-red-700 font-medium">
              {or ? 'ଲାଲ: ୩ଟି ଯାକ ସମାନ ଗ୍ରହ' : 'Red: All 3 match'}
            </span>
            {showMatchesOnly && (
              <span className="text-amber-800 font-medium">
                {or ? 'ହଳଦିଆ: ୨ଟି ସମାନ ଗ୍ରହ' : 'Amber: 2 match'}
              </span>
            )}
            {parsedAge !== null && (
              <span className="text-[#C2410C] font-semibold font-data tabular-nums">
                {or ? `ଚିହ୍ନିତ ବର୍ଷ: ${d(parsedAge)}` : `Selected Year: ${parsedAge}`}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-5">
          {tables.map((block) => (
            <div
              key={block.tableIndex}
              className="bg-white border border-slate-200 rounded-md overflow-hidden"
            >
              <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 font-display-odia">
                  {or
                    ? `ଚକ୍ର ${d(block.tableIndex + 1)}`
                    : block.title}
                </h3>
                <span className="text-xs font-data tabular-nums text-slate-600">
                  {or
                    ? `ଉପର ବର୍ଷ: ${d(block.topRangeLabel)} · ତଳ ବର୍ଷ: ${d(block.bottomRangeLabel)}`
                    : `Top: ${block.topRangeLabel} · Bottom: ${block.bottomRangeLabel}`}
                </span>
              </div>

              <div className="overflow-x-auto touch-scroll-x">
                <table className="w-full border-collapse text-xs">
                  <tbody>
                    {/* Top Year Numbers (1-12, 13-24, 25-36) */}
                    <tr className="bg-slate-50 text-slate-700">
                      <th className="py-2 px-3 text-left font-semibold border border-slate-200 whitespace-nowrap font-display-odia sticky left-0 bg-slate-50 z-10 min-w-[132px]">
                        {or ? 'ବର୍ଷ (ଉପର)' : 'Year (Top)'}
                      </th>
                      {block.topNumbers.map((yr) => {
                        const isAge = parsedAge === yr;
                        return (
                          <th
                            key={yr}
                            className={`py-2 px-1.5 text-center border border-slate-200 font-data tabular-nums min-w-[40px] ${
                              isAge
                                ? 'bg-[#C2410C] text-white font-bold'
                                : 'font-semibold'
                            }`}
                          >
                            {d(yr)}
                          </th>
                        );
                      })}
                    </tr>

                    {/* Row 1: Ketu Pataki */}
                    <tr>
                      <th className="py-2 px-3 text-left font-medium text-slate-700 border border-slate-200 whitespace-nowrap font-display-odia sticky left-0 bg-white z-10">
                        {or ? 'କେତୁ ପତାକୀ' : 'Ketu Pataki'}
                      </th>
                      {block.ketuPataki.map((g, colIdx) => {
                        const a = block.ketuPataki[colIdx].id;
                        const b = block.ketuKundali[colIdx].id;
                        const c = block.guruKundali[colIdx].id;
                        const matchCount = a === b && b === c ? 3 : a === b || a === c || b === c ? 2 : 1;
                        const isAge =
                          parsedAge === block.topNumbers[colIdx] ||
                          parsedAge === block.bottomNumbers[colIdx];
                        return (
                          <FragmentCell key={colIdx}>
                            {renderGrahaCell(g, matchCount, isAge)}
                          </FragmentCell>
                        );
                      })}
                    </tr>

                    {/* Row 2: Ketu Kundali */}
                    <tr>
                      <th className="py-2 px-3 text-left font-medium text-slate-700 border border-slate-200 whitespace-nowrap font-display-odia sticky left-0 bg-white z-10">
                        {or ? 'କେତୁ କୁଣ୍ଡଳୀ' : 'Ketu Kundali'}
                      </th>
                      {block.ketuKundali.map((g, colIdx) => {
                        const a = block.ketuPataki[colIdx].id;
                        const b = block.ketuKundali[colIdx].id;
                        const c = block.guruKundali[colIdx].id;
                        const matchCount = a === b && b === c ? 3 : a === b || a === c || b === c ? 2 : 1;
                        const isAge =
                          parsedAge === block.topNumbers[colIdx] ||
                          parsedAge === block.bottomNumbers[colIdx];
                        return (
                          <FragmentCell key={colIdx}>
                            {renderGrahaCell(g, matchCount, isAge)}
                          </FragmentCell>
                        );
                      })}
                    </tr>

                    {/* Row 3: Guru Kundali */}
                    <tr>
                      <th className="py-2 px-3 text-left font-medium text-slate-700 border border-slate-200 whitespace-nowrap font-display-odia sticky left-0 bg-white z-10">
                        {or ? 'ଗୁରୁ କୁଣ୍ଡଳୀ' : 'Guru Kundali'}
                      </th>
                      {block.guruKundali.map((g, colIdx) => {
                        const a = block.ketuPataki[colIdx].id;
                        const b = block.ketuKundali[colIdx].id;
                        const c = block.guruKundali[colIdx].id;
                        const matchCount = a === b && b === c ? 3 : a === b || a === c || b === c ? 2 : 1;
                        const isAge =
                          parsedAge === block.topNumbers[colIdx] ||
                          parsedAge === block.bottomNumbers[colIdx];
                        return (
                          <FragmentCell key={colIdx}>
                            {renderGrahaCell(g, matchCount, isAge)}
                          </FragmentCell>
                        );
                      })}
                    </tr>

                    {/* Bottom Year Numbers (37-48, 49-60, 61-72) */}
                    <tr className="bg-slate-50 text-slate-700">
                      <th className="py-2 px-3 text-left font-semibold border border-slate-200 whitespace-nowrap font-display-odia sticky left-0 bg-slate-50 z-10">
                        {or ? 'ବର୍ଷ (ତଳ)' : 'Year (Bottom)'}
                      </th>
                      {block.bottomNumbers.map((yr) => {
                        const isAge = parsedAge === yr;
                        return (
                          <th
                            key={yr}
                            className={`py-2 px-1.5 text-center border border-slate-200 font-data tabular-nums min-w-[40px] ${
                              isAge
                                ? 'bg-[#C2410C] text-white font-bold'
                                : 'font-semibold'
                            }`}
                          >
                            {d(yr)}
                          </th>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>

        {/* Graha Abbreviation Legend */}
        <p className="text-xs text-slate-600 leading-relaxed">
          <span className="font-semibold text-slate-800 mr-1.5">
            {or ? 'ଗ୍ରହ ସଙ୍କେତ:' : 'Graha Key:'}
          </span>
          {GRAHA_LIST.map((g, idx) => (
            <span key={g.id}>
              {idx > 0 && <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>}
              <span className="font-semibold text-slate-800">
                {or ? g.odia : g.shortEn}
              </span>
              {' = '}
              {or ? ODIA_FULL_GRAHA[g.id] : g.english}
            </span>
          ))}
        </p>
      </section>

      {/* Collapsible Reference: The 3 Base Chakra Lookup Tables */}
      <section className="no-print bg-white border border-slate-200 rounded-md overflow-hidden">
        <button
          type="button"
          aria-expanded={showBaseChakras}
          onClick={() => setShowBaseChakras((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-slate-50/70 hover:bg-slate-100/70 transition-colors cursor-pointer text-left"
        >
          <span className="text-sm font-semibold text-slate-900 font-display-odia">
            {or
              ? 'ମୂଳ ତିନୋଟି ଚକ୍ର ସାରଣୀ (ଯାଞ୍ଚ ପାଇଁ)'
              : 'Reference: Base Pataki & Kundali Chakra Tables'}
          </span>
          {showBaseChakras ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          )}
        </button>

        {showBaseChakras && (
          <div className="divide-y divide-slate-200">
            {matches.map((m) => (
              <div key={m.chakra.id} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-900 font-display-odia">
                    {or ? m.chakra.odiaName : m.chakra.englishName}
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    {or ? 'ଆରମ୍ଭ ଗ୍ରହ:' : 'Starts from:'}{' '}
                    <span className="font-semibold text-[#C2410C]">
                      {or ? ODIA_FULL_GRAHA[m.startGraha.id] : m.startGraha.english}
                    </span>
                  </span>
                </div>
                <div className="overflow-x-auto touch-scroll-x">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr>
                        {m.chakra.columns.map((col, idx) => {
                          const isMatch = idx === m.columnIndex;
                          const g = GRAHAS[col.graha];
                          return (
                            <th
                              key={idx}
                              title={or ? ODIA_FULL_GRAHA[g.id] : g.english}
                              className={`py-1.5 px-2 text-center border border-slate-200 whitespace-nowrap font-display-odia ${
                                isMatch
                                  ? 'bg-[#C2410C] text-white font-bold'
                                  : 'bg-slate-50 text-slate-800 font-semibold'
                              }`}
                            >
                              {or ? g.odia : g.shortEn}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {[0, 1, 2].map((rowIdx) => (
                        <tr key={rowIdx}>
                          {m.chakra.columns.map((col, colIdx) => {
                            const val = col.slots[rowIdx];
                            const isSelectedSlot = val === selectedNak;
                            const isMatchCol = colIdx === m.columnIndex;
                            return (
                              <td
                                key={colIdx}
                                className={`py-1.5 px-2 text-center border border-slate-200 font-data tabular-nums ${
                                  isSelectedSlot
                                    ? 'bg-orange-100 text-[#9A3412] font-bold'
                                    : isMatchCol
                                      ? 'bg-orange-50/50 text-slate-900 font-medium'
                                      : 'bg-white text-slate-600'
                                }`}
                              >
                                {val !== null ? d(val) : '—'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function FragmentCell({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
