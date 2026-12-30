import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, Loader2, AlertTriangle, XCircle } from 'lucide-react';
import {
  localizeDigits,
  type ChartResponse,
  type NodeDisplayMode,
} from '../shared/astronomy.ts';
import { BODY_LABELS, NAKSHATRAS, RASHIS, type Language } from '../shared/i18n.ts';
import {
  computeGuidanceReport,
  NAVAGRAHA_REMEDIES,
  type GuidanceReport,
  type PersonalizedGrahaAssessment,
} from '../shared/guidanceAndRemedies.ts';
import {
  computeDailyTransitAlignment,
  computePersonalVastuAndLuck,
  getPlanetLabel,
  NAKSHATRA_PADA_AKSHARAS,
  type DailyTransitAlignment,
} from '../shared/namakaranaAndVastu.ts';
import { formatDashaTimestamp } from '../shared/vimshottari.ts';
import { EmptyChartState } from './EmptyChartState.tsx';

interface Props {
  chart: ChartResponse | null;
  lang: Language;
  useOdiaDigits: boolean;
  nodeMode: NodeDisplayMode;
  onGoToWorkbench?: () => void;
  onGenerateNow?: () => void;
}

type SectionFilter =
  | 'all'
  | 'life_career'
  | 'personal_remedies'
  | 'namakarana_vastu'
  | 'navagraha_table';

