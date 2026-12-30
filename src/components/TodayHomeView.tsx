import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Compass,
  FileText,
  HeartHandshake,
  Loader2,
  ScrollText,
  SunMedium,
  XCircle,
} from 'lucide-react';
import { localizeDigits, type ChartResponse } from '../shared/astronomy.ts';
import { NAKSHATRAS, RASHIS, type Language } from '../shared/i18n.ts';
import {
  computeExtendedPanjika,
  type ExtendedPanjikaReport,
} from '../shared/extendedPanchanga.ts';
import {
  computeDailyTransitAlignment,
  type DailyTransitAlignment,
} from '../shared/namakaranaAndVastu.ts';
import {
  computeMonthlyMuhurta,
  type DayMuhurtaSummary,
} from '../shared/muhurtaFinder.ts';
import { PlaceSearchPicker } from './PlaceSearchPicker.tsx';
import type { AppView } from './NavDrawer.tsx';

interface TodayHomeViewProps {
  chart: ChartResponse | null;
  lang: Language;
  useOdiaDigits: boolean;
  onNavigate: (view: AppView) => void;
}

function getTodayIstParts(): { date: string; time: string; year: number; month: number; day: number } {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return {
    date: ist.toISOString().slice(0, 10),
    time: ist.toISOString().slice(11, 19),
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth() + 1,
    day: ist.getUTCDate(),
  };
}

