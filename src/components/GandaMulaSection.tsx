import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { localizeDigits, type AyanamsaId } from '../shared/astronomy.ts';
import {
  ABHUKTA_VARIANTS,
  GANDA_MULA_PADAS,
  computeGandaMula,
  getEffectiveSeverity,
  type AbhuktaVariant,
  type GandaMulaReport,
  type PadaSeverity,
} from '../shared/gandaMula.ts';
import type { Language } from '../shared/i18n.ts';

interface GandaMulaSectionProps {
  date: string;
  time: string;
  tzOffsetHours: number;
  lat: number;
  lon: number;
  ayanamsa: AyanamsaId;
  customOffsetArcmin: number;
  lang: Language;
  useOdiaDigits: boolean;
}

const STORAGE_KEY_ABHUKTA = 'jyotish_abhukta_variant';

function readSavedAbhuktaVariant(): AbhuktaVariant {
  if (typeof window === 'undefined' || !window.localStorage) return '2_2';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_ABHUKTA);
    if (raw === '2_4' || raw === '1_1' || raw === '2_2') return raw;
  } catch {
    // Ignore storage errors
  }
  return '2_2';
}

function fmtShortDateTime(date: string, time: string): string {
  return `${date} · ${time.slice(0, 5)}`;
}

function fmtDegMin(deg: number): string {
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const m = Math.round((abs - d) * 60);
  if (m === 60) return `${d + 1}°00′`;
  return `${d}°${String(m).padStart(2, '0')}′`;
}

function padaSeverityLabel(sev: PadaSeverity, or: boolean): { text: string; cls: string } {
  switch (sev) {
    case 'high':
      return { text: or ? 'ପ୍ରମୁଖ' : 'Primary', cls: 'text-red-700 font-semibold' };
    case 'moderate':
      return { text: or ? 'ମଧ୍ୟମ' : 'Moderate', cls: 'text-amber-700 font-semibold' };
    case 'mild':
      return { text: or ? 'ମୃଦୁ' : 'Mild', cls: 'text-slate-700 font-medium' };
    case 'favorable':
      return { text: or ? 'ଶୁଭ' : 'Favorable', cls: 'text-emerald-700 font-medium' };
  }
}