function getTodayIstDateStr(): string {
  const istMs = Date.now() + 5.5 * 3600 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

export function GuidanceAndRemediesView({
  chart,
  lang,
  useOdiaDigits,
  nodeMode,
  onGoToWorkbench,
  onGenerateNow,
}: Props) {
  const [report, setReport] = useState<GuidanceReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<SectionFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [targetDate, setTargetDate] = useState<string>(() => getTodayIstDateStr());
  const [dailyAlignment, setDailyAlignment] = useState<DailyTransitAlignment | null>(null);
  const [alignmentLoading, setAlignmentLoading] = useState(false);
  const [selectedNakIdx, setSelectedNakIdx] = useState<number>(0);

  const or = lang === 'or';
  const d = (v: string | number) => localizeDigits(v, useOdiaDigits);

  const vastuLuck = useMemo(
    () => (chart ? computePersonalVastuAndLuck(chart) : null),
    [chart]
  );

  useEffect(() => {
    if (vastuLuck) {
      setSelectedNakIdx(vastuLuck.birthNakIndex);
    }
  }, [vastuLuck]);

  useEffect(() => {
    if (!chart) return;
    let alive = true;
    setLoading(true);
    computeGuidanceReport(chart, nodeMode)
      .then((res) => {
        if (alive) setReport(res);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [chart, nodeMode]);

  useEffect(() => {
    if (!chart || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return;
    let alive = true;
    setAlignmentLoading(true);
    computeDailyTransitAlignment(chart, targetDate)
      .then((res) => {
        if (alive) setDailyAlignment(res);
      })
      .finally(() => {
        if (alive) setAlignmentLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [chart, targetDate]);

  const handleCopyMantra = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  if (!chart) {
    return (
      <EmptyChartState
        lang={lang}
        titleOr="ଜୀବନ, କର୍ମ ଫଳାଫଳ ଓ ନବଗ୍ରହ ଉପାୟ"
        titleEn="Unlock Personalized Guidance & Remedies"
        descOr="ବ୍ୟକ୍ତିଗତ କର୍ମ-ଜୀବନ ବିଶ୍ଳେଷଣ, ଶୁଭ ରତ୍ନ, ବୀଜମନ୍ତ୍ର, ଦୈନିକ ତାରାବଳ ଏବଂ ବାସ୍ତୁ ଦିଗ ଦେଖିବା ପାଇଁ ପ୍ରଥମେ ଜାତକ ଗଣନା କରନ୍ତୁ।"
        descEn="Generate a chart first to unlock personalized career guidance, gemstone/mantra remedies, daily Tarabala, Vastu directions, and Namakarana."
        onGenerateNow={onGenerateNow}
        onGoToWorkbench={onGoToWorkbench}
      />
    );
  }

  const showLife = filter === 'all' || filter === 'life_career';
  const showPersonal = filter === 'all' || filter === 'personal_remedies';
  const showNamakaranaVastu = filter === 'all' || filter === 'namakarana_vastu';
  const showTable = filter === 'all' || filter === 'navagraha_table';

  const verdictColor = (advice: PersonalizedGrahaAssessment['ratnaAdvice']) => {
    if (advice === 'recommended') return 'text-emerald-700';
    if (advice === 'avoid_gem_use_mantra') return 'text-rose-700';
    return 'text-amber-700';
  };

  const verdictShort = (advice: PersonalizedGrahaAssessment['ratnaAdvice']) => {
    if (advice === 'recommended') return or ? 'ଶୁଭ (ଧାରଣଯୋଗ୍ୟ)' : 'Suitable Gem';
    if (advice === 'avoid_gem_use_mantra')
      return or ? 'ରତ୍ନ ବର୍ଜ୍ୟ · ମନ୍ତ୍ର/ଦାନ' : 'Avoid Gem · Mantra/Dana';
    return or ? 'ପରାମର୍ଶ ସାପେକ୍ଷ' : 'Optional';
  };

  return (
    <div className="space-y-8">
      {/* Header + Section Filter */}
      <section className="border-b border-slate-200 pb-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {or
                ? 'ଲଗ୍ନ, ଦଶମାଂଶ (D-10), ନବାଂଶ (D-9), ଷଡ଼ବଳ ଓ ବିଂଶୋତ୍ତରୀ ଦଶା ଆଧାରିତ'
                : 'Based on Lagna, D-10 Dashamsa, D-9 Navamsa, Shadbala & Active Vimshottari Dasha'}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 font-display-odia">
              {or
                ? 'ଜୀବନ, କର୍ମ ଫଳାଫଳ ଓ ନବଗ୍ରହ ଉପାୟ'
                : 'Life & Career Guidance · Navagraha Remedies'}
            </h1>
          </div>
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
              <span>{or ? 'ବିଶ୍ଳେଷଣ ଚାଲିଛି...' : 'Analyzing chart...'}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
          {(
            [
              { id: 'all', or: 'ସମ୍ପୂର୍ଣ୍ଣ ବିବରଣୀ', en: 'All Sections' },
              { id: 'life_career', or: 'ଜୀବନ ଓ କର୍ମ ଫଳାଫଳ', en: 'Life & Career' },
              { id: 'personal_remedies', or: 'ବ୍ୟକ୍ତିଗତ ଉପାୟ', en: 'Personal Remedies' },
              { id: 'namakarana_vastu', or: 'ନାମକରଣ, ତାରାବଳ ଓ ବାସ୍ତୁ', en: 'Namakarana, Tarabala & Vastu' },
              { id: 'navagraha_table', or: 'ନବଗ୍ରହ ମନ୍ତ୍ର ଓ ରତ୍ନ', en: 'All 9 Graha Table' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {or ? tab.or : tab.en}
            </button>
          ))}
        </div>
      </section>

      {/* Top Chart Foundation Strip */}
      {report && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
          <div className="bg-white p-4">
            <div className="text-[11px] text-slate-500">
              {or ? 'ଲଗ୍ନ ଓ ଲଗ୍ନାଧିପତି' : 'Lagna & Lagna Lord'}
            </div>
            <div className="mt-1 text-base font-bold text-slate-900 font-display-odia">
              {or ? RASHIS[report.lagnaRashi].or : RASHIS[report.lagnaRashi].en}
            </div>
            <div className="mt-0.5 text-xs text-slate-600">
              {or ? BODY_LABELS[report.lagnaLord].or : BODY_LABELS[report.lagnaLord].en}{' '}
              <span aria-hidden="true">·</span>{' '}
              {or ? `ଭାବ ${d(report.lagnaLordHouse)}` : `House ${report.lagnaLordHouse}`}
            </div>
          </div>

          <div className="bg-white p-4">
            <div className="text-[11px] text-slate-500">
              {or ? 'କର୍ମ (ଦଶମ) ଓ D-10 ଲଗ୍ନ' : '10th Lord & D-10 Dashamsa'}
            </div>
            <div className="mt-1 text-base font-bold text-slate-900 font-display-odia">
              {or ? BODY_LABELS[report.tenthLord].or : BODY_LABELS[report.tenthLord].en}{' '}
              <span className="text-xs font-normal text-slate-500">
                ({or ? `ଭାବ ${d(report.tenthLordHouse)}` : `H${report.tenthLordHouse}`})
              </span>
            </div>
            <div className="mt-0.5 text-xs text-slate-600">
              {or ? 'D-10 ଲଗ୍ନ: ' : 'D-10 Lagna: '}
              {or ? RASHIS[report.d10LagnaSign].or : RASHIS[report.d10LagnaSign].en}
            </div>
          </div>

          <div className="bg-white p-4">
            <div className="text-[11px] text-slate-500">
              {or ? 'ଜୈମିନୀ କାରକ (AK / AmK)' : 'Jaimini AK / Amatyakaraka'}
            </div>
            <div className="mt-1 text-base font-bold text-slate-900 font-display-odia">
              {or ? BODY_LABELS[report.atmakaraka].or : BODY_LABELS[report.atmakaraka].en}{' '}
              <span aria-hidden="true">/</span>{' '}
              {or ? BODY_LABELS[report.amatyakaraka].or : BODY_LABELS[report.amatyakaraka].en}
            </div>
            <div className="mt-0.5 text-xs text-slate-600">
              {or ? 'କାରକାଂଶ: ' : 'Karakamsha: '}
              {or ? RASHIS[report.karakamshaSign].or : RASHIS[report.karakamshaSign].en}
            </div>
          </div>

          <div className="bg-white p-4">
            <div className="text-[11px] text-slate-500">
              {or ? 'ବର୍ତ୍ତମାନ ମହାଦଶା / ଅନ୍ତର୍ଦଶା' : 'Active Mahadasha / Antardasha'}
            </div>
            <div className="mt-1 text-base font-bold text-[#C2410C] font-display-odia">
              {report.activeChain.md
                ? or
                  ? NAVAGRAHA_REMEDIES[report.activeChain.md.lordId].nameOr
                  : NAVAGRAHA_REMEDIES[report.activeChain.md.lordId].nameEn
                : '—'}{' '}
              <span aria-hidden="true">/</span>{' '}
              {report.activeChain.ad
                ? or
                  ? NAVAGRAHA_REMEDIES[report.activeChain.ad.lordId].nameOr
                  : NAVAGRAHA_REMEDIES[report.activeChain.ad.lordId].nameEn
                : '—'}
            </div>
            <div className="mt-0.5 text-[11px] font-data text-slate-500">
              {report.activeChain.ad
                ? `${or ? 'ଶେଷ:' : 'Until'} ${d(
                    formatDashaTimestamp(
                      report.activeChain.ad.endDate,
                      chart.input.tzOffsetHours,
                      'none'
                    )
                  )}`
                : '—'}
            </div>
          </div>
        </section>
      )}

      {/* Section 1: Life & Career Guidance */}
      {report && showLife && (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 font-display-odia">
              {or ? 'ବ୍ୟକ୍ତିତ୍ୱ, କର୍ମ ଓ ଜୀବନ ବିଶ୍ଳେଷଣ' : 'Personality, Career & Life Reading'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {or
                ? 'ପାରମ୍ପରିକ ପାରାଶରୀ ଓ ଜୈମିନୀ ସୂତ୍ର ଅନୁସାରେ ଏହି ଜାତକର ପ୍ରବୃତ୍ତି, ବୃତ୍ତି ଓ ଦଶା ସାରାଂଶ।'
                : 'Classical Parashari & Jaimini synthesis based strictly on planetary placements, strengths, and divisional charts.'}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* 1. Personality & Dharma */}
            <article className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 font-display-odia border-b border-slate-100 pb-2">
                {or ? '୦୧. ସ୍ୱଭାବ, ମାନସିକତା ଓ ଜୀବନଧାରା' : '01. Personality, Mind & Life Path'}
              </h3>
              <ul className="space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                {(or ? report.personalitySummaryOr : report.personalitySummaryEn).map(
                  (line, i) => (
                    <li key={i}>{d(line)}</li>
                  )
                )}
              </ul>
            </article>

            {/* 2. Career & Vocation */}
            <article className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 font-display-odia border-b border-slate-100 pb-2">
                {or ? '୦୨. କର୍ମ, ବୃତ୍ତି ଓ ଆଜୀବିକା (D-1 · D-10)' : '02. Career, Profession & Status (D-1 · D-10)'}
              </h3>
              <ul className="space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                {(or ? report.careerSummaryOr : report.careerSummaryEn).map((line, i) => (
                  <li key={i}>{d(line)}</li>
                ))}
              </ul>
              <div className="border-t border-slate-100 pt-2.5 text-xs">
                <div className="font-semibold text-slate-800 mb-1">
                  {or ? 'ଅନୁକୂଳ କର୍ମକ୍ଷେତ୍ର:' : 'Aligned Career Domains:'}
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {report.careerSectors
                    .map((s) => (or ? s.or : s.en))
                    .join(' · ')}
                </p>
              </div>
            </article>

            {/* 3. Wealth, Family & Relationships */}
            <article className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 font-display-odia border-b border-slate-100 pb-2">
                {or ? '୦୩. ଧନ, ପରିବାର ଓ ଦାମ୍ପତ୍ୟ (D-9)' : '03. Wealth, Family & Partnerships (D-9)'}
              </h3>
              <ul className="space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                {(or ? report.wealthRelationshipOr : report.wealthRelationshipEn).map(
                  (line, i) => (
                    <li key={i}>{d(line)}</li>
                  )
                )}
              </ul>
            </article>

            {/* 4. Health & Active Dasha */}
            <article className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 font-display-odia border-b border-slate-100 pb-2">
                {or ? '୦୪. ବର୍ତ୍ତମାନ ଦଶା ଫଳ ଓ ସ୍ୱାସ୍ଥ୍ୟ ସତର୍କତା' : '04. Active Dasha Period & Vitality'}
              </h3>
              <ul className="space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                {(or ? report.dashaSummaryOr : report.dashaSummaryEn).map((line, i) => (
                  <li key={i}>{d(line)}</li>
                ))}
                {(or ? report.healthCautionOr : report.healthCautionEn).map((line, i) => (
                  <li key={`h-${i}`} className="text-slate-600">
                    {d(line)}
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </section>
      )}

      {/* Section 2: Personalized Gemstone & Mantra Priorities */}
      {report && showPersonal && (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 font-display-odia">
              {or ? 'ଏହି ଜାତକ ପାଇଁ ଶୁଭ ରତ୍ନ ଓ ଶାନ୍ତି ଉପାୟ' : 'Personalized Gemstone & Mantra Guidance'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {or
                ? 'ପାରାଶରୀ ନିୟମ: ରତ୍ନ କେବଳ ଶୁଭ ଲଗ୍ନ/ତ୍ରିକୋଣ/ଯୋଗକାରୀ ଗ୍ରହଙ୍କ ପାଇଁ ବିଚାରଯୋଗ୍ୟ; ମାରକ ବା ତ୍ରିକ (୬/୮/୧୨) ଅଧିପତିଙ୍କ ପାଇଁ ମନ୍ତ୍ର, ଦେବୋପାସନା ଓ ଦାନ ସର୍ବଦା ନିରାପଦ।'
                : 'Parashari rule: gemstones suit only benefic Lagna, 5th, 9th, or Yogakaraka lords; Bijamantra and Dana safely harmonize any afflicted or Dusthana lord.'}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Gemstones */}
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h3 className="text-sm font-semibold text-slate-900 font-display-odia">
                  {or ? 'ଅନୁକୂଳ ରତ୍ନ, ଉପରତ୍ନ ଓ ଧାତୁ' : 'Favorable Gemstones, Substitutes & Metals'}
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {report.primaryGemCandidates.map((item) => (
                  <div key={item.id} className="p-4 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 font-display-odia">
                        {or ? item.remedy.nameOr : item.remedy.nameEn}
                      </span>
                      <span className="text-[11px] font-medium text-emerald-700">
                        {or ? item.roleLabelOr : item.roleLabelEn}
                      </span>
                    </div>
                    <div className="text-slate-700">
                      <span className="font-semibold text-slate-900">
                        {or ? item.remedy.ratnaOr : item.remedy.ratnaEn}
                      </span>{' '}
                      <span className="text-slate-400">·</span>{' '}
                      <span>
                        {or ? 'ଉପରତ୍ନ: ' : 'Substitute: '}
                        {or ? item.remedy.uparatnaOr : item.remedy.uparatnaEn}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {or ? 'ଧାତୁ: ' : 'Metal: '}
                      {or ? item.remedy.dhatuOr : item.remedy.dhatuEn}{' '}
                      <span aria-hidden="true">·</span>{' '}
                      {or ? item.remedy.fingerOr : item.remedy.fingerEn}{' '}
                      <span aria-hidden="true">·</span>{' '}
                      {or ? item.remedy.varaOr : item.remedy.varaEn}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {or ? item.ratnaAdviceOr : item.ratnaAdviceEn}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mantra & Pacification Priorities */}
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h3 className="text-sm font-semibold text-slate-900 font-display-odia">
                  {or ? 'ମନ୍ତ୍ର, ଦେବୋପାସନା ଓ ଦାନ ପ୍ରାଥମିକତା' : 'Mantra, Deity & Charity Priorities'}
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {report.pacificationPriorities.map((item) => {
                  const mantraText = or
                    ? item.remedy.bijamantraOr
                    : item.remedy.bijamantraEn;
                  const reasonParts: string[] = [];
                  if (item.isActiveMahadasha)
                    reasonParts.push(or ? 'ବର୍ତ୍ତମାନ ମହାଦଶା' : 'Active Mahadasha');
                  if (item.isActiveAntardasha)
                    reasonParts.push(or ? 'ଅନ୍ତର୍ଦଶା' : 'Active Antardasha');
                  if (item.shadbalaRatio !== null && item.shadbalaRatio < 1)
                    reasonParts.push(
                      or
                        ? `ଷଡ଼ବଳ କମ୍ (${d(item.shadbalaRatio.toFixed(2))})`
                        : `Low Shadbala (${item.shadbalaRatio.toFixed(2)})`
                    );
                  if (item.dignityEn === 'Debilitated')
                    reasonParts.push(or ? 'ନୀଚ୍ଚସ୍ଥ' : 'Debilitated');

                  return (
                    <div key={item.id} className="p-4 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 font-display-odia">
                          {or ? item.remedy.nameOr : item.remedy.nameEn}
                        </span>
                        <span className="text-[11px] font-medium text-[#9A3412]">
                          {reasonParts.join(' · ') ||
                            (or ? item.roleLabelOr : item.roleLabelEn)}
                        </span>
                      </div>

                      <div className="bg-slate-50 border border-slate-200 rounded px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-slate-900 font-medium font-display-odia">
                          {mantraText}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyMantra(`prio-${item.id}`, mantraText)
                          }
                          aria-label={or ? 'ମନ୍ତ୍ର କପି କରନ୍ତୁ' : 'Copy mantra'}
                          className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer shrink-0"
                        >
                          {copiedId === `prio-${item.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <div className="text-[11px] text-slate-600 space-y-0.5">
                        <div>
                          <span className="font-semibold text-slate-800">
                            {or ? 'ଦେବତା: ' : 'Deity: '}
                          </span>
                          {or ? item.remedy.deityOr : item.remedy.deityEn}{' '}
                          <span className="text-slate-400">·</span>{' '}
                          <span className="font-data">
                            {or
                              ? `ଜପ ସଂଖ୍ୟା: ${d(item.remedy.japaCount.toLocaleString('en-IN'))}`
                              : `Japa: ${item.remedy.japaCount.toLocaleString('en-US')}`}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-slate-800">
                            {or ? 'ଦାନ ଓ ବାର: ' : 'Dana & Day: '}
                          </span>
                          {or ? item.remedy.danaOr : item.remedy.danaEn} ({or ? item.remedy.varaOr : item.remedy.varaEn})
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Section 2.5: Daily Tarabala/Chandrabala Checker, Personal Vastu & Lucky Profile, Namakarana 108 Aksharas */}
      {vastuLuck && showNamakaranaVastu && (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 font-display-odia">
              {or
                ? 'ଦୈନିକ ତାରାବଳ-ଚନ୍ଦ୍ରବଳ, ବ୍ୟକ୍ତିଗତ ବାସ୍ତୁ ଓ ନାମକରଣ ଅକ୍ଷର'
                : 'Daily Tarabala & Chandrabala · Personal Vastu · Namakarana Aksharas'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {or
                ? 'ଜନ୍ମ ନକ୍ଷତ୍ର ଓ ରାଶି ଆଧାରରେ ଯେକୌଣସି ତାରିଖର ତାରାବଳ/ଚନ୍ଦ୍ରବଳ, ଅନୁକୂଳ ଦିଗ, ଅଙ୍କଜ୍ୟୋତିଷ ସଂଖ୍ୟା ଓ ୧୦୮ ପାଦ ନାମକରଣ ଅକ୍ଷର।'
                : 'Check Tarabala, Chandrabala & Ghataka for any target date against the natal Moon, plus personalized Vastu directions, Mulanka/Bhagyanka, and all 108 Nakshatra Pada syllables.'}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Daily Tarabala, Chandrabala & Ghataka Transit Checker */}
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 font-display-odia">
                  {or ? 'ଦୈନିକ ତାରାବଳ, ଚନ୍ଦ୍ରବଳ ଓ ଘାତ ପରୀକ୍ଷା' : 'Daily Tarabala, Chandrabala & Ghataka Checker'}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTargetDate(getTodayIstDateStr())}
                    className="text-[11px] font-medium text-[#C2410C] hover:text-[#9A3412] cursor-pointer"
                  >
                    {or ? 'ଆଜି' : 'Today'}
                  </button>
                  <input
                    type="date"
                    aria-label={or ? 'ତାରିଖ ବାଛନ୍ତୁ' : 'Target date'}
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="px-2 py-1 text-xs font-data bg-white border border-slate-300 rounded focus-visible:outline-2 focus-visible:outline-[#C2410C]"
                  />
                </div>
              </div>

              <div className="p-4 space-y-3 text-xs">
                {alignmentLoading && !dailyAlignment ? (
                  <div className="flex items-center gap-2 text-slate-500 py-4">
                    <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
                    <span>{or ? 'ଗଣନା ଚାଲିଛି...' : 'Calculating transit alignment...'}</span>
                  </div>
                ) : dailyAlignment ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                      <div>
                        <div className="text-[11px] text-slate-500">
                          {d(dailyAlignment.targetDate)} ·{' '}
                          {or ? dailyAlignment.weekdayOr : dailyAlignment.weekdayEn}
                        </div>
                        <div className="text-sm font-bold text-slate-900 font-display-odia mt-0.5">
                          {or ? NAKSHATRAS[dailyAlignment.transitMoonNak].or : NAKSHATRAS[dailyAlignment.transitMoonNak].en}{' '}
                          <span className="text-slate-400 font-normal">·</span>{' '}
                          {or ? RASHIS[dailyAlignment.transitMoonRashi].or : RASHIS[dailyAlignment.transitMoonRashi].en}
                        </div>
                      </div>
                      <div
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          dailyAlignment.overallStatus === 'favorable'
                            ? 'text-emerald-700'
                            : dailyAlignment.overallStatus === 'caution'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {dailyAlignment.overallStatus === 'favorable' ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : dailyAlignment.overallStatus === 'caution' ? (
                          <XCircle className="w-4 h-4 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                        )}
                        <span>
                          {dailyAlignment.overallStatus === 'favorable'
                            ? or ? 'ଅତ୍ୟନ୍ତ ଶୁଭ ଦିନ' : 'Favorable Day'
                            : dailyAlignment.overallStatus === 'caution'
                              ? or ? 'ସତର୍କତା / ବର୍ଜ୍ୟ' : 'Caution Day'
                              : or ? 'ମଧ୍ୟମ / ସାଧାରଣ' : 'Mixed / Routine'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="text-[11px] text-slate-500">
                          {or ? 'ତାରାବଳ (ଜନ୍ମ ନକ୍ଷତ୍ରରୁ)' : 'Tarabala (from Birth Nakshatra)'}
                        </div>
                        <div
                          className={`mt-0.5 font-semibold font-display-odia ${
                            dailyAlignment.tarabala.auspicious === 'good'
                              ? 'text-emerald-700'
                              : dailyAlignment.tarabala.auspicious === 'avoid'
                                ? 'text-rose-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {or ? dailyAlignment.tarabala.nameOr : dailyAlignment.tarabala.nameEn}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                          {or ? dailyAlignment.tarabala.noteOr : dailyAlignment.tarabala.noteEn}
                        </p>
                      </div>

                      <div>
                        <div className="text-[11px] text-slate-500">
                          {or ? 'ଚନ୍ଦ୍ରବଳ (ଜନ୍ମ ରାଶିରୁ)' : 'Chandrabala (from Birth Moon)'}
                        </div>
                        <div
                          className={`mt-0.5 font-semibold font-data ${
                            dailyAlignment.chandrabalaGood ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {or
                            ? `${d(dailyAlignment.chandrabalaHouse)}ମ ସ୍ଥାନ (${dailyAlignment.chandrabalaGood ? 'ଶୁଭ' : 'ଦୁର୍ବଳ / ଘାତ ସ୍ଥିତି ପରୀକ୍ଷଣୀୟ'})`
                            : `House ${dailyAlignment.chandrabalaHouse} (${dailyAlignment.chandrabalaGood ? 'Strong' : 'Weak'})`}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                          {or
                            ? '୧, ୩, ୬, ୭, ୧୦, ୧୧ ସ୍ଥାନସ୍ଥ ଗୋଚର ଚନ୍ଦ୍ର ଶୁଭ ଚନ୍ଦ୍ରବଳ ଦେଇଥାନ୍ତି।'
                            : 'Transit Moon in 1, 3, 6, 7, 10, or 11 from natal Moon grants strong Chandrabala.'}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 text-[11px]">
                      {dailyAlignment.ghatakaAlertsOr.length > 0 ? (
                        <div className="text-rose-700 font-medium">
                          {or ? 'ଘାତ ସତର୍କତା: ' : 'Ghataka Alert: '}
                          {(or ? dailyAlignment.ghatakaAlertsOr : dailyAlignment.ghatakaAlertsEn).join(' · ')}
                        </div>
                      ) : (
                        <div className="text-emerald-700 font-medium">
                          {or
                            ? 'ଏହି ତାରିଖରେ କୌଣସି ଘାତ ବାର, ତିଥି, ନକ୍ଷତ୍ର ବା ଘାତ ଚନ୍ଦ୍ର ନାହିଁ।'
                            : 'No Ghataka Vara, Tithi, Nakshatra, or Moon sign conflict on this date.'}
                        </div>
                      )}
                    </div>
                  </>
                ) : null}
              </div>
            </div>

            {/* Personal Vastu, Colors, Lucky Weekdays & Ankajyotisha */}
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h3 className="text-sm font-semibold text-slate-900 font-display-odia">
                  {or ? 'ବ୍ୟକ୍ତିଗତ ବାସ୍ତୁ ଦିଗ, ଶୁଭ ବାର, ରଙ୍ଗ ଓ ଅଙ୍କଜ୍ୟୋତିଷ' : 'Personal Vastu Directions, Lucky Colors & Numerology'}
                </h3>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {(
                  [
                    [
                      or ? 'ଅଧ୍ୟୟନ / କର୍ମ ଦିଗ (ଲଗ୍ନେଶ)' : 'Work / Study Facing (Lagna Lord)',
                      `${or ? vastuLuck.deskDirectionOr : vastuLuck.deskDirectionEn} · ${getPlanetLabel(vastuLuck.lagnaLord, or)}`,
                    ],
                    [
                      or ? 'ପୂଜା / ଧ୍ୟାନ ଦିଗ (ଭାଗ୍ୟେଶ)' : 'Worship / Prayer Direction (9th Lord)',
                      `${or ? vastuLuck.prayerDirectionOr : vastuLuck.prayerDirectionEn} · ${getPlanetLabel(vastuLuck.ninthLord, or)}`,
                    ],
                    [
                      or ? 'ଗୃହ ତତ୍ତ୍ୱ ସାମଞ୍ଜସ୍ୟ' : 'Elemental Zone Harmony',
                      or ? vastuLuck.homeElementDirectionOr : vastuLuck.homeElementDirectionEn,
                    ],
                    [
                      or ? 'ଶୁଭ ବାର (ଲଗ୍ନ-ପଞ୍ଚମ-ନବମ)' : 'Lucky Weekdays',
                      or ? vastuLuck.luckyDaysOr : vastuLuck.luckyDaysEn,
                    ],
                    [
                      or ? 'ଶୁଭ ରଙ୍ଗ' : 'Favorable Colors',
                      or ? vastuLuck.luckyColorsOr : vastuLuck.luckyColorsEn,
                    ],
                    [
                      or ? 'ମୂଳାଙ୍କ / ଭାଗ୍ୟାଙ୍କ (ଅଙ୍କଜ୍ୟୋତିଷ)' : 'Mulanka / Bhagyanka',
                      `${or ? 'ମୂଳାଙ୍କ' : 'Mulanka'} ${d(vastuLuck.mulanka)} · ${or ? 'ଭାଗ୍ୟାଙ୍କ' : 'Bhagyanka'} ${d(vastuLuck.bhagyanka)}`,
                    ],
                    [
                      or ? 'ଶୁଭ ସଂଖ୍ୟା' : 'Lucky Numbers',
                      vastuLuck.luckyNumbers.map((n) => d(n)).join(', '),
                    ],
                  ] as const
                ).map(([label, val]) => (
                  <div key={label} className="px-4 py-2.5 flex items-start justify-between gap-4">
                    <span className="text-slate-500 shrink-0">{label}</span>
                    <span className="font-semibold text-slate-900 text-right font-data">
                      {val}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 108 Namakarana Nakshatra Pada Aksharas */}
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 font-display-odia">
                  {or ? 'ନାମକରଣ ଅକ୍ଷର (୧୦୮ ନକ୍ଷତ୍ର ପାଦ)' : 'Namakarana Aksharas (108 Nakshatra Pada Syllables)'}
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {or
                    ? `ଜନ୍ମ ନକ୍ଷତ୍ର: ${NAKSHATRAS[vastuLuck.birthNakIndex].or} (${d(vastuLuck.birthPada)}ୟ ପାଦ) — ଜନ୍ମ ନାମାକ୍ଷର: `
                    : `Birth Nakshatra: ${NAKSHATRAS[vastuLuck.birthNakIndex].en} (Pada ${vastuLuck.birthPada}) — Natal Sound: `}
                  <span className="font-bold text-[#C2410C] font-display-odia">
                    {or ? vastuLuck.namakaranaAkshara.or : vastuLuck.namakaranaAkshara.en}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="namakarana-nak-select" className="text-[11px] text-slate-500">
                  {or ? 'ନକ୍ଷତ୍ର ଦେଖନ୍ତୁ:' : 'Browse Nakshatra:'}
                </label>
                <select
                  id="namakarana-nak-select"
                  value={selectedNakIdx}
                  onChange={(e) => setSelectedNakIdx(Number(e.target.value))}
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus-visible:outline-2 focus-visible:outline-[#C2410C]"
                >
                  {NAKSHATRAS.map((n, idx) => (
                    <option key={n.en} value={idx}>
                      {d(idx + 1)}. {or ? n.or : n.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
              {NAKSHATRA_PADA_AKSHARAS[selectedNakIdx].map((syl, pIdx) => {
                const padaNum = pIdx + 1;
                const isBirthPada =
                  selectedNakIdx === vastuLuck.birthNakIndex && padaNum === vastuLuck.birthPada;
                return (
                  <div
                    key={padaNum}
                    className={`p-4 ${isBirthPada ? 'bg-orange-50/70' : 'bg-white'}`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-data">
                        {or ? `ପାଦ ${d(padaNum)}` : `Pada ${padaNum}`}
                      </span>
                      {isBirthPada && (
                        <span className="font-semibold text-[#C2410C]">
                          {or ? 'ଜନ୍ମ ପାଦ' : 'Birth Pada'}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-xl font-bold text-slate-900 font-display-odia">
                      {or ? syl.or : syl.en}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {or ? syl.en : syl.or}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Section 3: Complete 9-Graha Encyclopedia Table */}
      {report && showTable && (
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 font-display-odia">
              {or
                ? 'ନବଗ୍ରହ ସମ୍ପୂର୍ଣ୍ଣ ବୀଜମନ୍ତ୍ର, ରତ୍ନ, ଧାତୁ, ଦେବତା ଓ ଦାନ ସାରଣୀ'
                : 'Complete Navagraha Bijamantra, Ratna, Dhatu & Dana Reference'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {or
                ? 'ଆପଣଙ୍କ କୁଣ୍ଡଳୀରେ ପ୍ରତ୍ୟେକ ଗ୍ରହର ଭାବ, ଭୂମିକା ଏବଂ ରତ୍ନ ଉପଯୋଗିତା ସହ ସମ୍ପୂର୍ଣ୍ଣ ନବଗ୍ରହ ଉପାୟ।'
                : 'All nine Navagrahas with personalized chart placement, Bijamantra, Ratna/Uparatna, Dhatu, Deity, Root, and Dana.'}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse min-w-[960px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">
                      {or ? 'ଗ୍ରହ ଓ ଜାତକ ସ୍ଥିତି' : 'Graha & Chart Role'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold">
                      {or ? 'ବୀଜମନ୍ତ୍ର ଓ ଜପ' : 'Bijamantra & Japa'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold">
                      {or ? 'ରତ୍ନ / ଉପରତ୍ନ' : 'Ratna & Substitute'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold">
                      {or ? 'ଧାତୁ / ଅଙ୍ଗୁଳି / ବାର' : 'Dhatu / Finger / Day'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold">
                      {or ? 'ଦେବତା, ଦାନ ଓ ମୂଳ' : 'Deity, Dana & Root'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 align-top">
                  {report.grahaAssessments.map((item) => {
                    const mantraText = or
                      ? item.remedy.bijamantraOr
                      : item.remedy.bijamantraEn;
                    return (
                      <tr
                        key={item.id}
                        className={
                          item.isActiveMahadasha
                            ? 'bg-orange-50/50'
                            : 'hover:bg-slate-50/70'
                        }
                      >
                        <td className="py-3 px-3 space-y-1">
                          <div className="font-bold text-slate-900 text-[13px] font-display-odia">
                            {or ? item.remedy.nameOr : item.remedy.nameEn}
                          </div>
                          <div className="text-[11px] text-slate-600 font-data">
                            {or
                              ? `ଭାବ ${d(item.housePlaced)} (${RASHIS[item.rashiIndex].or})`
                              : `H${item.housePlaced} (${RASHIS[item.rashiIndex].en})`}{' '}
                            · {or ? item.dignityOr : item.dignityEn}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {or ? item.roleLabelOr : item.roleLabelEn}
                          </div>
                          {(item.isActiveMahadasha || item.isActiveAntardasha) && (
                            <div className="text-[11px] font-semibold text-[#C2410C]">
                              {item.isActiveMahadasha
                                ? or
                                  ? 'ସକ୍ରିୟ ମହାଦଶା'
                                  : 'Active Mahadasha'
                                : or
                                  ? 'ସକ୍ରିୟ ଅନ୍ତର୍ଦଶା'
                                  : 'Active Antardasha'}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3 space-y-1 max-w-[260px]">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-medium text-slate-900 font-display-odia leading-snug">
                              {mantraText}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyMantra(`tbl-${item.id}`, mantraText)
                              }
                              aria-label={or ? 'ମନ୍ତ୍ର କପି କରନ୍ତୁ' : 'Copy mantra'}
                              className="p-1 rounded text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer shrink-0"
                            >
                              {copiedId === `tbl-${item.id}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <div className="text-[11px] font-data text-slate-500">
                            {or
                              ? `ଜପ ସଂଖ୍ୟା: ${d(item.remedy.japaCount.toLocaleString('en-IN'))}`
                              : `Japa: ${item.remedy.japaCount.toLocaleString('en-US')}`}
                          </div>
                        </td>

                        <td className="py-3 px-3 space-y-1">
                          <div className="font-semibold text-slate-900">
                            {or ? item.remedy.ratnaOr : item.remedy.ratnaEn}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {or ? 'ଉପରତ୍ନ: ' : 'Substitute: '}
                            {or ? item.remedy.uparatnaOr : item.remedy.uparatnaEn}
                          </div>
                          <div
                            className={`text-[11px] font-semibold ${verdictColor(
                              item.ratnaAdvice
                            )}`}
                          >
                            {verdictShort(item.ratnaAdvice)}
                          </div>
                        </td>

                        <td className="py-3 px-3 space-y-1 text-slate-700">
                          <div className="font-medium text-slate-900">
                            {or ? item.remedy.dhatuOr : item.remedy.dhatuEn}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {or ? item.remedy.fingerOr : item.remedy.fingerEn}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {or ? item.remedy.varaOr : item.remedy.varaEn} ·{' '}
                            {or ? item.remedy.colorOr : item.remedy.colorEn}
                          </div>
                        </td>

                        <td className="py-3 px-3 space-y-1 max-w-[270px]">
                          <div className="font-medium text-slate-900">
                            {or ? item.remedy.deityOr : item.remedy.deityEn}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {or ? 'ଦାନ: ' : 'Dana: '}
                            {or ? item.remedy.danaOr : item.remedy.danaEn}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {or ? 'ମୂଳ: ' : 'Root: '}
                            {or ? item.remedy.rootOr : item.remedy.rootEn}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