export function TodayHomeView({
  chart,
  lang,
  useOdiaDigits,
  onNavigate,
}: TodayHomeViewProps) {
  const today = useMemo(() => getTodayIstParts(), []);
  const [lat, setLat] = useState(() => String(chart?.input.lat ?? 20.2961));
  const [lon, setLon] = useState(() => String(chart?.input.lon ?? 85.8245));
  const [tzOffsetHours, setTzOffsetHours] = useState(() =>
    String(chart?.input.tzOffsetHours ?? 5.5)
  );
  const [placeName, setPlaceName] = useState(() =>
    lang === 'or' ? 'ଭୁବନେଶ୍ୱର' : 'Bhubaneswar'
  );

  const [panchanga, setPanchanga] = useState<ExtendedPanjikaReport | null>(null);
  const [alignment, setAlignment] = useState<DailyTransitAlignment | null>(null);
  const [nextShivaDay, setNextShivaDay] = useState<DayMuhurtaSummary | null>(null);
  const [nextSiddhiDay, setNextSiddhiDay] = useState<DayMuhurtaSummary | null>(null);
  const [loading, setLoading] = useState(false);

  const or = lang === 'or';
  const d = (v: string | number) => localizeDigits(v, useOdiaDigits);

  useEffect(() => {
    let alive = true;
    const latNum = Number(lat);
    const lonNum = Number(lon);
    const tzNum = Number(tzOffsetHours);
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum) || !Number.isFinite(tzNum)) {
      return;
    }

    setLoading(true);
    const now = getTodayIstParts();
    const ayanamsa = chart?.input.ayanamsa ?? 'lahiri';
    const customOffsetDeg = chart?.input.customOffsetDeg ?? 0;

    const nextM = now.month === 12 ? 1 : now.month + 1;
    const nextY = now.month === 12 ? now.year + 1 : now.year;

    Promise.all([
      computeExtendedPanjika({
        date: now.date,
        time: now.time,
        tzOffsetHours: tzNum,
        lat: latNum,
        lon: lonNum,
        ayanamsa,
        customOffsetDeg,
      }),
      chart ? computeDailyTransitAlignment(chart, now.date) : Promise.resolve(null),
      computeMonthlyMuhurta({
        year: now.year,
        month: now.month,
        tzOffsetHours: tzNum,
        lat: latNum,
        lon: lonNum,
        ayanamsa,
        customOffsetDeg,
      }),
      computeMonthlyMuhurta({
        year: nextY,
        month: nextM,
        tzOffsetHours: tzNum,
        lat: latNum,
        lon: lonNum,
        ayanamsa,
        customOffsetDeg,
      }),
    ])
      .then(([pRes, alignRes, currMonth, nextMonth]) => {
        if (!alive) return;
        setPanchanga(pRes);
        setAlignment(alignRes);

        const upcoming = [
          ...currMonth.filter((item) => item.dayOfMonth > now.day),
          ...nextMonth,
        ];
        setNextShivaDay(upcoming.find((item) => item.shivaVasa.auspicious) ?? null);
        setNextSiddhiDay(
          upcoming.find((item) => item.isAmritaSiddhi || item.isSarvarthaSiddhi) ?? null
        );
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [lat, lon, tzOffsetHours, chart]);

  const rahuWindow = panchanga?.muhurtas.find((m) => m.id === 'rahu');
  const abhijitWindow = panchanga?.muhurtas.find((m) => m.id === 'abhijit');
  const natalMoon = chart?.bodies.find((b) => b.id === 'moon');

  const quickLaunchers: ReadonlyArray<{
    view: AppView;
    titleOr: string;
    titleEn: string;
    descOr: string;
    descEn: string;
    icon: typeof Compass;
  }> = [
    {
      view: 'workbench',
      titleOr: 'ଲଗ୍ନ ଚକ୍ର ଗଣନା',
      titleEn: 'Lagna Chart',
      descOr: 'ଜନ୍ମ ସମୟ ଦେଇ ସମ୍ପୂର୍ଣ୍ଣ କୁଣ୍ଡଳୀ ଓ ଯୋଗ ଦେଖନ୍ତୁ',
      descEn: 'Compute birth chart, planetary table & Vedic yogas',
      icon: Compass,
    },
    {
      view: 'muhurta',
      titleOr: 'ଶୁଭ ମୁହୂର୍ତ୍ତ କ୍ୟାଲେଣ୍ଡର',
      titleEn: 'Muhurta Calendar',
      descOr: 'ମାସିକ ଶିବ ବାସ, ଗୃହ ପ୍ରବେଶ, ବିବାହ ଓ ପଞ୍ଚକ',
      descEn: 'Find Rudrabhishekam, housewarming & marriage dates',
      icon: CalendarDays,
    },
    {
      view: 'guidance',
      titleOr: 'ଫଳାଫଳ, ମନ୍ତ୍ର ଓ ବାସ୍ତୁ',
      titleEn: 'Guidance & Remedies',
      descOr: 'କର୍ମ-ଜୀବନ ଫଳ, ବୀଜମନ୍ତ୍ର, ରତ୍ନ, ନାମାକ୍ଷର ଓ ବାସ୍ତୁ',
      descEn: 'Career reading, Bijamantras, Ratna, Vastu & 108 Aksharas',
      icon: BookOpen,
    },
    {
      view: 'patrika',
      titleOr: 'ଜନ୍ମ ପତ୍ରିକା (ପ୍ରିଣ୍ଟ)',
      titleEn: 'Janma Patrika',
      descOr: 'ପାରମ୍ପରିକ ଓଡ଼ିଆ ଜନ୍ମ ପତ୍ରିକା ପ୍ରିଣ୍ଟ ଓ ସେଭ୍',
      descEn: 'Traditional Odia Janma Patrika sheet & print view',
      icon: ScrollText,
    },
    {
      view: 'jataka',
      titleOr: 'ଜାତକ ଫର୍ମ',
      titleEn: 'Jataka Sheet',
      descOr: 'ଏଡିଟେବୁଲ୍ ଜାତକ ଫର୍ମ, ଗୋଚର ଓ ବିଂଶୋତ୍ତରୀ',
      descEn: 'Editable A4 Jataka sheet, Gochara & Dasha layout',
      icon: FileText,
    },
    {
      view: 'matching',
      titleOr: 'ବିବାହ ମେଳକ',
      titleEn: 'Kundali Matching',
      descOr: '୩୬ ଗୁଣ, ଦଶକୂଟ ଓ ମାଙ୍ଗଳିକ ତୁଳନା',
      descEn: '36 Guna Ashtakoota, Dashakoota & Mangalika check',
      icon: HeartHandshake,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header + Location Controls */}
      <section className="border-b border-slate-200 pb-5 grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-5 items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {d(today.date)} · {panchanga ? (or ? panchanga.weekdayOr : panchanga.weekdayEn) : ''}{' '}
            {placeName ? `· ${placeName}` : ''}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900 font-display-odia [text-wrap:balance]">
            {or ? 'ଆଜିର ପଞ୍ଚାଙ୍ଗ, ଶିବ ବାସ ଓ ଆପଣଙ୍କ ଦିନ' : 'Today’s Panchanga, Shiva Vasa & Your Day'}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
            {or
              ? 'ସୂର୍ଯ୍ୟୋଦୟ, ତିଥି, ନକ୍ଷତ୍ର, ରୁଦ୍ରାଭିଷେକ ଶିବ ବାସ, ରାହୁ କାଳ ଏବଂ ଆପଣଙ୍କ ଜନ୍ମ ନକ୍ଷତ୍ର ଅନୁସାରେ ଆଜିର ଶୁଭ-ଅଶୁଭ ସୂଚନା।'
              : 'Plain-language daily Panchanga, Rudrabhishekam Shiva Vasa, Rahu Kalam, and personal Tarabala alignment for the active chart.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-end gap-3">
          <div className="w-full sm:w-72">
            <PlaceSearchPicker
              compact
              lang={lang}
              label={or ? 'ଆଜିର ସ୍ଥାନ ବଦଳାନ୍ତୁ' : 'Today’s Location'}
              currentLat={lat}
              currentLon={lon}
              onSelect={(place) => {
                setLat(place.lat.toFixed(4));
                setLon(place.lon.toFixed(4));
                setTzOffsetHours(String(place.tzOffsetHours));
                setPlaceName(place.name);
              }}
            />
          </div>
          {loading && (
            <div className="flex items-center gap-1.5 text-xs text-slate-500 pb-2 shrink-0">
              <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
              <span>{or ? 'ଅପଡେଟ୍...' : 'Updating...'}</span>
            </div>
          )}
        </div>
      </section>

      {/* Primary Today KPI Strip */}
      {panchanga && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
          <div className="bg-white p-4">
            <div className="text-[11px] text-slate-500">
              {or ? 'ଆଜିର ତିଥି ଓ ଶେଷ ସମୟ' : 'Today’s Tithi'}
            </div>
            <div className="mt-1 text-base font-bold text-[#C2410C] font-display-odia">
              {panchanga.tithi.paksha === 'shukla'
                ? or ? 'ଶୁକ୍ଳ ' : 'Shukla '
                : or ? 'କୃଷ୍ଣ ' : 'Krishna '}
              {or ? panchanga.tithi.nameOr : panchanga.tithi.nameEn}
            </div>
            <div className="mt-0.5 text-[11px] font-data text-slate-500">
              {or ? 'ଶେଷ:' : 'Ends'} {d(`${panchanga.tithi.endDate} ${panchanga.tithi.endTime.slice(0, 5)}`)}
            </div>
          </div>

          <div className="bg-white p-4">
            <div className="text-[11px] text-slate-500">
              {or ? 'ଆଜିର ନକ୍ଷତ୍ର ଓ ସୂର୍ଯ୍ୟୋଦୟ' : 'Nakshatra & Sunrise'}
            </div>
            <div className="mt-1 text-base font-bold text-slate-900 font-display-odia">
              {or
                ? NAKSHATRAS[panchanga.nakshatra.index].or
                : NAKSHATRAS[panchanga.nakshatra.index].en}
            </div>
            <div className="mt-0.5 text-[11px] font-data text-slate-500">
              {or ? 'ସୂର୍ଯ୍ୟୋଦୟ' : 'Sunrise'}: {panchanga.sunriseUpper ? d(panchanga.sunriseUpper.slice(0, 5)) : '—'} ·{' '}
              {or ? 'ଅନ୍ତ' : 'Ends'} {d(panchanga.nakshatra.endTime.slice(0, 5))}
            </div>
          </div>

          <div className="bg-white p-4">
            <div className="text-[11px] text-slate-500">
              {or ? 'ରୁଦ୍ରାଭିଷେକ ଶିବ ବାସ' : 'Rudrabhishekam Shiva Vasa'}
            </div>
            <div className="mt-1 text-base font-bold text-slate-900 font-display-odia">
              {or ? panchanga.shivaVasa.locationOr : panchanga.shivaVasa.locationEn}
            </div>
            <div
              className={`mt-0.5 text-[11px] font-semibold inline-flex items-center gap-1 ${
                panchanga.shivaVasa.auspicious ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {panchanga.shivaVasa.auspicious ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <XCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {panchanga.shivaVasa.auspicious
                  ? or ? 'ଶୁଭ (ଅଭିଷେକ ଯୋଗ୍ୟ)' : 'Auspicious today'
                  : or ? 'କାମ୍ୟ ଅଭିଷେକ ବର୍ଜ୍ୟ' : 'Avoid Kamya puja'}
              </span>
            </div>
          </div>

          <div className="bg-white p-4">
            <div className="text-[11px] text-slate-500">
              {or ? 'ରାହୁ କାଳ (ବର୍ଜ୍ୟ) · ଅଭିଜିତ୍' : 'Rahu Kalam & Abhijit Window'}
            </div>
            <div className="mt-1 text-sm font-bold font-data text-rose-700">
              {rahuWindow ? d(`${rahuWindow.startTime.slice(0, 5)} – ${rahuWindow.endTime.slice(0, 5)}`) : '—'}
            </div>
            <div className="mt-0.5 text-[11px] font-data text-emerald-700">
              {or ? 'ଅଭିଜିତ୍: ' : 'Abhijit: '}
              {abhijitWindow ? d(`${abhijitWindow.startTime.slice(0, 5)} – ${abhijitWindow.endTime.slice(0, 5)}`) : '—'}
            </div>
          </div>
        </section>
      )}

      {/* Split Row: Personal Alignment for Today + Upcoming Highlights */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Card 1: Today for the Active Chart */}
        <article className="bg-white border border-slate-200 rounded-md p-5 flex flex-col justify-between gap-4">
          {chart && alignment && natalMoon ? (
            <>
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div>
                    <div className="text-[11px] text-slate-500">
                      {or ? 'ସକ୍ରିୟ ଜାତକ ପାଇଁ ଆଜିର ଫଳ' : 'Today for Active Birth Chart'}
                    </div>
                    <h2 className="text-base font-bold text-slate-900 font-display-odia mt-0.5">
                      {or ? RASHIS[chart.lagna.rashiIndex].or : RASHIS[chart.lagna.rashiIndex].en} {or ? 'ଲଗ୍ନ' : 'Lagna'} ·{' '}
                      {or ? RASHIS[natalMoon.rashiIndex].or : RASHIS[natalMoon.rashiIndex].en} ({or ? NAKSHATRAS[natalMoon.nakshatraIndex].or : NAKSHATRAS[natalMoon.nakshatraIndex].en})
                    </h2>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      alignment.overallStatus === 'favorable'
                        ? 'text-emerald-700'
                        : alignment.overallStatus === 'caution'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {alignment.overallStatus === 'favorable' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : alignment.overallStatus === 'caution' ? (
                      <XCircle className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {alignment.overallStatus === 'favorable'
                        ? or ? 'ଶୁଭ ଦିନ' : 'Favorable Day'
                        : alignment.overallStatus === 'caution'
                          ? or ? 'ସତର୍କତା' : 'Caution Day'
                          : or ? 'ସାଧାରଣ ଦିନ' : 'Routine Day'}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-[11px] text-slate-500">{or ? 'ତାରାବଳ' : 'Tarabala'}</div>
                    <div className="font-semibold text-slate-900 mt-0.5 font-display-odia">
                      {or ? alignment.tarabala.nameOr : alignment.tarabala.nameEn}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {or ? alignment.tarabala.noteOr : alignment.tarabala.noteEn}
                    </p>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">{or ? 'ଚନ୍ଦ୍ରବଳ ଓ ଘାତ' : 'Chandrabala & Ghataka'}</div>
                    <div className={`font-semibold mt-0.5 font-data ${alignment.chandrabalaGood ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {or ? `${d(alignment.chandrabalaHouse)}ମ ସ୍ଥାନ` : `House ${alignment.chandrabalaHouse}`}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {alignment.ghatakaAlertsOr.length > 0
                        ? (or ? alignment.ghatakaAlertsOr : alignment.ghatakaAlertsEn).join(' · ')
                        : or ? 'ଆଜି କୌଣସି ଘାତ ଦୋଷ ନାହିଁ।' : 'No Ghataka conflict today.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('guidance')}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {or ? 'ମନ୍ତ୍ର, ରତ୍ନ ଓ ଫଳାଫଳ ଦେଖନ୍ତୁ' : 'View Guidance & Remedies'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('workbench')}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {or ? 'ଜନ୍ମ ତଥ୍ୟ ବଦଳାନ୍ତୁ' : 'Change Birth Details'}
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col justify-between h-full gap-4">
              <div className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 font-display-odia">
                  {or ? 'ବ୍ୟକ୍ତିଗତ ଦୈନିକ ଫଳ ଦେଖନ୍ତୁ' : 'Personalize Today’s Reading'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {or
                    ? 'ଆପଣଙ୍କ ଜନ୍ମ ତାରିଖ ଓ ସମୟ ଦେଲେ ଆଜିର ତାରାବଳ, ଚନ୍ଦ୍ରବଳ, ଘାତ ସତର୍କତା ଏବଂ କର୍ମ-ଜୀବନ ଉପାୟ ଏଠାରେ ଦେଖିପାରିବେ।'
                    : 'Enter your birth date and time in Lagna Chart to unlock today’s Tarabala, Chandrabala, Ghataka alert, and personalized career remedies.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('workbench')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {or ? 'ଲଗ୍ନ ଚକ୍ର ଖୋଲନ୍ତୁ' : 'Open Lagna Chart'}
                </button>
              </div>
            </div>
          )}
        </article>

        {/* Card 2: Upcoming Auspicious Dates Preview */}
        <article className="bg-white border border-slate-200 rounded-md p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <div className="text-[11px] text-slate-500">
                  {or ? 'ଆଗାମୀ ଶୁଭ ଦିନ (ସୂର୍ଯ୍ୟୋଦୟ)' : 'Upcoming Sunrise Highlights'}
                </div>
                <h2 className="text-base font-bold text-slate-900 font-display-odia mt-0.5">
                  {or ? 'ପରବର୍ତ୍ତୀ ଶିବ ବାସ ଓ ସିଦ୍ଧି ଯୋଗ' : 'Next Auspicious Shiva Vasa & Siddhi Dates'}
                </h2>
              </div>
              <SunMedium className="w-4 h-4 text-[#C2410C] shrink-0" />
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-slate-800">
                    {or ? 'ପରବର୍ତ୍ତୀ ଶୁଭ ଶିବ ବାସ (ରୁଦ୍ରାଭିଷେକ)' : 'Next Auspicious Shiva Vasa'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {nextShivaDay
                      ? `${or ? nextShivaDay.shivaVasa.locationOr : nextShivaDay.shivaVasa.locationEn} · ${nextShivaDay.paksha === 'shukla' ? (or ? 'ଶୁକ୍ଳ' : 'Shukla') : (or ? 'କୃଷ୍ଣ' : 'Krishna')} ${or ? nextShivaDay.tithiNameOr : nextShivaDay.tithiNameEn}`
                      : '—'}
                  </div>
                </div>
                <span className="font-data font-bold text-emerald-700 whitespace-nowrap">
                  {nextShivaDay ? d(nextShivaDay.date) : '—'}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-slate-800">
                    {or ? 'ପରବର୍ତ୍ତୀ ସର୍ବାର୍ଥ / ଅମୃତ ସିଦ୍ଧି ଯୋଗ' : 'Next Sarvartha / Amrita Siddhi Yoga'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {nextSiddhiDay
                      ? `${nextSiddhiDay.isAmritaSiddhi ? (or ? 'ଅମୃତ ସିଦ୍ଧି' : 'Amrita Siddhi') : (or ? 'ସର୍ବାର୍ଥ ସିଦ୍ଧି' : 'Sarvartha Siddhi')} · ${or ? NAKSHATRAS[nextSiddhiDay.nakshatraIndex].or : NAKSHATRAS[nextSiddhiDay.nakshatraIndex].en}`
                      : '—'}
                  </div>
                </div>
                <span className="font-data font-bold text-[#C2410C] whitespace-nowrap">
                  {nextSiddhiDay ? d(nextSiddhiDay.date) : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('muhurta')}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>{or ? 'ମାସିକ ମୁହୂର୍ତ୍ତ ଖୋଜନ୍ତୁ' : 'Open Muhurta Calendar'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('panchanga')}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {or ? 'ସମ୍ପୂର୍ଣ୍ଣ ପଞ୍ଚାଙ୍ଗ' : 'Full Panchanga'}
            </button>
          </div>
        </article>
      </section>

      {/* Quick Action Launchers Grid */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 font-display-odia">
          {or ? 'ମୁଖ୍ୟ ସେବା ଓ ବିଭାଗ' : 'Quick Access Tools'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickLaunchers.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                className="bg-white border border-slate-200 hover:border-[#C2410C]/50 rounded-md p-4 text-left transition-colors cursor-pointer flex items-start gap-3 group"
              >
                <div className="w-9 h-9 rounded-md bg-slate-50 border border-slate-200 group-hover:bg-orange-50 group-hover:border-orange-200 flex items-center justify-center text-slate-600 group-hover:text-[#C2410C] shrink-0 transition-colors">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-slate-900 font-display-odia flex items-center justify-between gap-2">
                    <span className="truncate">{or ? item.titleOr : item.titleEn}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#C2410C] shrink-0" />
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {or ? item.descOr : item.descEn}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