export function GandaMulaSection({
  date,
  time,
  tzOffsetHours,
  lat,
  lon,
  ayanamsa,
  customOffsetArcmin,
  lang,
  useOdiaDigits,
}: GandaMulaSectionProps) {
  const [report, setReport] = useState<GandaMulaReport | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [err, setErr] = useState<string | null>(null);
  const [abhuktaVariant, setAbhuktaVariant] = useState<AbhuktaVariant>(
    readSavedAbhuktaVariant
  );
  const [showPadaTable, setShowPadaTable] = useState<boolean>(false);
  const [showRemedies, setShowRemedies] = useState<boolean>(false);

  const or = lang === 'or';
  const d = (val: string | number) => localizeDigits(val, useOdiaDigits);
  const customOffsetDeg = ayanamsa === 'biraja_custom' ? customOffsetArcmin / 60 : 0;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_ABHUKTA, abhuktaVariant);
    } catch {
      // Ignore storage errors
    }
  }, [abhuktaVariant]);

  useEffect(() => {
    const valid =
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      /^\d{2}:\d{2}(:\d{2})?$/.test(time) &&
      Number.isFinite(lat) &&
      lat >= -90 &&
      lat <= 90 &&
      Number.isFinite(lon) &&
      lon >= -180 &&
      lon <= 180 &&
      Number.isFinite(tzOffsetHours) &&
      tzOffsetHours >= -14 &&
      tzOffsetHours <= 14;
    if (!valid) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setErr(null);
      computeGandaMula({
        date,
        time,
        tzOffsetHours,
        lat,
        lon,
        ayanamsa,
        customOffsetDeg,
      })
        .then((res) => {
          if (!cancelled) setReport(res);
        })
        .catch((e) => {
          if (!cancelled) {
            setErr(e instanceof Error ? e.message : '__COMPUTE_FAILED__');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [date, time, tzOffsetHours, lat, lon, ayanamsa, customOffsetDeg]);

  const verdict = report ? getEffectiveSeverity(report, abhuktaVariant) : null;
  const activeAbhuktaMeta =
    ABHUKTA_VARIANTS.find((v) => v.id === abhuktaVariant) ?? ABHUKTA_VARIANTS[0];
  const activeAbhukta = report?.nakshatra.abhuktaChecks[abhuktaVariant] ?? null;

  const verdictStyles =
    verdict?.level === 'high'
      ? { text: 'text-red-800', icon: AlertTriangle, iconCls: 'text-red-600' }
      : verdict?.level === 'moderate'
        ? { text: 'text-amber-800', icon: AlertTriangle, iconCls: 'text-amber-600' }
        : verdict?.level === 'favorable'
          ? { text: 'text-emerald-800', icon: Info, iconCls: 'text-emerald-600' }
          : { text: 'text-emerald-800', icon: ShieldCheck, iconCls: 'text-emerald-600' };

  const VerdictIcon = verdictStyles.icon;

  return (
    <section
      id="ganda-mula"
      aria-label={or ? 'ଗଣ୍ଡମୂଳ ଓ ତ୍ରି-ଗଣ୍ଡାନ୍ତ ବିଚାର' : 'Ganda Mula & Tri-Gandanta Analysis'}
      className="w-full bg-white border border-slate-200 rounded-md overflow-hidden"
    >
      {/* Header with title, live status verdict, and Abhukta Mula variant switch */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 font-display-odia">
              {or ? 'ଗଣ୍ଡମୂଳ ଓ ତ୍ରି-ଗଣ୍ଡାନ୍ତ ଦୋଷ' : 'Ganda Mula & Tri-Gandanta'}
            </h2>
            {loading && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C2410C]" />
                <span>{or ? 'ଗଣନା ଚାଲିଛି...' : 'Calculating...'}</span>
              </span>
            )}
          </div>
          {verdict && (
            <div className={`mt-1 flex items-start sm:items-center gap-1.5 text-xs sm:text-sm ${verdictStyles.text}`}>
              <VerdictIcon className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${verdictStyles.iconCls}`} />
              <p className="leading-snug">
                <span className="font-semibold font-display-odia">
                  {or ? verdict.titleOr : verdict.titleEn}
                </span>
                <span className="text-slate-500 mx-1.5" aria-hidden="true">·</span>
                <span className="text-slate-600 text-xs">
                  {or ? verdict.summaryOr : verdict.summaryEn}
                </span>
              </p>
            </div>
          )}
        </div>

        {/* Interactive Abhukta Mula ghati variant selector */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] text-slate-500 whitespace-nowrap font-display-odia">
            {or ? 'ଅଭୁକ୍ତ ମୂଳ:' : 'Abhukta:'}
          </span>
          <div
            className="inline-flex items-center gap-0.5 p-0.5 bg-slate-200/75 rounded-md"
            role="group"
            aria-label={or ? 'ଅଭୁକ୍ତ ମୂଳ ଘଡ଼ି ନିୟମ' : 'Abhukta Mula ghati variant'}
          >
            {ABHUKTA_VARIANTS.map((v) => {
              const selected = abhuktaVariant === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setAbhuktaVariant(v.id)}
                  title={or ? v.descOr : v.descEn}
                  className={`px-2.5 py-1 text-[11px] font-semibold font-data rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C] ${
                    selected
                      ? 'bg-white text-[#C2410C] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {or ? v.shortOr : v.shortEn}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Error State */}
      {err && (
        <div role="alert" className="px-4 py-3 text-xs text-red-800 bg-red-50 border-b border-red-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
          <span>
            {err === '__COMPUTE_FAILED__'
              ? or
                ? 'ଗଣ୍ଡମୂଳ ଗଣନା ସମ୍ଭବ ହେଲା ନାହିଁ।'
                : 'Unable to compute Ganda Mula & Gandanta.'
              : err}
          </span>
        </div>
      )}

      {/* Tri-Gandanta 3-Column Summary Grid */}
      {report ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-slate-200">
            {/* 1. Nakshatra Ganda Mula */}
            <div className="bg-white p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-800 font-display-odia">
                  {or ? '୧. ନକ୍ଷତ୍ର ଗଣ୍ଡମୂଳ' : '1. Nakshatra Ganda Mula'}
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    !report.nakshatra.isGandaMula
                      ? 'text-emerald-700'
                      : activeAbhukta?.active
                        ? 'text-red-700'
                        : report.nakshatra.activePadaDetail?.severity === 'high'
                          ? 'text-red-700'
                          : report.nakshatra.activePadaDetail?.severity === 'moderate'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                  }`}
                >
                  {!report.nakshatra.isGandaMula
                    ? or ? 'ମୁକ୍ତ' : 'Clear'
                    : activeAbhukta?.active
                      ? or ? 'ଅଭୁକ୍ତ ମୂଳ' : 'Abhukta Mula'
                      : or
                        ? `${padaSeverityLabel(report.nakshatra.activePadaDetail?.severity ?? 'mild', true).text} ପାଦ`
                        : `${padaSeverityLabel(report.nakshatra.activePadaDetail?.severity ?? 'mild', false).text} Pada`}
                </span>
              </div>

              <div className="text-base font-semibold text-slate-900 font-display-odia">
                {or ? report.nakshatra.nakshatraOr : report.nakshatra.nakshatraEn}
                <span className="text-xs font-normal text-slate-500 ml-1.5 font-data tabular-nums">
                  {or ? `ପାଦ ${d(report.nakshatra.pada)}` : `Pada ${report.nakshatra.pada}`}
                  {report.nakshatra.ruler && (
                    <>
                      {' · '}
                      {report.nakshatra.ruler === 'ketu'
                        ? or ? 'କେତୁ' : 'Ketu'
                        : or ? 'ବୁଧ' : 'Mercury'}
                    </>
                  )}
                </span>
              </div>

              {report.nakshatra.isGandaMula && report.nakshatra.activePadaDetail ? (
                <div className="space-y-1 text-xs text-slate-600">
                  <p className="font-medium text-slate-800">
                    {or
                      ? report.nakshatra.activePadaDetail.resultOr
                      : report.nakshatra.activePadaDetail.resultEn}
                  </p>
                  <p className="font-data tabular-nums text-[11px] text-slate-500">
                    {or ? 'ସନ୍ଧି ଦୂରତା:' : 'From border:'}{' '}
                    {d(fmtDegMin(report.nakshatra.absDistDeg ?? 0))}
                    {report.nakshatra.minutesFromJunction !== null && (
                      <>
                        {' · '}
                        {d(Math.round(report.nakshatra.minutesFromJunction))}{' '}
                        {or ? 'ମି.' : 'min'}
                      </>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {report.nakshatra.inOneGhatiSandhi
                      ? or ? '୧ ଘଡ଼ି (୨୪ ମି.) କଠୋର ସନ୍ଧି ଭିତରେ' : 'Inside 1-ghati (24 min) strict Sandhi'
                      : report.nakshatra.inTwoGhatiSandhi
                        ? or ? '୨ ଘଡ଼ି (୪୮ ମି.) ସନ୍ଧି ଭିତରେ' : 'Inside 2-ghati (48 min) Sandhi'
                        : report.nakshatra.inOnePadaSandhi
                          ? or ? '୧ ପାଦ (୩°୨୦′) ସୀମା ପାଦରେ' : 'Inside 1-pada (3°20′) border zone'
                          : or ? 'ସନ୍ଧି ସୀମା ବାହାରେ (ସମ୍ପୂର୍ଣ୍ଣ ନକ୍ଷତ୍ର ନିୟମ)' : 'Outside border Sandhi (full-star rule)'}
                    {report.nakshatra.isStrictOdishaNak && (
                      <>
                        {' · '}
                        <span className="text-slate-700 font-medium">
                          {or ? 'ଓଡ଼ିଶା ପ୍ରମୁଖ ନକ୍ଷତ୍ର' : 'Strict Odisha star'}
                        </span>
                      </>
                    )}
                  </p>
                  {activeAbhukta?.windowStartTime && activeAbhukta?.windowEndTime && (
                    <p
                      className={`text-[11px] font-data tabular-nums ${
                        activeAbhukta.active ? 'text-red-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {or
                        ? `ଅଭୁକ୍ତ ମୂଳ (${activeAbhuktaMeta.shortOr}): `
                        : `Abhukta (${activeAbhuktaMeta.shortEn}): `}
                      {activeAbhukta.windowStartDate &&
                      activeAbhukta.windowEndDate &&
                      activeAbhukta.windowStartDate !== activeAbhukta.windowEndDate
                        ? `${d(fmtShortDateTime(activeAbhukta.windowStartDate, activeAbhukta.windowStartTime))}–${d(fmtShortDateTime(activeAbhukta.windowEndDate, activeAbhukta.windowEndTime))}`
                        : `${d(activeAbhukta.windowStartTime.slice(0, 5))}–${d(activeAbhukta.windowEndTime.slice(0, 5))}`}
                      {activeAbhukta.active
                        ? or ? ' (ସକ୍ରିୟ)' : ' (Active)'
                        : or ? ' (ବାହାରେ)' : ' (Clear)'}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  {or
                    ? `ଚନ୍ଦ୍ର ନକ୍ଷତ୍ର ସମୟ: ${d(report.nakshatra.nakStartTime.slice(0, 5))} – ${d(report.nakshatra.nakEndTime.slice(0, 5))}`
                    : `Nakshatra span: ${report.nakshatra.nakStartTime.slice(0, 5)} – ${report.nakshatra.nakEndTime.slice(0, 5)}`}
                </p>
              )}

              <p className="text-[11px] text-slate-500 font-data tabular-nums pt-0.5">
                {or ? 'ନକ୍ଷତ୍ର:' : 'Span:'} {d(fmtShortDateTime(report.nakshatra.nakStartDate, report.nakshatra.nakStartTime))} → {d(fmtShortDateTime(report.nakshatra.nakEndDate, report.nakshatra.nakEndTime))}
              </p>
            </div>

            {/* 2. Tithi Gandanta */}
            <div className="bg-white p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-800 font-display-odia">
                  {or ? '୨. ତିଥି ଗଣ୍ଡାନ୍ତ' : '2. Tithi Gandanta'}
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    report.tithi.inOneGhati
                      ? 'text-red-700'
                      : report.tithi.inTwoGhati
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                >
                  {report.tithi.inOneGhati
                    ? or ? '୧ ଘଡ଼ି ସକ୍ରିୟ' : '1-Ghati Active'
                    : report.tithi.inTwoGhati
                      ? or ? '୨ ଘଡ଼ି ସକ୍ରିୟ' : '2-Ghati Active'
                      : or ? 'ମୁକ୍ତ' : 'Clear'}
                </span>
              </div>

              <div className="text-base font-semibold text-slate-900 font-display-odia">
                {or ? report.tithi.tithiNameOr : report.tithi.tithiNameEn}
                <span className="text-xs font-normal text-slate-500 ml-1.5">
                  {report.tithi.paksha === 'shukla'
                    ? or ? 'ଶୁକ୍ଳ ପକ୍ଷ' : 'Shukla'
                    : or ? 'କୃଷ୍ଣ ପକ୍ଷ' : 'Krishna'}
                  {' · '}
                  <span className="font-data tabular-nums">{d(report.tithi.tithiNumber15)}</span>
                </span>
              </div>

              {report.tithi.pairLabelOr ? (
                <div className="space-y-1 text-xs text-slate-600">
                  <p className="text-slate-700">
                    {or ? report.tithi.pairLabelOr : report.tithi.pairLabelEn}
                  </p>
                  {report.tithi.minutesFromJunction !== null && (
                    <p className="text-[11px] font-data tabular-nums text-slate-500">
                      {or ? 'ସନ୍ଧି ଦୂରତା:' : 'From junction:'}{' '}
                      {d(Math.round(report.tithi.minutesFromJunction))} {or ? 'ମି.' : 'min'}
                      {report.tithi.junctionTime && (
                        <>
                          {' · '}
                          {d(report.tithi.junctionTime.slice(0, 5))}
                        </>
                      )}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500">
                    {report.tithi.active
                      ? or
                        ? 'ପୂର୍ଣ୍ଣା (୫/୧୦/୧୫) → ନନ୍ଦା (୧/୬/୧୧) ସନ୍ଧିର ୨ ଘଡ଼ି ଭିତରେ'
                        : 'Within 2 ghati (48 min) of Purna → Nanda junction'
                      : or
                        ? 'ପୂର୍ଣ୍ଣା/ନନ୍ଦା ସନ୍ଧିରୁ ୨ ଘଡ଼ିରୁ ଅଧିକ ଦୂରରେ ଅଛି'
                        : 'Outside the 2-ghati Purna → Nanda transition window'}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  {or
                    ? 'ଏହା ପୂର୍ଣ୍ଣା (୫/୧୦/୧୫) ବା ନନ୍ଦା (୧/୬/୧୧) ସନ୍ଧି ତିଥି ନୁହେଁ।'
                    : 'Not a Purna (5/10/15) or Nanda (1/6/11) junction Tithi.'}
                </p>
              )}

              <p className="text-[11px] text-slate-500 font-data tabular-nums pt-0.5">
                {or ? 'ତିଥି:' : 'Span:'} {d(fmtShortDateTime(report.tithi.tithiStartDate, report.tithi.tithiStartTime))} → {d(fmtShortDateTime(report.tithi.tithiEndDate, report.tithi.tithiEndTime))}
              </p>
            </div>

            {/* 3. Lagna Gandanta */}
            <div className="bg-white p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-800 font-display-odia">
                  {or ? '୩. ଲଗ୍ନ ଗଣ୍ଡାନ୍ତ' : '3. Lagna Gandanta'}
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    report.lagna.inHalfGhati
                      ? 'text-red-700'
                      : report.lagna.active
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                >
                  {report.lagna.inHalfGhati
                    ? or ? '½ ଘଡ଼ି ସକ୍ରିୟ' : '½-Ghati Active'
                    : report.lagna.active
                      ? or ? 'ସନ୍ଧି ସକ୍ରିୟ' : 'Sandhi Active'
                      : or ? 'ମୁକ୍ତ' : 'Clear'}
                </span>
              </div>

              <div className="text-base font-semibold text-slate-900 font-display-odia">
                {or ? report.lagna.rashiOr : report.lagna.rashiEn}
                <span className="text-xs font-normal text-slate-500 ml-1.5 font-data tabular-nums">
                  {d(report.lagna.degInSignStr)}
                </span>
              </div>

              <div className="space-y-1 text-xs text-slate-600">
                <p className="text-slate-700">
                  {or ? report.lagna.junctionLabelOr : report.lagna.junctionLabelEn}
                </p>
                <p className="text-[11px] font-data tabular-nums text-slate-500">
                  {or ? 'ସୀମା ଦୂରତା:' : 'Border offset:'}{' '}
                  {d(fmtDegMin(report.lagna.absDistDeg))}
                  {report.lagna.minutesFromJunction !== null && (
                    <>
                      {' · '}
                      {d(Math.round(report.lagna.minutesFromJunction))} {or ? 'ମି.' : 'min'}
                    </>
                  )}
                </p>
                <p className="text-[11px] text-slate-500">
                  {report.lagna.inHalfGhati
                    ? or ? '½ ଘଡ଼ି (୧୨ ମି.) ଅତ୍ୟନ୍ତ ସୂକ୍ଷ୍ମ ସନ୍ଧି ଭିତରେ' : 'Inside ½-ghati (12 min) strict Lagna Sandhi'
                    : report.lagna.inOneGhati
                      ? or ? '୧ ଘଡ଼ି (୨୪ ମି.) ଲଗ୍ନ ଗଣ୍ଡାନ୍ତ ଭିତରେ' : 'Inside 1-ghati (24 min) Lagna Gandanta'
                      : report.lagna.inOneDeg
                        ? or ? '୧° ଜଳ-ଅଗ୍ନି ସୀମା ଭିତରେ' : 'Within 1° of Water–Fire border'
                        : report.lagna.inOnePada
                          ? or ? '୩°୨୦′ (୧ ପାଦ) ନିକଟବର୍ତ୍ତୀ — ସାମାନ୍ୟ ସୂଚନା' : 'Near border (within 3°20′ / 1 pada)'
                          : or ? 'ଜଳ-ଅଗ୍ନି ଲଗ୍ନ ସୀମାରୁ ଦୂରରେ' : 'Well away from Water–Fire Lagna border'}
                </p>
              </div>

              {report.lagna.crossingTime && (
                <p className="text-[11px] text-slate-500 font-data tabular-nums pt-0.5">
                  {or ? 'ସୀମା ଅତିକ୍ରମ:' : 'Border crossing:'}{' '}
                  {d(fmtShortDateTime(report.lagna.crossingDate ?? date, report.lagna.crossingTime))}
                </p>
              )}
            </div>
          </div>

          {/* 27-Day Shanti Return Strip (when Nakshatra Ganda Mula is active) */}
          {report.nakshatra.isGandaMula && report.nakshatra.shantiReturnDate && (
            <div className="px-4 py-3 border-t border-slate-200 bg-orange-50/45 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-800">
                <span className="font-semibold text-[#9A3412] font-display-odia">
                  {or ? '୨୭ ଦିନର ଗଣ୍ଡମୂଳ ଶାନ୍ତି ତିଥି:' : '27-Day Shanti Return Date:'}
                </span>{' '}
                <span className="font-data tabular-nums font-semibold text-slate-900">
                  {d(
                    fmtShortDateTime(
                      report.nakshatra.shantiReturnDate,
                      report.nakshatra.shantiReturnTime ?? '00:00'
                    )
                  )}
                </span>
                {report.nakshatra.shantiReturnEndDate && report.nakshatra.shantiReturnEndTime && (
                  <span className="font-data tabular-nums text-slate-600">
                    {' → '}
                    {d(
                      fmtShortDateTime(
                        report.nakshatra.shantiReturnEndDate,
                        report.nakshatra.shantiReturnEndTime
                      )
                    )}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-600">
                {or
                  ? 'ଓଡ଼ିଆ ପରମ୍ପରାରେ ପୁରୋହିତଙ୍କ ମତରେ ୨୧ତମ (ଏକୁଇଶିଆ) ବା ୧୨ତମ ଦିନ ମଧ୍ୟ ବ୍ୟବହୃତ ହୁଏ।'
                  : 'Odisha families may also coordinate with 21st-day Ekuishia or 12th day post-Ashaucha.'}
              </span>
            </div>
          )}

          {/* Action Bar: Independent Toggles for 24-Pada Table & Remedies */}
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-expanded={showPadaTable}
                onClick={() => setShowPadaTable((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C]"
              >
                <span>
                  {showPadaTable
                    ? or ? '୨୪-ପାଦ ସାରଣୀ ଲୁଚାନ୍ତୁ' : 'Hide 24-Pada Table'
                    : or ? '୨୪-ପାଦ ସାରଣୀ ଦେଖନ୍ତୁ' : 'Show 24-Pada Table'}
                </span>
                {showPadaTable ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                )}
              </button>

              <button
                type="button"
                aria-expanded={showRemedies}
                onClick={() => setShowRemedies((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C] ${
                  showRemedies
                    ? 'bg-[#C2410C] text-white border-[#C2410C]'
                    : 'bg-white text-[#C2410C] border-orange-200 hover:bg-orange-50/70'
                }`}
              >
                <span>
                  {showRemedies
                    ? or ? 'ଶାନ୍ତି ଓ ପ୍ରତିକାର ଲୁଚାନ୍ତୁ' : 'Hide Shanti & Remedies'
                    : or ? 'ଶାନ୍ତି ଓ ପ୍ରତିକାର ଦେଖନ୍ତୁ' : 'Show Shanti & Remedies'}
                </span>
                {showRemedies ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <span className="text-[11px] text-slate-500">
              {or
                ? 'ଅୟନାଂଶ / ବିରଜା ସଂଶୋଧନ ବଦଳାଇଲେ ସନ୍ଧି ସମୟ ସଙ୍ଗେ ସଙ୍ଗେ ବଦଳିବ।'
                : 'Sandhi distances update live with your Ayanamsa and Biraja offset.'}
            </span>
          </div>

          {/* Expandable 6×4 = 24 Pada Reference Table */}
          {showPadaTable && (
            <div className="border-t border-slate-200 overflow-x-auto touch-scroll-x">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">
                      {or ? 'ନକ୍ଷତ୍ର' : 'Nakshatra'}
                    </th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">
                      {or ? 'ପାଦ' : 'Pada'}
                    </th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">
                      {or ? 'ଅଧିପତି' : 'Ruler'}
                    </th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">
                      {or ? 'ଅଂଶ' : 'Span'}
                    </th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">
                      {or ? 'ସ୍ତର' : 'Grade'}
                    </th>
                    <th className="py-2 px-3 font-semibold">
                      {or ? 'ଶାସ୍ତ୍ରୀୟ ଫଳ ଓ ସୂଚନା' : 'Classical Indication'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {GANDA_MULA_PADAS.map((row) => {
                    const isActive =
                      report.nakshatra.nakshatraIndex === row.nakshatraIndex &&
                      report.nakshatra.pada === row.pada;
                    const sev = padaSeverityLabel(row.severity, or);
                    return (
                      <tr
                        key={`${row.nakshatraIndex}-${row.pada}`}
                        className={
                          isActive
                            ? 'bg-orange-50/80 text-slate-900'
                            : 'hover:bg-slate-50/70 text-slate-700'
                        }
                      >
                        <td className="py-2 px-3 whitespace-nowrap font-display-odia font-medium">
                          {or ? row.nakshatraOr : row.nakshatraEn}
                          {isActive && (
                            <span className="ml-1.5 text-[11px] font-semibold text-[#C2410C]">
                              ({or ? 'ବର୍ତ୍ତମାନ' : 'Birth'})
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap font-data tabular-nums">
                          {d(row.pada)}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {row.ruler === 'ketu'
                            ? or ? 'କେତୁ' : 'Ketu'
                            : or ? 'ବୁଧ' : 'Mercury'}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap font-data tabular-nums text-slate-600">
                          {d(row.spanLabel)}
                        </td>
                        <td className={`py-2 px-3 whitespace-nowrap ${sev.cls}`}>
                          {sev.text}
                        </td>
                        <td className="py-2 px-3">
                          <span className="font-medium text-slate-800">
                            {or ? row.resultOr : row.resultEn}
                          </span>
                          <span className="text-slate-400 mx-1.5" aria-hidden="true">·</span>
                          <span className="text-slate-500">
                            {or ? row.noteOr : row.noteEn}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Expandable Tailored Remedies (Shanti Vidhi / Pratikar) */}
          {showRemedies && (
            <div className="border-t border-slate-200 divide-y divide-slate-200 bg-white">
              {report.remedies.map((rem, idx) => (
                <div key={rem.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 font-display-odia">
                      {d(idx + 1)}. {or ? rem.titleOr : rem.titleEn}
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      {or ? rem.categoryOr : rem.categoryEn} · {d(or ? rem.timingOr : rem.timingEn)}
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-5 leading-relaxed">
                    {(or ? rem.stepsOr : rem.stepsEn).map((step, i) => (
                      <li key={i}>{d(step)}</li>
                    ))}
                  </ul>
                  {(or ? rem.noteOr : rem.noteEn) && (
                    <p className="text-[11px] text-slate-500 pt-0.5">
                      {d(or ? rem.noteOr ?? '' : rem.noteEn ?? '')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        !err && (
          <div className="p-6 text-xs text-slate-500 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
            <span>
              {or
                ? 'ଗଣ୍ଡମୂଳ, ତିଥି ଗଣ୍ଡାନ୍ତ ଓ ଲଗ୍ନ ଗଣ୍ଡାନ୍ତ ଗଣନା ହେଉଛି...'
                : 'Computing Ganda Mula, Tithi Gandanta, and Lagna Gandanta...'}
            </span>
          </div>
        )
      )}
    </section>
  );
}
