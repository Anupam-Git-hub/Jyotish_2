import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eclipse,
  Flame,
  List,
  Orbit,
  Search,
  Sparkles,
  Sun,
  XCircle,
} from 'lucide-react';
import { OrbitLoader } from './OrbitLoader.tsx';
import { localizeDigits, type ChartResponse } from '../shared/astronomy.ts';
import { NAKSHATRAS, RASHIS, type Language } from '../shared/i18n.ts';
import type {
  MonthlyCalendarMeta,
  MonthlyEventCategory,
  MonthlyMajorEvent,
} from '../shared/monthlyEvents.ts';
import {
  computeMonthlyMuhurtaReport,
  type DayMuhurtaSummary,
  type MuhurtaPurpose,
} from '../shared/muhurtaFinder.ts';
import { PlaceSearchPicker } from './PlaceSearchPicker.tsx';

interface Props {
  chart: ChartResponse | null;
  lang: Language;
  useOdiaDigits: boolean;
}

const MONTH_NAMES_OR = [
  'ଜାନୁଆରୀ',
  'ଫେବୃଆରୀ',
  'ମାର୍ଚ୍ଚ',
  'ଅପ୍ରେଲ',
  'ମଇ',
  'ଜୁନ୍',
  'ଜୁଲାଇ',
  'ଅଗଷ୍ଟ',
  'ସେପ୍ଟେମ୍ବର',
  'ଅକ୍ଟୋବର',
  'ନଭେମ୍ବର',
  'ଡିସେମ୍ବର',
];

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_SHORT_OR = ['ରବି', 'ସୋମ', 'ମଙ୍ଗଳ', 'ବୁଧ', 'ଗୁରୁ', 'ଶୁକ୍ର', 'ଶନି'];
const WEEKDAY_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type EventFilter = 'all' | MonthlyEventCategory;

function getIstYearMonth(): { year: number; month: number } {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return { year: ist.getUTCFullYear(), month: ist.getUTCMonth() + 1 };
}

function getShortCellBadge(
  day: DayMuhurtaSummary,
  or: boolean
): { text: string; toneClass: string } | null {
  if (day.eclipses.length > 0) {
    const e = day.eclipses[0];
    return {
      text: or
        ? e.type === 'solar'
          ? 'ସୂର୍ଯ୍ୟ ଗ୍ରହଣ'
          : 'ଚନ୍ଦ୍ର ଗ୍ରହଣ'
        : e.type === 'solar'
          ? 'Solar Ecl.'
          : 'Lunar Ecl.',
      toneClass: 'bg-rose-100 text-rose-800',
    };
  }
  if (day.sankranti) {
    return {
      text: or ? `${day.sankranti.solarMasaOr} ସଂକ୍ରାନ୍ତି` : 'Sankranti',
      toneClass: 'bg-orange-100 text-orange-800',
    };
  }
  if (day.isGuruPushya) {
    return {
      text: or ? 'ଗୁରୁ-ପୁଷ୍ୟା' : 'Guru-Pushya',
      toneClass: 'bg-amber-100 text-amber-900',
    };
  }
  if (day.isRaviPushya) {
    return {
      text: or ? 'ରବି-ପୁଷ୍ୟା' : 'Ravi-Pushya',
      toneClass: 'bg-amber-100 text-amber-900',
    };
  }
  const primaryVrata = day.vratas.find((v) =>
    ['ekadashi', 'purnima', 'amavasya', 'pradosha', 'masik_shivaratri'].includes(v.kind)
  );
  if (primaryVrata) {
    const mapOr: Record<string, string> = {
      ekadashi: 'ଏକାଦଶୀ',
      purnima: 'ପୂର୍ଣ୍ଣିମା',
      amavasya: 'ଅମାବାସ୍ୟା',
      pradosha: 'ପ୍ରଦୋଷ',
      masik_shivaratri: 'ଶିବରାତ୍ରି',
    };
    const mapEn: Record<string, string> = {
      ekadashi: 'Ekadashi',
      purnima: 'Purnima',
      amavasya: 'Amavasya',
      pradosha: 'Pradosha',
      masik_shivaratri: 'Shivaratri',
    };
    return {
      text: or ? mapOr[primaryVrata.kind] : mapEn[primaryVrata.kind],
      toneClass: 'bg-indigo-50 text-indigo-800',
    };
  }
  return null;
}

