import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  MapPin,
  Printer,
  ShieldAlert,
  Sun,
  XCircle,
} from 'lucide-react';
import { OrbitLoader } from './OrbitLoader.tsx';
import {
  formatDms,
  localizeDigits,
  type AyanamsaId,
  type ChartResponse,
} from '../shared/astronomy.ts';
import {
  AYANAMSA_OPTIONS,
  NAKSHATRAS,
  RASHIS,
  type Language,
} from '../shared/i18n.ts';
import {
  computeMrutyuDosha,
  type MrutyuDoshaReport,
} from '../shared/mrutyuDosha.ts';
import { PlaceSearchPicker } from './PlaceSearchPicker.tsx';

interface Props {
  chart: ChartResponse | null;
  lang: Language;
  useOdiaDigits: boolean;
}

function getDefaultNowIst(): { date: string; time: string } {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  const iso = ist.toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
}

export function MrutyuDoshaView({ chart, lang, useOdiaDigits }: Props) {
  const or = lang === 'or';
  const d = (val: string | number) => localizeDigits(val, useOdiaDigits);

  const [initialNow] = useState(() => getDefaultNowIst());
  const [date, setDate] = useState(initialNow.date);
  const [time, setTime] = useState(initialNow.time);
  const [lat, setLat] = useState(String(chart?.input.lat ?? 20.2961));
  const [lon, setLon] = useState(String(chart?.input.lon ?? 85.8245));
  const [tzOffsetHours, setTzOffsetHours] = useState(
    String(chart?.input.tzOffsetHours ?? 5.5)
  );
  const [placeName, setPlaceName] = useState(
    or ? 'ଭୁବନେଶ୍ୱର' : 'Bhubaneswar'
  );
  const [ayanamsa, setAyanamsa] = useState<AyanamsaId>(
    chart?.input.ayanamsa ?? 'lahiri'
  );
  const [customOffsetDeg] = useState<number>(
    chart?.input.customOffsetDeg ?? 0
  );

  const [report, setReport] = useState<MrutyuDoshaReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const runAnalysis = useCallback(
    async (params: {
      date: string;
      time: string;
      lat: string;
      lon: string;
      tzOffsetHours: string;
      ayanamsa: AyanamsaId;
      customOffsetDeg: number;
    }) => {
      const latNum = Number(params.lat);
      const lonNum = Number(params.lon);
      const tzNum = Number(params.tzOffsetHours);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(params.date) ||
        !/^\d{2}:\d{2}(:\d{2})?$/.test(params.time) ||
        !Number.isFinite(latNum) ||
        latNum < -90 ||
        latNum > 90 ||
        !Number.isFinite(lonNum) ||
        lonNum < -180 ||
        lonNum > 180 ||
        !Number.isFinite(tzNum) ||
        tzNum < -14 ||
        tzNum > 14
      ) {
        setErrorMsg(
          or
            ? 'ଦୟାକରି ସଠିକ୍ ତାରିଖ, ସମୟ ଓ ସ୍ଥାନ (ଅକ୍ଷାଂଶ/ଦ୍ରାଘିମା) ଦିଅନ୍ତୁ।'
            : 'Please enter a valid date, time, latitude, longitude, and timezone.'
        );
        return;
      }

      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await computeMrutyuDosha({
          date: params.date,
          time: params.time,
          lat: latNum,
          lon: lonNum,
          tzOffsetHours: tzNum,
          ayanamsa: params.ayanamsa,
          customOffsetDeg: params.customOffsetDeg,
        });
        setReport(res);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : or
              ? 'ଗଣନାରେ ତ୍ରୁଟି ହେଲା।'
              : 'Failed to compute Mrutyu Dosha.'
        );
      } finally {
        setLoading(false);
      }
    },
    [or]
  );

  useEffect(() => {
    void runAnalysis({
      date,
      time,
      lat,
      lon,
      tzOffsetHours,
      ayanamsa,
      customOffsetDeg,
    });
    // Initial computation on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis({
      date,
      time,
      lat,
      lon,
      tzOffsetHours,
      ayanamsa,
      customOffsetDeg,
    });
  };

  const handleUseNow = () => {
    const now = getDefaultNowIst();
    setDate(now.date);
    setTime(now.time);
    setTzOffsetHours('5.5');
    void runAnalysis({
      date: now.date,
      time: now.time,
      lat,
      lon,
      tzOffsetHours: '5.5',
      ayanamsa,
      customOffsetDeg,
    });
  };

  const handleCopyReport = async () => {
    if (!report) return;
    const nak = NAKSHATRAS[report.nakshatraIndex];
    const moonR = RASHIS[report.moonRashiIndex];
    const lagnaR = RASHIS[report.lagnaRashiIndex];
    const lines = or
      ? [
          `ମୃତ୍ୟୁ ଓ ପୁଷ୍କର ଦୋଷ ବିବରଣୀ (${placeName})`,
          `ତାରିଖ ଓ ସମୟ: ${d(report.date)} · ${d(report.time)} (UTC${Number(tzOffsetHours) >= 0 ? '+' : ''}${d(tzOffsetHours)})`,
          `ସୂର୍ଯ୍ୟୋଦୟ: ${d(report.sunriseTime ?? '—')} | ସୂର୍ଯ୍ୟାସ୍ତ: ${d(report.sunsetTime ?? '—')}`,
          `ବୈଦିକ ବାର: ${report.vedicVaraOr}${report.beforeSunrise ? ` (ସୂର୍ଯ୍ୟୋଦୟ ପୂର୍ବରୁ — ସିଭିଲ୍ ${report.civilVaraOr})` : ''}`,
          `ତିଥି: ${report.paksha === 'shukla' ? 'ଶୁକ୍ଳ' : 'କୃଷ୍ଣ'} ${report.tithiNameOr} (ଶେଷ: ${d(report.tithiEndDate)} ${d(report.tithiEndTime)})`,
          `ନକ୍ଷତ୍ର: ${nak.or} (ପାଦ ${d(report.nakshatraPada)}, ଶେଷ: ${d(report.nakshatraEndDate)} ${d(report.nakshatraEndTime)})`,
          `ଚନ୍ଦ୍ର ରାଶି: ${moonR.or} (${d(formatDms(report.moonDegInSign))}) | ମୃତ୍ୟୁ ଲଗ୍ନ: ${lagnaR.or} (${d(report.lagnaDegStr)})`,
          ``,
          `ମୁଖ୍ୟ ନିଷ୍ପତ୍ତି: ${report.verdictTitleOr}`,
          `${report.verdictSummaryOr}`,
          `ପୁଷ୍କର ବିଚାର: ${report.pushkaraTitleOr} (${d(report.matchedFactorsCount)}/୩ ଅଂଶ) — ${report.pushkaraExplanationOr}`,
          `ପଞ୍ଚକ ବିଚାର: ${report.isPanchaka ? report.panchakaTypeOr : 'ପଞ୍ଚକ ଦୋଷ ନାହିଁ'}`,
          ...(report.extraDoshas.length > 0
            ? [
                `ଅତିରିକ୍ତ ଯୋଗ: ${report.extraDoshas.map((e) => e.titleOr).join(', ')}`,
              ]
            : []),
          ``,
          `ଶାସ୍ତ୍ରୀୟ ପ୍ରତିକାର ଓ ଶାନ୍ତି ବିଧି:`,
          ...report.pratikarList.flatMap((p, idx) => [
            `${d(idx + 1)}. ${p.titleOr} (${p.timingOr})`,
            ...p.stepsOr.map((s) => `   - ${s}`),
          ]),
        ]
      : [
          `Mrutyu & Pushkara Dosha Report (${placeName})`,
          `Date & Time: ${report.date} · ${report.time} (UTC${Number(tzOffsetHours) >= 0 ? '+' : ''}${tzOffsetHours})`,
          `Sunrise: ${report.sunriseTime ?? '—'} | Sunset: ${report.sunsetTime ?? '—'}`,
          `Vedic Vara: ${report.vedicVaraEn}${report.beforeSunrise ? ` (Before Sunrise — Civil ${report.civilVaraEn})` : ''}`,
          `Tithi: ${report.paksha === 'shukla' ? 'Shukla' : 'Krishna'} ${report.tithiNameEn} (Ends: ${report.tithiEndDate} ${report.tithiEndTime})`,
          `Nakshatra: ${nak.en} (Pada ${report.nakshatraPada}, Ends: ${report.nakshatraEndDate} ${report.nakshatraEndTime})`,
          `Moon Rashi: ${moonR.en} (${formatDms(report.moonDegInSign)}) | Mrityu Lagna: ${lagnaR.en} (${report.lagnaDegStr})`,
          ``,
          `Verdict: ${report.verdictTitleEn}`,
          `${report.verdictSummaryEn}`,
          `Pushkara Check: ${report.pushkaraTitleEn} (${report.matchedFactorsCount}/3 factors) — ${report.pushkaraExplanationEn}`,
          `Panchaka Check: ${report.isPanchaka ? report.panchakaTypeEn : 'No Panchaka Dosha'}`,
          ...(report.extraDoshas.length > 0
            ? [
                `Additional Notes: ${report.extraDoshas.map((e) => e.titleEn).join(', ')}`,
              ]
            : []),
          ``,
          `Prescribed Pratikar & Shanti Vidhi:`,
          ...report.pratikarList.flatMap((p, idx) => [
            `${idx + 1}. ${p.titleEn} (${p.timingEn})`,
            ...p.stepsEn.map((s) => `   - ${s}`),
          ]),
        ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  const severityStyles =
    report?.overallSeverity === 'high'
      ? {
          wrap: 'bg-rose-50/70 border-rose-200',
          icon: <XCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />,
          titleColor: 'text-rose-950',
          textColor: 'text-rose-900',
          label: or ? 'ବିଶେଷ ଶାନ୍ତି ଆବଶ୍ୟକ' : 'Shanti Prescribed',
        }
      : report?.overallSeverity === 'moderate'
        ? {
            wrap: 'bg-amber-50/70 border-amber-200',
            icon: (
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            ),
            titleColor: 'text-amber-950',
            textColor: 'text-amber-900',
            label: or ? 'ଆଂଶିକ ଦୋଷ / ଲଘୁ ପ୍ରତିକାର' : 'Mild Advisory',
          }
        : {
            wrap: 'bg-emerald-50/70 border-emerald-200',
            icon: (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            ),
            titleColor: 'text-emerald-950',
            textColor: 'text-emerald-900',
            label: or ? 'ପୁଷ୍କର-ପଞ୍ଚକ ମୁକ୍ତ' : 'Clear of Major Dosha',
          };

  const pushkaraGradeLabel = (grade: MrutyuDoshaReport['pushkaraGrade']) => {
    if (grade === 'tripada') return or ? 'ତ୍ରିପାଦ (୩/୩)' : 'Tripada (3-Pada)';
    if (grade === 'dwipada') return or ? 'ଦ୍ୱିପାଦ (୨/୩)' : 'Dwipada (2-Pada)';
    if (grade === 'ekapada') return or ? 'ଏକପାଦ (୧/୩)' : 'Ekapada (1-Pada)';
    return or ? 'ନାହିଁ (୦/୩)' : 'None (0/3)';
  };

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {or
              ? 'ଧର୍ମସିନ୍ଧୁ, ଗରୁଡ଼ ପୁରାଣ ଓ ଓଡ଼ିଆ ପାଞ୍ଜି ବିଚାର'
              : 'Dharma Sindhu, Garuda Purana & Odia Panjika Evaluation'}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 font-display-odia">
            {or
              ? 'ମୃତ୍ୟୁ ସମୟ ବିଚାର — ପୁଷ୍କର, ପଞ୍ଚକ ଓ ପ୍ରତିକାର'
              : 'Mrutyu Dosha — All Pushkara, Panchaka & Pratikar'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {or
              ? 'ନିର୍ଦ୍ଦିଷ୍ଟ ମୃତ୍ୟୁ ତାରିଖ, ସମୟ ଓ ସ୍ଥାନ ପାଇଁ ସୂର୍ଯ୍ୟୋଦୟ-ଭିତ୍ତିକ ବୈଦିକ ବାର, ତ୍ରିପୁଷ୍କର/ଦ୍ୱିପୁଷ୍କର/ଏକପାଦ, ଧନିଷ୍ଠା ପଞ୍ଚକ ଓ ଶାସ୍ତ୍ରୀୟ ଶାନ୍ତି ବିଧି ଦେଖନ୍ତୁ।'
              : 'Analyze exact sunrise-based Vedic Vara, Tripushkara, Dwipushkara, Ekapada grading, Dhanishta Panchaka, and prescribed Vedic Shanti rites for any time and place.'}
          </p>
        </div>

        {report && (
          <div className="no-print flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyReport}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {copied
                  ? or
                    ? 'କପି ହେଲା'
                    : 'Copied'
                  : or
                    ? 'ସାରାଂଶ କପି'
                    : 'Copy Report'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{or ? 'ପ୍ରିଣ୍ଟ' : 'Print'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Input Form Card */}
      <form
        onSubmit={handleSubmit}
        className="no-print bg-white border border-slate-200 rounded-md p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#C2410C]" />
            <h2 className="text-sm font-semibold text-slate-900 font-display-odia">
              {or
                ? 'ମୃତ୍ୟୁ ତାରିଖ, ସମୟ ଓ ସ୍ଥାନ ବିବରଣୀ'
                : 'Event Date, Time & Place Details'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleUseNow}
            className="text-xs font-medium text-[#C2410C] hover:text-[#9A3412] cursor-pointer whitespace-nowrap"
          >
            {or ? 'ବର୍ତ୍ତମାନର ସମୟ ନିଅନ୍ତୁ' : 'Use Current Time'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5">
            <PlaceSearchPicker
              lang={lang}
              label={
                or
                  ? 'ଘଟଣା ସ୍ଥାନ ଖୋଜନ୍ତୁ (ସହର / ଗ୍ରାମ)'
                  : 'Event Location (City / Town / Village)'
              }
              currentLat={lat}
              currentLon={lon}
              onSelect={(place) => {
                setPlaceName(place.name);
                setLat(place.lat.toFixed(4));
                setLon(place.lon.toFixed(4));
                setTzOffsetHours(String(place.tzOffsetHours));
              }}
            />
            <p className="mt-1.5 text-xs text-slate-500 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>
                {or ? 'ଚୟନିତ ସ୍ଥାନ:' : 'Selected:'}{' '}
                <strong className="font-semibold text-slate-700">
                  {placeName}
                </strong>{' '}
                ·{' '}
                <span className="font-data">
                  {d(lat)}, {d(lon)} (UTC{Number(tzOffsetHours) >= 0 ? '+' : ''}
                  {d(tzOffsetHours)})
                </span>
              </span>
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="min-w-0">
              <label
                htmlFor="mrutyu-date"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {or ? 'ମୃତ୍ୟୁ ତାରିଖ' : 'Date'}
              </label>
              <input
                id="mrutyu-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-w-0 px-3 py-2 text-sm font-data bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="mrutyu-time"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {or ? 'ମୃତ୍ୟୁ ସମୟ (ଘ:ମି:ସେ)' : 'Time (HH:MM:SS)'}
              </label>
              <input
                id="mrutyu-time"
                type="time"
                step="1"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
                className="w-full min-w-0 px-3 py-2 text-sm font-data bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="mrutyu-ayanamsa"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {or ? 'ଅୟନାଂଶ' : 'Ayanamsa'}
              </label>
              <select
                id="mrutyu-ayanamsa"
                value={ayanamsa}
                onChange={(e) => setAyanamsa(e.target.value as AyanamsaId)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
              >
                {AYANAMSA_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {or ? opt.or : opt.en}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="mrutyu-lat"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {or ? 'ଅକ୍ଷାଂଶ (Lat)' : 'Latitude'}
              </label>
              <input
                id="mrutyu-lat"
                type="number"
                step="0.0001"
                min="-90"
                max="90"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-data bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="mrutyu-lon"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {or ? 'ଦ୍ରାଘିମା (Lon)' : 'Longitude'}
              </label>
              <input
                id="mrutyu-lon"
                type="number"
                step="0.0001"
                min="-180"
                max="180"
                value={lon}
                onChange={(e) => setLon(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-data bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="mrutyu-tz"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {or ? 'ସମୟ କ୍ଷେତ୍ର (UTC)' : 'Timezone (UTC hrs)'}
              </label>
              <input
                id="mrutyu-tz"
                type="number"
                step="0.25"
                min="-14"
                max="14"
                value={tzOffsetHours}
                onChange={(e) => setTzOffsetHours(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-data bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
              />
            </div>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex items-center justify-end pt-1">
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 rounded-md transition-colors cursor-pointer inline-flex items-center gap-2"
          >
            {loading ? (
              <OrbitLoader size="xs" />
            ) : (
              <ShieldAlert className="w-4 h-4" />
            )}
            <span>
              {loading
                ? or
                  ? 'ବିଶ୍ଳେଷଣ ଚାଲିଛି...'
                  : 'Analyzing...'
                : or
                  ? 'ମୃତ୍ୟୁ ଦୋଷ ବିଶ୍ଳେଷଣ କରନ୍ତୁ'
                  : 'Analyze Mrutyu Dosha'}
            </span>
          </button>
        </div>
      </form>

      {/* Report Output */}
      {report && (
        <div className="space-y-6">
          {/* Print-only location & timestamp header */}
          <div className="hidden print:block border-b border-slate-300 pb-3 text-xs text-slate-700 font-data">
            <span className="font-semibold text-slate-900">{placeName}</span> ·{' '}
            {d(report.date)} {d(report.time)} (UTC
            {Number(tzOffsetHours) >= 0 ? '+' : ''}
            {d(tzOffsetHours)}) · {d(lat)}, {d(lon)}
          </div>

          {/* 1. Prominent Verdict Banner */}
          <section
            className={`border rounded-md p-5 space-y-3 ${severityStyles.wrap}`}
          >
            <div className="flex items-start gap-3">
              {severityStyles.icon}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {severityStyles.label}
                </p>
                <h2
                  className={`text-lg sm:text-xl font-bold font-display-odia ${severityStyles.titleColor}`}
                >
                  {or ? report.verdictTitleOr : report.verdictTitleEn}
                </h2>
                <p
                  className={`text-sm leading-relaxed ${severityStyles.textColor}`}
                >
                  {or ? report.verdictSummaryOr : report.verdictSummaryEn}
                </p>
              </div>
            </div>

            {/* Vedic Sunrise Vara Shift Alert */}
            {report.beforeSunrise && (
              <div className="mt-2 px-3.5 py-2.5 bg-white/85 border border-slate-200 rounded-md flex items-start gap-2.5 text-xs text-slate-700">
                <Sun className="w-4 h-4 text-[#C2410C] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-900">
                    {or
                      ? 'ସୂର୍ଯ୍ୟୋଦୟ ପୂର୍ବ ବାର ନିୟମ (Vedic Vara): '
                      : 'Pre-Sunrise Vedic Weekday Applied: '}
                  </span>
                  {or ? (
                    <>
                      ମୃତ୍ୟୁ ସମୟ (<span className="font-data">{d(report.time)}</span>) ସ୍ଥାନୀୟ ସୂର୍ଯ୍ୟୋଦୟ (
                      <span className="font-data">{d(report.sunriseTime ?? '—')}</span>) ପୂର୍ବରୁ ହୋଇଥିବାରୁ
                      ଇଂରାଜୀ ତାରିଖର ବାର (<span className="font-semibold">{report.civilVaraOr}</span>) ବଦଳରେ
                      ବୈଦିକ ପଞ୍ଚାଙ୍ଗ ଅନୁସାରେ <strong className="text-slate-900">{report.vedicVaraOr}</strong> ଗଣନା
                      କରାଯାଇଛି (ପୁଷ୍କର ଓ ପଞ୍ଚକ ବିଚାର ପାଇଁ ବୈଦିକ ବାର ପ୍ରମାଣ୍ୟ)।
                    </>
                  ) : (
                    <>
                      Because the time (<span className="font-data">{report.time}</span>) precedes local sunrise (
                      <span className="font-data">{report.sunriseTime ?? '—'}</span>), the Vedic weekday is{' '}
                      <strong className="text-slate-900">{report.vedicVaraEn}</strong> rather than the civil
                      midnight weekday ({report.civilVaraEn}). Pushkara and Panchaka follow sunrise-to-sunrise Vara.
                    </>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* 2. 4-Column Moment Panchanga Strip */}
          <section className="bg-white border border-slate-200 rounded-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-4 space-y-1">
              <p className="text-xs font-medium text-slate-500">
                {or ? 'ବୈଦିକ ବାର ଓ ସୂର୍ଯ୍ୟୋଦୟ' : 'Vedic Vara & Sun'}
              </p>
              <p className="text-base font-bold text-slate-900 font-display-odia">
                {or ? report.vedicVaraOr : report.vedicVaraEn}
              </p>
              <p className="text-xs font-data text-slate-600 tabular-nums">
                {or ? 'ସୂର୍ଯ୍ୟୋଦୟ' : 'Rise'}: {d(report.sunriseTime ?? '—')} ·{' '}
                {or ? 'ଅସ୍ତ' : 'Set'}: {d(report.sunsetTime ?? '—')}
              </p>
            </div>

            <div className="p-4 space-y-1">
              <p className="text-xs font-medium text-slate-500">
                {or ? 'ତିଥି ଓ ସମାପ୍ତି' : 'Tithi & End Time'}
              </p>
              <p className="text-base font-bold text-slate-900 font-display-odia">
                {or
                  ? `${report.paksha === 'shukla' ? 'ଶୁକ୍ଳ' : 'କୃଷ୍ଣ'} ${report.tithiNameOr}`
                  : `${report.paksha === 'shukla' ? 'Shukla' : 'Krishna'} ${report.tithiNameEn}`}{' '}
                <span className="text-xs font-normal font-data text-slate-500">
                  ({d(report.tithiNumber15)})
                </span>
              </p>
              <p className="text-xs font-data text-slate-600 tabular-nums">
                {or ? 'ଶେଷ' : 'Ends'}: {d(report.tithiEndDate)}{' '}
                {d(report.tithiEndTime)}
              </p>
            </div>

            <div className="p-4 space-y-1">
              <p className="text-xs font-medium text-slate-500">
                {or ? 'ନକ୍ଷତ୍ର, ଯୋଗ ଓ କରଣ' : 'Nakshatra, Yoga & Karana'}
              </p>
              <p className="text-base font-bold text-slate-900 font-display-odia">
                {or
                  ? NAKSHATRAS[report.nakshatraIndex].or
                  : NAKSHATRAS[report.nakshatraIndex].en}{' '}
                <span className="text-xs font-normal font-data text-slate-500">
                  ({or ? 'ପାଦ' : 'Pada'} {d(report.nakshatraPada)})
                </span>
              </p>
              <p className="text-xs font-data text-slate-600 tabular-nums">
                {or ? 'ଶେଷ' : 'Ends'}: {d(report.nakshatraEndDate)}{' '}
                {d(report.nakshatraEndTime)}
              </p>
              <p className="text-xs text-slate-500">
                {or ? report.yogaNameOr : report.yogaNameEn} ·{' '}
                {or ? report.karanaNameOr : report.karanaNameEn}
              </p>
            </div>

            <div className="p-4 space-y-1">
              <p className="text-xs font-medium text-slate-500">
                {or ? 'ଚନ୍ଦ୍ର ରାଶି ଓ ମୃତ୍ୟୁ ଲଗ୍ନ' : 'Moon Rashi & Mrityu Lagna'}
              </p>
              <p className="text-base font-bold text-slate-900 font-display-odia">
                {or
                  ? RASHIS[report.moonRashiIndex].or
                  : RASHIS[report.moonRashiIndex].en}{' '}
                <span className="text-xs font-normal font-data text-slate-600">
                  {d(formatDms(report.moonDegInSign))}
                </span>
              </p>
              <p className="text-xs text-slate-600">
                {or ? 'ଲଗ୍ନ' : 'Lagna'}:{' '}
                <span className="font-semibold text-slate-800">
                  {or
                    ? RASHIS[report.lagnaRashiIndex].or
                    : RASHIS[report.lagnaRashiIndex].en}
                </span>{' '}
                <span className="font-data text-slate-500">
                  ({d(report.lagnaDegStr)})
                </span>
              </p>
            </div>
          </section>

          {/* 3. Pushkara & Panchaka Diagnostic Matrix */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Pushkara / Poshkara Doshas Card */}
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {or
                      ? 'ସମସ୍ତ ପୁଷ୍କର / ପୋଷ୍କର ଦୋଷ ବିଚାର'
                      : 'All Pushkara / Poshkara Dosha Checks'}
                  </p>
                  <h3 className="mt-0.5 text-base font-bold text-slate-900 font-display-odia">
                    {or ? report.pushkaraTitleOr : report.pushkaraTitleEn}
                  </h3>
                </div>
                <span
                  className={`text-xs font-semibold font-data whitespace-nowrap ${
                    report.isFullTripushkara || report.isFullDwipushkara
                      ? 'text-rose-700'
                      : report.pushkaraGrade !== 'none'
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                >
                  {pushkaraGradeLabel(report.pushkaraGrade)}
                </span>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  {or
                    ? report.pushkaraExplanationOr
                    : report.pushkaraExplanationEn}
                </p>

                {/* 3-Factor Breakdown Table */}
                <div className="border border-slate-200 rounded-md divide-y divide-slate-200 text-xs">
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {or
                          ? '୧. ପୁଷ୍କର ବାର (ରବି, ମଙ୍ଗଳ, ଶନି)'
                          : '1. Pushkara Vara (Sun, Tue, Sat)'}
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        {or ? report.vedicVaraOr : report.vedicVaraEn}
                      </p>
                    </div>
                    <span
                      className={`font-semibold inline-flex items-center gap-1 shrink-0 ${
                        report.varaPushkara
                          ? 'text-rose-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {report.varaPushkara ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      {report.varaPushkara
                        ? or
                          ? 'ଯୁକ୍ତ'
                          : 'Active'
                        : or
                          ? 'ମୁକ୍ତ'
                          : 'Clear'}
                    </span>
                  </div>

                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {or
                          ? '୨. ଭଦ୍ରା ତିଥି (ଦ୍ୱିତୀୟା, ସପ୍ତମୀ, ଦ୍ୱାଦଶୀ — ୨/୭/୧୨)'
                          : '2. Bhadra Tithi (Dwitiya 2, Saptami 7, Dwadashi 12)'}
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        {or ? report.tithiNameOr : report.tithiNameEn} (
                        {d(report.tithiNumber15)})
                      </p>
                    </div>
                    <span
                      className={`font-semibold inline-flex items-center gap-1 shrink-0 ${
                        report.tithiPushkara
                          ? 'text-rose-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {report.tithiPushkara ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      {report.tithiPushkara
                        ? or
                          ? 'ଯୁକ୍ତ'
                          : 'Active'
                        : or
                          ? 'ମୁକ୍ତ'
                          : 'Clear'}
                    </span>
                  </div>

                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {or
                          ? '୩. ପୁଷ୍କର ନକ୍ଷତ୍ର (ତ୍ରିପାଦ ୬ଟି / ଦ୍ୱିପାଦ ୩ଟି)'
                          : '3. Pushkara Nakshatra (Tripada 6 / Dwipada 3)'}
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        {or
                          ? NAKSHATRAS[report.nakshatraIndex].or
                          : NAKSHATRAS[report.nakshatraIndex].en}{' '}
                        ·{' '}
                        {report.nakshatraPushkaraGroup === 'tripada'
                          ? or
                            ? 'ତ୍ରିପାଦ ଗୋଷ୍ଠୀ'
                            : 'Tripada Group'
                          : report.nakshatraPushkaraGroup === 'dwipada'
                            ? or
                              ? 'ଦ୍ୱିପାଦ ଗୋଷ୍ଠୀ'
                              : 'Dwipada Group'
                            : or
                              ? 'ସାଧାରଣ ନକ୍ଷତ୍ର'
                              : 'Non-Pushkara Nakshatra'}
                      </p>
                    </div>
                    <span
                      className={`font-semibold inline-flex items-center gap-1 shrink-0 ${
                        report.nakshatraPushkaraGroup !== 'none'
                          ? 'text-rose-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {report.nakshatraPushkaraGroup !== 'none' ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      {report.nakshatraPushkaraGroup === 'tripada'
                        ? or
                          ? 'ତ୍ରିପାଦ'
                          : 'Tripada'
                        : report.nakshatraPushkaraGroup === 'dwipada'
                          ? or
                            ? 'ଦ୍ୱିପାଦ'
                            : 'Dwipada'
                          : or
                            ? 'ମୁକ୍ତ'
                            : 'Clear'}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-500 leading-relaxed">
                  {or
                    ? 'ସୂଚନା: ତ୍ରିପାଦ ନକ୍ଷତ୍ର — କୃତ୍ତିକା, ପୁନର୍ବସୁ, ଉତ୍ତରାଫାଲ୍‌ଗୁନୀ, ବିଶାଖା, ଉତ୍ତରାଷାଢ଼ା, ପୂର୍ବଭାଦ୍ର। ଦ୍ୱିପାଦ ନକ୍ଷତ୍ର — ମୃଗଶିରା, ଚିତ୍ରା, ଧନିଷ୍ଠା। (ଧର୍ମସିନ୍ଧୁ ଅନୁସାରେ ସମ୍ପୂର୍ଣ୍ଣ ପୁଷ୍କର ପାଇଁ ବାର+ତିଥି+ନକ୍ଷତ୍ର ୩ଟିଯାକ ମିଳନ ଆବଶ୍ୟକ; ଆଞ୍ଚଳିକ ପାଞ୍ଜିରେ ୧ ବା ୨ ଅଂଶକୁ ଏକପାଦ/ଦ୍ୱିପାଦ ରୂପେ ଲଘୁ ବିଚାର କରାଯାଏ।)'
                    : 'Reference: Tripada Nakshatras are Krittika, Punarvasu, Uttara Phalguni, Vishakha, Uttara Ashadha & Purva Bhadrapada. Dwipada Nakshatras are Mrigashira, Chitra & Dhanishta. Full Pushkara requires Vara + Bhadra Tithi + Nakshatra together; 1 or 2 factors give regional Ekapada/Dwipada advisory.'}
                </p>
              </div>
            </div>

            {/* Panchaka & Extra Checks Column */}
            <div className="space-y-6">
              {/* Panchaka Card */}
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {or
                        ? 'ଧନିଷ୍ଠା ପଞ୍ଚକ ବିଚାର (କୁମ୍ଭ-ମୀନ)'
                        : 'Dhanishta Panchaka Check (293°20′–360°)'}
                    </p>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900 font-display-odia">
                      {report.isPanchaka
                        ? or
                          ? report.panchakaTypeOr
                          : report.panchakaTypeEn
                        : or
                          ? 'ପଞ୍ଚକ ଦୋଷ ନାହିଁ'
                          : 'No Panchaka Dosha'}
                    </h3>
                  </div>
                  <span
                    className={`text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                      report.isPanchaka ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {report.isPanchaka ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    {report.isPanchaka
                      ? or
                        ? 'ପଞ୍ଚକ ସକ୍ରିୟ'
                        : 'Active'
                      : or
                        ? 'ମୁକ୍ତ'
                        : 'Clear'}
                  </span>
                </div>

                <div className="p-5 space-y-2.5">
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {report.isPanchaka
                      ? or
                        ? report.panchakaNoteOr
                        : report.panchakaNoteEn
                      : or
                        ? 'ମୃତ୍ୟୁ ସମୟରେ ଚନ୍ଦ୍ର ଧନିଷ୍ଠା ଉତ୍ତରାର୍ଦ୍ଧ (୩ୟ-୪ର୍ଥ ପାଦ) ରୁ ଶତଭିଷା, ପୂର୍ବଭାଦ୍ର, ଉତ୍ତରଭାଦ୍ର ବା ରେବତୀ ପଞ୍ଚକ ମଣ୍ଡଳରେ ନାହାନ୍ତି। ତେଣୁ ପଞ୍ଚ ପୁତ୍ତଳୀ ବିଧାନ ଆବଶ୍ୟକ ନାହିଁ।'
                        : 'Moon is outside the Panchaka span (Dhanishta 3rd/4th Pada through Revati). No Pancha Putala Vidhi is required.'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {or
                      ? 'ବାର ଅନୁଯାୟୀ ପଞ୍ଚକ ପ୍ରଭାବ: ରବି (ରୋଗ), ସୋମ (ରାଜ), ମଙ୍ଗଳ (ଅଗ୍ନି), ଶୁକ୍ର (ଚୋର), ଶନି (ମୃତ୍ୟୁ ପଞ୍ଚକ) — ସମସ୍ତ ପଞ୍ଚକରେ ପଞ୍ଚ କୁଶ-ପୁତ୍ତଳୀ ଦାହ ଶାସ୍ତ୍ରସମ୍ମତ।'
                      : 'Weekday Panchaka forms: Sunday (Roga), Monday (Raja), Tuesday (Agni), Friday (Chora), Saturday (Mrityu) — all mitigated by Pancha Putala Vidhi.'}
                  </p>
                </div>
              </div>

              {/* Extra Mrityu-Kala Checks Card */}
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 font-display-odia">
                    {or
                      ? 'ଅତିରିକ୍ତ ମୃତ୍ୟୁକାଳୀନ ତିଥି/ଯୋଗ ବିଚାର'
                      : 'Additional Tithi, Karana & Yoga Checks'}
                  </h3>
                  <span className="text-xs font-data text-slate-500">
                    {d(report.extraDoshas.length)}{' '}
                    {or ? 'ଟି ସକ୍ରିୟ' : 'active'}
                  </span>
                </div>

                {report.extraDoshas.length === 0 ? (
                  <div className="p-4 flex items-center gap-2.5 text-sm text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      {or
                        ? 'ଦଗ୍ଧ ଯୋଗ, ବିଷ୍ଟି (ଭଦ୍ରା) କରଣ, ବ୍ୟତୀପାତ/ବୈଧୃତି କିମ୍ବା ରିକ୍ତା ତିଥି ଦୋଷ ନାହିଁ।'
                        : 'No Dagdha Yoga, Vishti (Bhadra) Karana, Vyatipata/Vaidhriti, or Rikta Tithi active.'}
                    </span>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-200">
                    {report.extraDoshas.map((item) => (
                      <li key={item.id} className="p-4 space-y-1">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                          <span className="text-sm font-semibold text-slate-900">
                            {or ? item.titleOr : item.titleEn}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed pl-6">
                          {or ? item.detailOr : item.detailEn}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          {/* 4. Scriptural Pratikar & Shanti Vidhi Section */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#C2410C]" />
              <h2 className="text-lg font-bold text-slate-900 font-display-odia">
                {or
                  ? 'ଶାସ୍ତ୍ରୀୟ ପ୍ରତିକାର, ଦାନ ଓ ଶାନ୍ତି ବିଧାନ'
                  : 'Prescribed Pratikar, Dana & Shanti Vidhi'}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {report.pratikarList.map((item) => {
                const steps = or ? item.stepsOr : item.stepsEn;
                return (
                  <article
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-md p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <p className="text-xs font-semibold text-[#C2410C]">
                          {or ? item.categoryOr : item.categoryEn}
                        </p>
                        <h3 className="text-base font-bold text-slate-900 font-display-odia mt-0.5">
                          {or ? item.titleOr : item.titleEn}
                        </h3>
                      </div>
                      <div className="text-xs text-slate-600 sm:text-right">
                        <span className="font-medium text-slate-500">
                          {or ? 'ଉପଯୁକ୍ତ ସମୟ:' : 'Timing:'}{' '}
                        </span>
                        <span className="font-semibold text-slate-800">
                          {or ? item.timingOr : item.timingEn}
                        </span>
                      </div>
                    </div>

                    <ol className="space-y-2 text-sm text-slate-700 leading-relaxed">
                      {steps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="font-data text-xs font-semibold text-slate-500 mt-0.5 shrink-0">
                            {d(i + 1)}.
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