export function MuhurtaCalendarView({ chart, lang, useOdiaDigits }: Props) {
  const initial = useMemo(() => getIstYearMonth(), []);
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [purpose, setPurpose] = useState<MuhurtaPurpose>('rudrabhishekam');
  const [eventFilter, setEventFilter] = useState<EventFilter>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [comparePersonal, setComparePersonal] = useState<boolean>(false);

  const [lat, setLat] = useState(String(chart?.input.lat ?? 20.2961));
  const [lon, setLon] = useState(String(chart?.input.lon ?? 85.8245));
  const [tzOffsetHours, setTzOffsetHours] = useState(
    String(chart?.input.tzOffsetHours ?? 5.5)
  );
  const [placeName, setPlaceName] = useState(
    lang === 'or' ? 'ଭୁବନେଶ୍ୱର' : 'Bhubaneswar'
  );

  const [days, setDays] = useState<DayMuhurtaSummary[]>([]);
  const [events, setEvents] = useState<MonthlyMajorEvent[]>([]);
  const [meta, setMeta] = useState<MonthlyCalendarMeta | null>(null);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [findingNext, setFindingNext] = useState(false);
  const [nextNotice, setNextNotice] = useState<string | null>(null);

  const or = lang === 'or';
  const d = (v: string | number) => localizeDigits(v, useOdiaDigits);

  const nativeMoon = chart?.bodies.find((b) => b.id === 'moon');

  useEffect(() => {
    let alive = true;
    const latNum = Number(lat);
    const lonNum = Number(lon);
    const tzNum = Number(tzOffsetHours);
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum) || !Number.isFinite(tzNum)) {
      return;
    }

    setLoading(true);
    computeMonthlyMuhurtaReport({
      year,
      month,
      lat: latNum,
      lon: lonNum,
      tzOffsetHours: tzNum,
      ayanamsa: chart?.input.ayanamsa ?? 'lahiri',
      customOffsetDeg: chart?.input.customOffsetDeg ?? 0,
      nativeMoonNakIndex:
        comparePersonal && nativeMoon ? nativeMoon.nakshatraIndex : undefined,
      nativeMoonRashiIndex:
        comparePersonal && nativeMoon ? nativeMoon.rashiIndex : undefined,
    })
      .then((report) => {
        if (!alive) return;
        setDays(report.days);
        setEvents(report.events);
        setMeta(report.meta);
        setSelectedDay((prev) => (prev > report.days.length ? 1 : prev));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [
    year,
    month,
    lat,
    lon,
    tzOffsetHours,
    chart?.input.ayanamsa,
    chart?.input.customOffsetDeg,
    comparePersonal,
    nativeMoon,
  ]);

  const handleShiftMonth = (delta: number) => {
    let nextM = month + delta;
    let nextY = year;
    if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    } else if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    }
    setYear(nextY);
    setMonth(nextM);
    setSelectedDay(1);
  };

  const activeDay = days.find((item) => item.dayOfMonth === selectedDay) ?? days[0] ?? null;

  const isDayMatched = (day: DayMuhurtaSummary): boolean => {
    if (purpose === 'all') return true;
    return day.suitableFor[purpose];
  };

  const matchesQuickFind = (day: DayMuhurtaSummary): boolean => {
    if (purpose === 'all') {
      return (
        day.isAmritaSiddhi ||
        day.isSarvarthaSiddhi ||
        day.isGuruPushya ||
        day.isRaviPushya ||
        day.shivaVasa.auspicious
      );
    }
    return day.suitableFor[purpose];
  };

  const handleFindNextGoodDay = async () => {
    const latNum = Number(lat);
    const lonNum = Number(lon);
    const tzNum = Number(tzOffsetHours);
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum) || !Number.isFinite(tzNum)) {
      return;
    }

    setNextNotice(null);
    const istNow = new Date(Date.now() + 5.5 * 3600 * 1000);
    const currY = istNow.getUTCFullYear();
    const currM = istNow.getUTCMonth() + 1;
    const currD = istNow.getUTCDate();

    const startMinDay = year === currY && month === currM ? currD : 1;
    const inCurrent = days.find(
      (item) => item.dayOfMonth >= startMinDay && matchesQuickFind(item)
    );
    if (inCurrent) {
      setSelectedDay(inCurrent.dayOfMonth);
      return;
    }

    setFindingNext(true);
    try {
      const nextM = month === 12 ? 1 : month + 1;
      const nextY = month === 12 ? year + 1 : year;
      const nextReport = await computeMonthlyMuhurtaReport({
        year: nextY,
        month: nextM,
        lat: latNum,
        lon: lonNum,
        tzOffsetHours: tzNum,
        ayanamsa: chart?.input.ayanamsa ?? 'lahiri',
        customOffsetDeg: chart?.input.customOffsetDeg ?? 0,
        nativeMoonNakIndex:
          comparePersonal && nativeMoon ? nativeMoon.nakshatraIndex : undefined,
        nativeMoonRashiIndex:
          comparePersonal && nativeMoon ? nativeMoon.rashiIndex : undefined,
      });
      const inNext = nextReport.days.find((item) => matchesQuickFind(item));
      if (inNext) {
        setYear(nextY);
        setMonth(nextM);
        setDays(nextReport.days);
        setEvents(nextReport.events);
        setMeta(nextReport.meta);
        setSelectedDay(inNext.dayOfMonth);
      } else {
        setNextNotice(
          or
            ? 'ଏହି ମାସ ଓ ଆଗାମୀ ମାସରେ ଏହି ବର୍ଗ ପାଇଁ ଶୁଭ ଦିନ ମିଳିଲା ନାହିଁ।'
            : 'No matching sunrise date found in the current or next month.'
        );
      }
    } finally {
      setFindingNext(false);
    }
  };

  const matchedCount = days.filter((item) => isDayMatched(item)).length;
  const shivaVasaCount = days.filter((item) => item.shivaVasa.auspicious).length;
  const siddhiCount = days.filter(
    (item) =>
      item.isSarvarthaSiddhi ||
      item.isAmritaSiddhi ||
      item.isGuruPushya ||
      item.isRaviPushya
  ).length;

  const filteredEvents = useMemo(() => {
    if (eventFilter === 'all') return events;
    return events.filter((ev) => ev.category === eventFilter);
  }, [events, eventFilter]);

  const activeDayEvents = useMemo(() => {
    if (!activeDay) return [];
    return events.filter((ev) => ev.dayOfMonth === activeDay.dayOfMonth);
  }, [events, activeDay]);

  const firstWeekdayPad = days.length > 0 ? days[0].weekdayIndex : 0;

  const purposes: ReadonlyArray<{ id: MuhurtaPurpose; or: string; en: string }> = [
    { id: 'rudrabhishekam', or: 'ଶିବ ବାସ (ରୁଦ୍ରାଭିଷେକ)', en: 'Rudrabhishekam / Shiva Vasa' },
    { id: 'griha_pravesha', or: 'ଗୃହ ପ୍ରବେଶ', en: 'Griha Pravesha' },
    { id: 'vivaha', or: 'ବିବାହ', en: 'Vivaha (Marriage)' },
    { id: 'namakarana', or: 'ନାମକରଣ / ବିଦ୍ୟାରମ୍ଭ', en: 'Namakarana / Vidyarambha' },
    { id: 'vehicle_property', or: 'ଯାନ / ସମ୍ପତ୍ତି କ୍ରୟ', en: 'Vehicle / Property' },
    { id: 'all', or: 'ସମସ୍ତ ଦିନ', en: 'All Days' },
  ];

  const eventFilterTabs: ReadonlyArray<{ id: EventFilter; or: string; en: string }> = [
    { id: 'all', or: 'ସମସ୍ତ', en: 'All' },
    { id: 'solar', or: 'ସଂକ୍ରାନ୍ତି', en: 'Sankranti' },
    { id: 'eclipse', or: 'ଗ୍ରହଣ', en: 'Eclipses' },
    { id: 'vrata', or: 'ବ୍ରତ ଓ ତିଥି', en: 'Vratas' },
    { id: 'planet', or: 'ଗ୍ରହ ଗୋଚର / ଅସ୍ତ', en: 'Planets & Asta' },
    { id: 'yoga', or: 'ପୁଷ୍ୟା / ପୁଷ୍କର', en: 'Pushya / Pushkara' },
  ];

  const getEventDotColor = (ev: MonthlyMajorEvent) => {
    if (ev.category === 'eclipse') return 'bg-rose-600';
    if (ev.category === 'solar') return 'bg-[#C2410C]';
    if (ev.category === 'vrata') return 'bg-indigo-600';
    if (ev.category === 'yoga') {
      return ev.severity === 'auspicious' ? 'bg-amber-500' : 'bg-amber-700';
    }
    if (ev.severity === 'alert') return 'bg-rose-600';
    if (ev.severity === 'auspicious') return 'bg-emerald-600';
    return 'bg-slate-600';
  };

  const renderEventIcon = (ev: MonthlyMajorEvent) => {
    if (ev.category === 'solar') return <Sun className="w-3.5 h-3.5 text-[#C2410C] shrink-0" />;
    if (ev.category === 'eclipse') return <Eclipse className="w-3.5 h-3.5 text-rose-700 shrink-0" />;
    if (ev.category === 'vrata') return <Flame className="w-3.5 h-3.5 text-indigo-700 shrink-0" />;
    if (ev.category === 'yoga') return <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
    return <Orbit className="w-3.5 h-3.5 text-slate-700 shrink-0" />;
  };

  const hasPlanetAlertOnDay = (dayNum: number) =>
    events.some(
      (ev) =>
        ev.dayOfMonth === dayNum &&
        ev.category === 'planet' &&
        (ev.kind === 'planet_transit' ||
          ev.kind === 'planet_retrograde' ||
          ev.kind === 'planet_direct' ||
          ev.kind === 'guru_asta_start' ||
          ev.kind === 'guru_asta_end' ||
          ev.kind === 'shukra_asta_start' ||
          ev.kind === 'shukra_asta_end')
    );

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <section className="border-b border-slate-200 pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {or
              ? 'ସୂର୍ଯ୍ୟୋଦୟ ପଞ୍ଚାଙ୍ଗ · ସଂକ୍ରାନ୍ତି · ବ୍ରତ · ଗ୍ରହଣ · ଗୋଚର · ଶିବ ବାସ · ଅସ୍ତ/ଖରମାସ'
              : 'Sunrise Panchanga · Sankranti · Vratas · Eclipses · Transits · Shiva Vasa · Asta & Kharamasa'}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 font-display-odia">
            {or
              ? 'ମାସିକ ଶୁଭ ମୁହୂର୍ତ୍ତ ଓ ଶିବ ବାସ କ୍ୟାଲେଣ୍ଡର'
              : 'Monthly Shubha Muhurta & Shiva Vasa Calendar'}
          </h1>
          {meta && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span>
                <strong className="text-slate-800">{or ? 'ସୌର ମାସ:' : 'Odia Solar Masa:'}</strong>{' '}
                {(or ? meta.solarMasasOr : meta.solarMasasEn).join(' / ')}
              </span>
              <span className="text-slate-300">|</span>
              <span>
                <strong className="text-slate-800">{or ? 'ଚାନ୍ଦ୍ର ମାସ (ପୂର୍ଣ୍ଣିମାନ୍ତ):' : 'Lunar Masa (Purnimanta):'}</strong>{' '}
                {(or ? meta.lunarMasasOr : meta.lunarMasasEn).join(' / ')}
              </span>
            </div>
          )}
        </div>
        {loading && (
          <OrbitLoader
            size="sm"
            label={or ? 'ଲୋଡ୍ ହେଉଛି...' : 'Loading...'}
          />
        )}
      </section>

      {/* Active Month Alerts (Adhika Masa / Kharamasa / Guru Asta / Shukra Asta) */}
      {meta && (meta.hasAdhikaMasa || meta.hasKharamasa || meta.hasGuruAsta || meta.hasShukraAsta) && (
        <section className="flex flex-wrap items-center gap-2 text-xs bg-amber-50 border border-amber-200 rounded-md px-3.5 py-2.5 text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
          <span className="font-semibold">
            {or ? 'ଏହି ମାସର ଶୁଭ-କାର୍ଯ୍ୟ ସତର୍କତା:' : 'Month Advisories:'}
          </span>
          {meta.hasAdhikaMasa && (
            <span className="bg-white/80 border border-amber-200 rounded px-2 py-0.5 font-medium">
              {or ? 'ଅଧିକ (ମଳ) ମାସ' : 'Adhika (Mala) Masa'}
            </span>
          )}
          {meta.hasKharamasa && (
            <span className="bg-white/80 border border-amber-200 rounded px-2 py-0.5 font-medium">
              {or ? 'ଖରମାସ (ଧନୁ/ମୀନ)' : 'Kharamasa (Dhanu/Meena)'}
            </span>
          )}
          {meta.hasGuruAsta && (
            <span className="bg-white/80 border border-amber-200 rounded px-2 py-0.5 font-medium">
              {or ? 'ଗୁରୁ ଅସ୍ତ (ବିବାହ/ଗୃହପ୍ରବେଶ ବର୍ଜ୍ୟ)' : 'Guru Asta'}
            </span>
          )}
          {meta.hasShukraAsta && (
            <span className="bg-white/80 border border-amber-200 rounded px-2 py-0.5 font-medium">
              {or ? 'ଶୁକ୍ର ଅସ୍ତ (ବିବାହ/ଗୃହପ୍ରବେଶ ବର୍ଜ୍ୟ)' : 'Shukra Asta'}
            </span>
          )}
        </section>
      )}

      {/* Controls Bar: Month Switch, Location Search, Purpose Tabs */}
      <section className="bg-white border border-slate-200 rounded-md p-4 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr_auto] gap-4 items-end">
          {/* Month Navigator */}
          <div>
            <span className="block text-[11px] font-medium text-slate-500 mb-1">
              {or ? 'ମାସ ଓ ବର୍ଷ' : 'Month & Year'}
            </span>
            <div className="inline-flex items-center gap-1 border border-slate-300 rounded-md bg-white p-0.5">
              <button
                type="button"
                onClick={() => handleShiftMonth(-1)}
                aria-label={or ? 'ପୂର୍ବ ମାସ' : 'Previous month'}
                className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-xs sm:text-sm font-semibold text-slate-900 min-w-[140px] text-center font-display-odia whitespace-nowrap">
                {or ? MONTH_NAMES_OR[month - 1] : MONTH_NAMES_EN[month - 1]} {d(year)}
              </span>
              <button
                type="button"
                onClick={() => handleShiftMonth(1)}
                aria-label={or ? 'ପରବର୍ତ୍ତୀ ମାସ' : 'Next month'}
                className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Location Picker */}
          <PlaceSearchPicker
            compact
            lang={lang}
            label={`${or ? 'ସ୍ଥାନ' : 'Location'} (${placeName})`}
            currentLat={lat}
            currentLon={lon}
            onSelect={(place) => {
              setLat(place.lat.toFixed(4));
              setLon(place.lon.toFixed(4));
              setTzOffsetHours(String(place.tzOffsetHours));
              setPlaceName(place.name);
            }}
          />

          {/* View Mode + Personal Chart Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            {chart && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={comparePersonal}
                  onChange={(e) => setComparePersonal(e.target.checked)}
                  className="accent-[#C2410C]"
                />
                <span>{or ? 'ମୋ ଜାତକ ସହ ମିଳାନ୍ତୁ' : 'Personal Ghataka & Tarabala'}</span>
              </label>
            )}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-2.5 py-1 text-xs font-medium rounded inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{or ? 'କ୍ୟାଲେଣ୍ଡର' : 'Calendar'}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-2.5 py-1 text-xs font-medium rounded inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>{or ? 'ତାଲିକା' : 'List'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Purpose Segmented Filter + Find Next Good Day */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500 mr-1">
              {or ? 'କାର୍ଯ୍ୟ ଚୟନ:' : 'Purpose:'}
            </span>
            {purposes.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPurpose(p.id);
                  setNextNotice(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  purpose === p.id
                    ? 'bg-[#C2410C] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {or ? p.or : p.en}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleFindNextGoodDay()}
            disabled={findingNext || loading}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {findingNext ? (
              <OrbitLoader size="xs" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>{or ? 'ପରବର୍ତ୍ତୀ ଶୁଭ ଦିନ ଖୋଜନ୍ତୁ' : 'Find Next Good Day'}</span>
          </button>
        </div>

        {nextNotice && (
          <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2">
            {nextNotice}
          </div>
        )}
      </section>

      {/* Month Summary KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
        <div className="bg-white p-4">
          <div className="text-[11px] text-slate-500">
            {or ? 'ଚୟନିତ କାର୍ଯ୍ୟ ପାଇଁ ଉପଯୁକ୍ତ ଦିନ' : 'Matched Days This Month'}
          </div>
          <div className="mt-1 text-lg font-bold font-data text-[#C2410C]">
            {d(matchedCount)} / {d(days.length)}
          </div>
        </div>
        <div className="bg-white p-4">
          <div className="text-[11px] text-slate-500">
            {or ? 'ଶୁଭ ଶିବ ବାସ (କୈଳାସ/ଗୌରୀ/ବୃଷଭ)' : 'Auspicious Shiva Vasa Days'}
          </div>
          <div className="mt-1 text-lg font-bold font-data text-emerald-700">
            {d(shivaVasaCount)} {or ? 'ଦିନ' : 'days'}
          </div>
        </div>
        <div className="bg-white p-4">
          <div className="text-[11px] text-slate-500">
            {or ? 'ସିଦ୍ଧି / ଗୁରୁ-ରବି ପୁଷ୍ୟା' : 'Siddhi & Pushya Days'}
          </div>
          <div className="mt-1 text-lg font-bold font-data text-slate-900">
            {d(siddhiCount)} {or ? 'ଦିନ' : 'days'}
          </div>
        </div>
        <div className="bg-white p-4">
          <div className="text-[11px] text-slate-500">
            {or ? 'ସଂକ୍ରାନ୍ତି / ବ୍ରତ / ଗ୍ରହଣ / ଗୋଚର' : 'Major Events This Month'}
          </div>
          <div className="mt-1 text-lg font-bold font-data text-indigo-700">
            {d(events.length)} {or ? 'ଟି' : 'events'}
          </div>
        </div>
      </section>

      {/* Major Events Summary Strip */}
      {events.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <h2 className="text-sm font-bold text-slate-900 font-display-odia">
              {or ? 'ଏହି ମାସର ପ୍ରମୁଖ ପର୍ବ ଓ ଘଟଣା' : 'Major Events This Month'}
            </h2>
            <div className="flex flex-wrap items-center gap-1">
              {eventFilterTabs.map((tab) => {
                const count =
                  tab.id === 'all'
                    ? events.length
                    : events.filter((e) => e.category === tab.id).length;
                if (tab.id !== 'all' && count === 0) return null;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setEventFilter(tab.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer transition-colors ${
                      eventFilter === tab.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {or ? tab.or : tab.en} ({d(count)})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
            {filteredEvents.map((ev) => {
              const isSel = activeDay?.dayOfMonth === ev.dayOfMonth;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedDay(ev.dayOfMonth)}
                  className={`text-left border rounded-md px-3 py-2 flex items-start gap-2.5 transition-colors cursor-pointer ${
                    isSel
                      ? 'bg-orange-50 border-[#C2410C]'
                      : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-center min-w-[30px] pt-0.5">
                    <div className="text-xs font-bold font-data text-slate-900 leading-none">
                      {d(ev.dayOfMonth)}
                    </div>
                    <div className={`mt-1 mx-auto w-2 h-2 rounded-full ${getEventDotColor(ev)}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      {renderEventIcon(ev)}
                      <span className="truncate">{or ? ev.titleOr : ev.titleEn}</span>
                    </div>
                    {(ev.time || ev.detailOr) && (
                      <div className="mt-0.5 text-[10px] text-slate-600 truncate">
                        {ev.time ? `${d(ev.time)} · ` : ''}
                        {or ? ev.detailOr ?? '' : ev.detailEn ?? ''}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Calendar Grid or List + Selected Day Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.55fr_1fr] gap-6 items-start">
        <div className="space-y-2.5">
          {viewMode === 'grid' ? (
            <>
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
                  {(or ? WEEKDAY_SHORT_OR : WEEKDAY_SHORT_EN).map((wd, i) => (
                    <div
                      key={wd}
                      className={`py-2 text-center text-[11px] font-semibold ${
                        i === 0 ? 'text-[#B91C1C]' : 'text-slate-600'
                      }`}
                    >
                      {wd}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-px bg-slate-200">
                  {Array.from({ length: firstWeekdayPad }, (_, i) => (
                    <div key={`pad-${i}`} className="bg-slate-50/70 min-h-[96px]" />
                  ))}
                  {days.map((day) => {
                    const matched = isDayMatched(day);
                    const isSelected = activeDay?.dayOfMonth === day.dayOfMonth;
                    const pakshaShort =
                      day.paksha === 'shukla'
                        ? or
                          ? 'ଶୁ'
                          : 'S'
                        : or
                          ? 'କୃ'
                          : 'K';
                    const hasGhataka = day.ghatakaAlertsOr.length > 0;
                    const cellBadge = getShortCellBadge(day, or);
                    const hasPlanetEvent = hasPlanetAlertOnDay(day.dayOfMonth);
                    const hasPushkara = day.isDwipushkara || day.isTripushkara;

                    return (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => setSelectedDay(day.dayOfMonth)}
                        className={`text-left p-1.5 sm:p-2 min-h-[96px] flex flex-col justify-between transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-orange-50 ring-2 ring-inset ring-[#C2410C]'
                            : day.sankranti
                              ? 'bg-orange-50/40 hover:bg-orange-50/80'
                              : day.eclipses.length > 0
                                ? 'bg-rose-50/45 hover:bg-rose-50/80'
                                : matched && purpose !== 'all'
                                  ? 'bg-emerald-50/45 hover:bg-emerald-50/80'
                                  : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <div className="flex items-baseline gap-1 min-w-0">
                            <span
                              className={`text-sm font-bold font-data leading-none ${
                                day.weekdayIndex === 0 ? 'text-[#B91C1C]' : 'text-slate-900'
                              }`}
                            >
                              {d(day.dayOfMonth)}
                            </span>
                            <span
                              title={`${or ? day.solarMasaOr : day.solarMasaEn} ${d(day.solarDay)}`}
                              className="hidden sm:inline text-[9px] text-slate-400 font-data truncate"
                            >
                              {or ? `${day.solarMasaShortOr}${d(day.solarDay)}` : `${day.solarDay}`}
                            </span>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {hasPlanetEvent && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-slate-600"
                                title={or ? 'ଗ୍ରହ ଗୋଚର / ବକ୍ରୀ-ମାର୍ଗୀ / ଅସ୍ତ' : 'Planetary event'}
                              />
                            )}
                            {hasPushkara && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-amber-600"
                                title={or ? 'ପୁଷ୍କର ଯୋଗ' : 'Pushkara Yoga'}
                              />
                            )}
                            {purpose !== 'all' && matched && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            )}
                            {hasGhataka && (
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            )}
                          </div>
                        </div>

                        <div className="space-y-0.5 text-[10px] leading-tight mt-1">
                          <div className="text-slate-800 font-medium truncate">
                            {pakshaShort}. {or ? day.tithiNameOr : day.tithiNameEn}
                          </div>
                          <div className="text-slate-500 truncate">
                            {or
                              ? NAKSHATRAS[day.nakshatraIndex].or
                              : NAKSHATRAS[day.nakshatraIndex].en}
                          </div>
                          {cellBadge ? (
                            <div
                              className={`text-[9px] font-semibold px-1 py-0.5 rounded truncate ${cellBadge.toneClass}`}
                            >
                              {cellBadge.text}
                            </div>
                          ) : (
                            <div
                              className={`truncate font-medium ${
                                day.shivaVasa.auspicious
                                  ? 'text-emerald-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              {or
                                ? day.shivaVasa.locationOr
                                : day.shivaVasa.locationEn.split(' ')[0]}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Clean Single-Row Color Legend */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 px-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-orange-200 border border-orange-300" />
                  {or ? 'ସଂକ୍ରାନ୍ତି' : 'Sankranti'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-rose-200 border border-rose-300" />
                  {or ? 'ଗ୍ରହଣ' : 'Eclipse'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-indigo-100 border border-indigo-200" />
                  {or ? 'ଏକାଦଶୀ/ପୂର୍ଣ୍ଣିମା/ଅମାବାସ୍ୟା/ପ୍ରଦୋଷ' : 'Vrata Milestone'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-100 border border-amber-300" />
                  {or ? 'ଗୁରୁ/ରବି-ପୁଷ୍ୟା' : 'Pushya Yoga'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-600" />
                  {or ? 'ଗ୍ରହ ଗୋଚର/ଅସ୍ତ' : 'Transit/Asta'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-600" />
                  {or ? 'ପୁଷ୍କର ଯୋଗ' : 'Pushkara'}
                </span>
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse min-w-[740px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">{or ? 'ତାରିଖ / ସୌର' : 'Date / Solar'}</th>
                      <th className="py-2.5 px-3 font-semibold">{or ? 'ତିଥି (ସୂର୍ଯ୍ୟୋଦୟ)' : 'Tithi'}</th>
                      <th className="py-2.5 px-3 font-semibold">{or ? 'ନକ୍ଷତ୍ର' : 'Nakshatra'}</th>
                      <th className="py-2.5 px-3 font-semibold">{or ? 'ଶିବ ବାସ' : 'Shiva Vasa'}</th>
                      <th className="py-2.5 px-3 font-semibold">{or ? 'ସଂକ୍ରାନ୍ତି / ବ୍ରତ / ଯୋଗ / ସତର୍କତା' : 'Events / Yogas / Notes'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {days
                      .filter((item) => (purpose === 'all' ? true : isDayMatched(item)))
                      .map((day) => {
                        const notes: string[] = [];
                        if (day.sankranti)
                          notes.push(or ? day.sankranti.nameOr : day.sankranti.nameEn);
                        for (const ec of day.eclipses) {
                          notes.push(
                            `${or ? ec.subTypeOr : ec.subTypeEn} ${
                              ec.type === 'solar'
                                ? or
                                  ? 'ସୂର୍ଯ୍ୟ ଗ୍ରହଣ'
                                  : 'Solar Eclipse'
                                : or
                                  ? 'ଚନ୍ଦ୍ର ଗ୍ରହଣ'
                                  : 'Lunar Eclipse'
                            }`
                          );
                        }
                        for (const v of day.vratas) {
                          notes.push(or ? v.labelOr : v.labelEn);
                        }
                        if (day.isGuruPushya) notes.push(or ? 'ଗୁରୁ-ପୁଷ୍ୟା' : 'Guru-Pushya');
                        else if (day.isRaviPushya) notes.push(or ? 'ରବି-ପୁଷ୍ୟା' : 'Ravi-Pushya');
                        if (day.isAmritaSiddhi)
                          notes.push(or ? 'ଅମୃତ ସିଦ୍ଧି' : 'Amrita Siddhi');
                        else if (day.isSarvarthaSiddhi)
                          notes.push(or ? 'ସର୍ବାର୍ଥ ସିଦ୍ଧି' : 'Sarvartha Siddhi');
                        if (day.isTripushkara) notes.push(or ? 'ତ୍ରିପୁଷ୍କର' : 'Tripushkara');
                        else if (day.isDwipushkara) notes.push(or ? 'ଦ୍ୱିପୁଷ୍କର' : 'Dwipushkara');
                        if (day.isPanchaka && day.panchakaLabelOr)
                          notes.push(or ? day.panchakaLabelOr : day.panchakaLabelEn ?? '');
                        if (day.isBhadraAtSunrise)
                          notes.push(or ? 'ଭଦ୍ରା' : 'Bhadra');

                        return (
                          <tr
                            key={day.date}
                            onClick={() => setSelectedDay(day.dayOfMonth)}
                            className={`cursor-pointer ${
                              activeDay?.dayOfMonth === day.dayOfMonth
                                ? 'bg-orange-50'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-2.5 px-3 font-data whitespace-nowrap font-medium text-slate-900">
                              <div>
                                {d(day.date)} · {or ? day.weekdayOr : day.weekdayEn}
                              </div>
                              <div className="text-[10px] text-slate-500 font-normal">
                                {or ? day.solarMasaOr : day.solarMasaEn} {d(day.solarDay)}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                              {day.paksha === 'shukla'
                                ? or
                                  ? 'ଶୁକ୍ଳ'
                                  : 'Shukla'
                                : or
                                  ? 'କୃଷ୍ଣ'
                                  : 'Krishna'}{' '}
                              {or ? day.tithiNameOr : day.tithiNameEn}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                              {or
                                ? NAKSHATRAS[day.nakshatraIndex].or
                                : NAKSHATRAS[day.nakshatraIndex].en}
                            </td>
                            <td
                              className={`py-2.5 px-3 font-medium whitespace-nowrap ${
                                day.shivaVasa.auspicious
                                  ? 'text-emerald-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {or ? day.shivaVasa.locationOr : day.shivaVasa.locationEn}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {notes.join(' · ') || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    {matchedCount === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 px-4 text-center text-slate-500">
                          {or
                            ? 'ଏହି ମାସରେ ଏହି ବର୍ଗ ପାଇଁ ସୂର୍ଯ୍ୟୋଦୟ ସମୟରେ କୌଣସି ଶୁଭ ଦିନ ମିଳିଲା ନାହିଁ।'
                            : 'No days match all strict sunrise filters this month.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Selected Day Inspector */}
        {activeDay && (
          <aside className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <div className="text-xs text-slate-500 font-data">
                {d(activeDay.date)} · {or ? activeDay.weekdayOr : activeDay.weekdayEn}
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-900 font-display-odia">
                {activeDay.paksha === 'shukla'
                  ? or
                    ? 'ଶୁକ୍ଳ '
                    : 'Shukla '
                  : or
                    ? 'କୃଷ୍ଣ '
                    : 'Krishna '}
                {or ? activeDay.tithiNameOr : activeDay.tithiNameEn} ·{' '}
                {or
                  ? NAKSHATRAS[activeDay.nakshatraIndex].or
                  : NAKSHATRAS[activeDay.nakshatraIndex].en}
              </h2>
              <div className="mt-1 text-[11px] text-slate-600">
                {or ? activeDay.solarMasaOr : activeDay.solarMasaEn} {d(activeDay.solarDay)} ·{' '}
                {or ? `${activeDay.lunarMasaOr} (ଚାନ୍ଦ୍ର)` : `${activeDay.lunarMasaEn} (Lunar)`}
              </div>
              {activeDay.blockReasonsOr.length > 0 && (
                <div className="mt-2 inline-flex flex-wrap items-center gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{(or ? activeDay.blockReasonsOr : activeDay.blockReasonsEn).join(' · ')}</span>
                </div>
              )}
            </div>

            {/* Day Major Events: Sankranti, Eclipses, Vratas, Transits */}
            {(activeDay.sankranti ||
              activeDay.eclipses.length > 0 ||
              activeDay.vratas.length > 0 ||
              activeDayEvents.some((ev) => ev.category === 'planet')) && (
              <div className="space-y-2 text-xs">
                <div className="font-semibold text-slate-900">
                  {or ? 'ଆଜିର ପ୍ରମୁଖ ପର୍ବ, ବ୍ରତ ଓ ଗୋଚର' : 'Major Events & Vratas'}
                </div>

                {activeDay.sankranti && (
                  <div className="rounded-md bg-orange-50 border border-orange-200 p-2.5 space-y-1">
                    <div className="font-semibold text-[#C2410C] flex items-center gap-1.5">
                      <Sun className="w-3.5 h-3.5 shrink-0" />
                      <span>{or ? activeDay.sankranti.nameOr : activeDay.sankranti.nameEn}</span>
                    </div>
                    <div className="text-[11px] text-slate-700 font-data">
                      {or ? 'ସଂକ୍ରାନ୍ତି ସମୟ:' : 'Ingress:'} {d(activeDay.sankranti.time)} ·{' '}
                      {or ? activeDay.sankranti.punyaKalaOr : activeDay.sankranti.punyaKalaEn}
                    </div>
                    <div className="text-[11px] text-slate-600 font-data">
                      {or ? 'ମହା ପୁଣ୍ୟ କାଳ:' : 'Maha Punya Kala:'}{' '}
                      {d(activeDay.sankranti.mahaPunyaKala)}
                    </div>
                  </div>
                )}

                {activeDay.eclipses.map((ec, i) => (
                  <div
                    key={`${ec.type}-${i}`}
                    className={`rounded-md border p-2.5 space-y-1 ${
                      ec.locallyVisible
                        ? 'bg-rose-50 border-rose-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="font-semibold text-rose-800 flex items-center gap-1.5">
                      <Eclipse className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {or ? ec.subTypeOr : ec.subTypeEn}{' '}
                        {ec.type === 'solar'
                          ? or
                            ? 'ସୂର୍ଯ୍ୟ ଗ୍ରହଣ'
                            : 'Solar Eclipse'
                          : or
                            ? 'ଚନ୍ଦ୍ର ଗ୍ରହଣ'
                            : 'Lunar Eclipse'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-700 font-data">
                      {ec.beginTime ? `${d(ec.beginTime)} → ` : ''}
                      {or ? 'ମଧ୍ୟ' : 'Max'} {d(ec.maxTime)}
                      {ec.endTime ? ` → ${d(ec.endTime)}` : ''}
                      {ec.magnitude !== undefined
                        ? ` · ${or ? 'ପରିମାଣ' : 'Mag'} ${d(ec.magnitude.toFixed(2))}`
                        : ''}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {or ? ec.sutakaNoteOr : ec.sutakaNoteEn}
                    </div>
                  </div>
                ))}

                {activeDay.vratas.map((v, i) => (
                  <div
                    key={`${v.kind}-${i}`}
                    className="rounded-md bg-indigo-50/70 border border-indigo-200 px-2.5 py-1.5 flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-indigo-900 inline-flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                      {or ? v.labelOr : v.labelEn}
                    </span>
                    {(v.noteOr || v.noteEn) && (
                      <span className="text-[10px] text-indigo-700 font-data">
                        {d(or ? v.noteOr ?? '' : v.noteEn ?? '')}
                      </span>
                    )}
                  </div>
                ))}

                {activeDayEvents
                  .filter((ev) => ev.category === 'planet')
                  .map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-md bg-slate-50 border border-slate-200 px-2.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="font-medium text-slate-800 inline-flex items-center gap-1.5">
                        <Orbit className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                        {or ? ev.titleOr : ev.titleEn}
                      </span>
                      {ev.time && (
                        <span className="text-[10px] text-slate-500 font-data">
                          {d(ev.time)}
                        </span>
                      )}
                    </div>
                  ))}
              </div>
            )}

            {/* Panchanga & Day Timings */}
            <div className="divide-y divide-slate-100 text-xs border-t border-slate-100 pt-1">
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">
                  {or ? 'ସୂର୍ଯ୍ୟୋଦୟ / ସୂର୍ଯ୍ୟାସ୍ତ' : 'Sunrise / Sunset'}
                </span>
                <span className="font-data font-semibold text-slate-900">
                  {activeDay.sunriseTime ? d(activeDay.sunriseTime) : '—'} /{' '}
                  {activeDay.sunsetTime ? d(activeDay.sunsetTime) : '—'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ତିଥି ଅନ୍ତ' : 'Tithi Ends'}</span>
                <span className="font-data text-slate-900">{d(activeDay.tithiEndTime)}</span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ନକ୍ଷତ୍ର ଅନ୍ତ' : 'Nakshatra Ends'}</span>
                <span className="font-data text-slate-900">{d(activeDay.nakshatraEndTime)}</span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ନିତ୍ୟ ଯୋଗ' : 'Nitya Yoga'}</span>
                <span className="font-medium text-slate-900">
                  {or ? activeDay.yogaNameOr : activeDay.yogaNameEn}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ଚନ୍ଦ୍ର / ସୂର୍ଯ୍ୟ ରାଶି' : 'Moon / Sun Rashi'}</span>
                <span className="font-medium text-slate-900">
                  {or ? RASHIS[activeDay.moonRashiIndex].or : RASHIS[activeDay.moonRashiIndex].en} /{' '}
                  {or ? RASHIS[activeDay.sunRashiIndex].or : RASHIS[activeDay.sunRashiIndex].en}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">
                  {or ? 'ଅଭିଜିତ୍ ମୁହୂର୍ତ୍ତ (ଶୁଭ)' : 'Abhijit Muhurta'}
                </span>
                <span className="font-data text-emerald-700 font-medium text-right">
                  {activeDay.abhijitMuhurta ? d(activeDay.abhijitMuhurta) : '—'}
                  {activeDay.abhijitCautionWed && (
                    <span className="block text-[10px] text-amber-700 font-sans">
                      {or ? 'ବୁଧବାରରେ ସାବଧାନ' : 'Caution on Wed'}
                    </span>
                  )}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ରାହୁ କାଳ (ବର୍ଜ୍ୟ)' : 'Rahu Kalam'}</span>
                <span className="font-data text-rose-700 font-medium">
                  {activeDay.rahuKalam ? d(activeDay.rahuKalam) : '—'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ଯମଗଣ୍ଡ କାଳ' : 'Yamaganda Kalam'}</span>
                <span className="font-data text-slate-700">
                  {activeDay.yamagandaKalam ? d(activeDay.yamagandaKalam) : '—'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ଗୁଳିକ କାଳ' : 'Gulika Kalam'}</span>
                <span className="font-data text-slate-700">
                  {activeDay.gulikaKalam ? d(activeDay.gulikaKalam) : '—'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">
                  {or ? 'ଶିବ ବାସ (ରୁଦ୍ରାଭିଷେକ)' : 'Shiva Vasa'}
                </span>
                <span
                  className={`font-semibold inline-flex items-center gap-1 ${
                    activeDay.shivaVasa.auspicious ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {activeDay.shivaVasa.auspicious ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {or ? activeDay.shivaVasa.locationOr : activeDay.shivaVasa.locationEn}
                  </span>
                </span>
              </div>
            </div>

            {/* Siddhi, Pushya, Pushkara & Dosha summary */}
            {(activeDay.isGuruPushya ||
              activeDay.isRaviPushya ||
              activeDay.isAmritaSiddhi ||
              activeDay.isSarvarthaSiddhi ||
              activeDay.isTripushkara ||
              activeDay.isDwipushkara ||
              activeDay.isPanchaka ||
              activeDay.isBhadraAtSunrise) && (
              <div className="border-t border-slate-100 pt-3 space-y-1.5 text-xs">
                {activeDay.isGuruPushya && (
                  <div className="text-amber-800 font-semibold">
                    {or ? 'ଗୁରୁ-ପୁଷ୍ୟା ଯୋଗ (ଅତ୍ୟନ୍ତ ଶୁଭ)' : 'Guru-Pushya Yoga (highly auspicious)'}
                  </div>
                )}
                {activeDay.isRaviPushya && (
                  <div className="text-amber-800 font-semibold">
                    {or ? 'ରବି-ପୁଷ୍ୟା ଯୋଗ (ବିଶେଷ ଶୁଭ)' : 'Ravi-Pushya Yoga (highly auspicious)'}
                  </div>
                )}
                {activeDay.isAmritaSiddhi && (
                  <div className="text-emerald-700 font-semibold">
                    {or ? 'ଅମୃତ ସିଦ୍ଧି ଯୋଗ ଉପସ୍ଥିତ' : 'Amrita Siddhi Yoga active'}
                  </div>
                )}
                {activeDay.isSarvarthaSiddhi && (
                  <div className="text-emerald-700 font-semibold">
                    {or ? 'ସର୍ବାର୍ଥ ସିଦ୍ଧି ଯୋଗ ଉପସ୍ଥିତ' : 'Sarvartha Siddhi Yoga active'}
                  </div>
                )}
                {activeDay.isTripushkara && (
                  <div className="text-amber-700 font-medium">
                    {or
                      ? 'ତ୍ରିପୁଷ୍କର ଯୋଗ (ଫଳ ତ୍ରିଗୁଣିତ)'
                      : 'Tripushkara Yoga (outcomes triple)'}
                  </div>
                )}
                {activeDay.isDwipushkara && (
                  <div className="text-amber-700 font-medium">
                    {or
                      ? 'ଦ୍ୱିପୁଷ୍କର ଯୋଗ (ଫଳ ଦ୍ୱିଗୁଣିତ)'
                      : 'Dwipushkara Yoga (outcomes double)'}
                  </div>
                )}
                {activeDay.isPanchaka && (
                  <div className="text-amber-700 font-medium">
                    {or ? activeDay.panchakaLabelOr : activeDay.panchakaLabelEn}
                  </div>
                )}
                {activeDay.isBhadraAtSunrise && (
                  <div className="text-rose-700 font-medium">
                    {or ? 'ସୂର୍ଯ୍ୟୋଦୟରେ ବିଷ୍ଟି (ଭଦ୍ରା) କରଣ' : 'Vishti (Bhadra) Karana at sunrise'}
                  </div>
                )}
              </div>
            )}

            {/* Personal Ghataka / Tarabala / Chandrabala */}
            {comparePersonal && chart && (
              <div className="border-t border-slate-100 pt-3 space-y-1.5 text-xs">
                <div className="font-semibold text-slate-900">
                  {or ? 'ଆପଣଙ୍କ ଜାତକ ସହ ତୁଳନା' : 'Personal Alignment'}
                </div>
                {activeDay.tarabalaNumber !== null && (
                  <div className={activeDay.tarabalaGood ? 'text-emerald-700' : 'text-amber-700'}>
                    {or
                      ? `ତାରାବଳ: ${d(activeDay.tarabalaNumber)}/୯ (${activeDay.tarabalaGood ? 'ଶୁଭ' : 'ସାବଧାନ'})`
                      : `Tarabala: ${activeDay.tarabalaNumber}/9 (${activeDay.tarabalaGood ? 'Favorable' : 'Caution'})`}
                  </div>
                )}
                {activeDay.chandrabalaHouse !== null && (
                  <div className={activeDay.chandrabalaGood ? 'text-emerald-700' : 'text-slate-600'}>
                    {or
                      ? `ଚନ୍ଦ୍ରବଳ: ଜନ୍ମରାଶିରୁ ${d(activeDay.chandrabalaHouse)}ମ ସ୍ଥାନ (${activeDay.chandrabalaGood ? 'ବଳବାନ୍' : 'ସାଧାରଣ'})`
                      : `Chandrabala: House ${activeDay.chandrabalaHouse} from Moon (${activeDay.chandrabalaGood ? 'Strong' : 'Moderate'})`}
                  </div>
                )}
                {activeDay.ghatakaAlertsOr.length > 0 && (
                  <div className="text-rose-700 font-medium">
                    {(or ? activeDay.ghatakaAlertsOr : activeDay.ghatakaAlertsEn).join(' · ')}
                  </div>
                )}
              </div>
            )}

            {/* Purpose suitability checklist */}
            <div className="border-t border-slate-100 pt-3 space-y-1.5 text-xs">
              <div className="font-semibold text-slate-900">
                {or ? 'କାର୍ଯ୍ୟ ଉପଯୋଗିତା' : 'Suitable Undertakings'}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {purposes
                  .filter((p) => p.id !== 'all')
                  .map((p) => {
                    const pid = p.id as Exclude<MuhurtaPurpose, 'all'>;
                    const ok = activeDay.suitableFor[pid];
                    const isBlockedByMonthRule =
                      !ok &&
                      (pid === 'griha_pravesha' || pid === 'vivaha') &&
                      activeDay.blockReasonsOr.length > 0;
                    return (
                      <div key={p.id} className="flex items-center justify-between gap-2">
                        <span className="text-slate-600">{or ? p.or : p.en}</span>
                        <span
                          className={`font-semibold text-right ${
                            ok ? 'text-emerald-700' : isBlockedByMonthRule ? 'text-amber-700' : 'text-slate-400'
                          }`}
                        >
                          {ok
                            ? or
                              ? 'ଶୁଭ'
                              : 'Yes'
                            : isBlockedByMonthRule
                              ? or
                                ? `ବର୍ଜ୍ୟ (${activeDay.blockReasonsOr[0]})`
                                : `No (${activeDay.blockReasonsEn[0]})`
                              : or
                                ? 'ନୁହେଁ'
                                : 'No'}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
