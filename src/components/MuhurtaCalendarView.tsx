import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  List,
  Loader2,
  Search,
  XCircle,
} from 'lucide-react';
import { localizeDigits, type ChartResponse } from '../shared/astronomy.ts';
import { NAKSHATRAS, RASHIS, type Language } from '../shared/i18n.ts';
import {
  computeMonthlyMuhurta,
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

function getIstYearMonth(): { year: number; month: number } {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return { year: ist.getUTCFullYear(), month: ist.getUTCMonth() + 1 };
}

export function MuhurtaCalendarView({ chart, lang, useOdiaDigits }: Props) {
  const initial = useMemo(() => getIstYearMonth(), []);
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [purpose, setPurpose] = useState<MuhurtaPurpose>('rudrabhishekam');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [comparePersonal, setComparePersonal] = useState<boolean>(Boolean(chart));

  const [lat, setLat] = useState(String(chart?.input.lat ?? 20.2961));
  const [lon, setLon] = useState(String(chart?.input.lon ?? 85.8245));
  const [tzOffsetHours, setTzOffsetHours] = useState(
    String(chart?.input.tzOffsetHours ?? 5.5)
  );
  const [placeName, setPlaceName] = useState(
    lang === 'or' ? 'ଭୁବନେଶ୍ୱର' : 'Bhubaneswar'
  );

  const [days, setDays] = useState<DayMuhurtaSummary[]>([]);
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
    computeMonthlyMuhurta({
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
      .then((res) => {
        if (!alive) return;
        setDays(res);
        setSelectedDay((prev) => (prev > res.length ? 1 : prev));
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
      return day.isAmritaSiddhi || day.isSarvarthaSiddhi || day.shivaVasa.auspicious;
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
      const nextDays = await computeMonthlyMuhurta({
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
      const inNext = nextDays.find((item) => matchesQuickFind(item));
      if (inNext) {
        setYear(nextY);
        setMonth(nextM);
        setDays(nextDays);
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
    (item) => item.isSarvarthaSiddhi || item.isAmritaSiddhi
  ).length;

  const firstWeekdayPad = days.length > 0 ? days[0].weekdayIndex : 0;

  const purposes: ReadonlyArray<{ id: MuhurtaPurpose; or: string; en: string }> = [
    { id: 'rudrabhishekam', or: 'ଶିବ ବାସ (ରୁଦ୍ରାଭିଷେକ)', en: 'Rudrabhishekam / Shiva Vasa' },
    { id: 'griha_pravesha', or: 'ଗୃହ ପ୍ରବେଶ', en: 'Griha Pravesha' },
    { id: 'vivaha', or: 'ବିବାହ', en: 'Vivaha (Marriage)' },
    { id: 'namakarana', or: 'ନାମକରଣ / ବିଦ୍ୟାରମ୍ଭ', en: 'Namakarana / Vidyarambha' },
    { id: 'vehicle_property', or: 'ଯାନ / ସମ୍ପତ୍ତି କ୍ରୟ', en: 'Vehicle / Property' },
    { id: 'all', or: 'ସମସ୍ତ ଦିନ', en: 'All Days' },
  ];

  return (
    <div className="space-y-7">
      {/* Page Title */}
      <section className="border-b border-slate-200 pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {or
              ? 'ସୂର୍ଯ୍ୟୋଦୟ-ଆଧାରିତ ମାସିକ ପଞ୍ଚାଙ୍ଗ · ଶିବ ବାସ · ପଞ୍ଚକ · ସର୍ବାର୍ଥ/ଅମୃତ ସିଦ୍ଧି'
              : 'Sunrise-based Monthly Panchanga · Shiva Vasa · Panchaka · Sarvartha & Amrita Siddhi'}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 font-display-odia">
            {or ? 'ମାସିକ ଶୁଭ ମୁହୂର୍ତ୍ତ ଓ ଶିବ ବାସ କ୍ୟାଲେଣ୍ଡର' : 'Monthly Shubha Muhurta & Shiva Vasa Calendar'}
          </h1>
        </div>
        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
            <span>{or ? 'ଗଣନା ଚାଲିଛି...' : 'Computing month...'}</span>
          </div>
        )}
      </section>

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
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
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

      {/* Month Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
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
            {or ? 'ସର୍ବାର୍ଥ ସିଦ୍ଧି / ଅମୃତ ସିଦ୍ଧି ଯୋଗ' : 'Sarvartha / Amrita Siddhi Days'}
          </div>
          <div className="mt-1 text-lg font-bold font-data text-slate-900">
            {d(siddhiCount)} {or ? 'ଦିନ' : 'days'}
          </div>
        </div>
      </section>

      {/* Calendar Grid or List + Selected Day Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.55fr_1fr] gap-6 items-start">
        <div>
          {viewMode === 'grid' ? (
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
                  <div key={`pad-${i}`} className="bg-slate-50/70 min-h-[82px]" />
                ))}
                {days.map((day) => {
                  const matched = isDayMatched(day);
                  const isSelected = activeDay?.dayOfMonth === day.dayOfMonth;
                  const pakshaShort =
                    day.paksha === 'shukla'
                      ? or ? 'ଶୁ' : 'S'
                      : or ? 'କୃ' : 'K';
                  const hasGhataka = day.ghatakaAlertsOr.length > 0;
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day.dayOfMonth)}
                      className={`text-left p-2 min-h-[88px] flex flex-col justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-orange-50 ring-2 ring-inset ring-[#C2410C]'
                          : matched && purpose !== 'all'
                            ? 'bg-emerald-50/45 hover:bg-emerald-50/80'
                            : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span
                          className={`text-sm font-bold font-data ${
                            day.weekdayIndex === 0 ? 'text-[#B91C1C]' : 'text-slate-900'
                          }`}
                        >
                          {d(day.dayOfMonth)}
                        </span>
                        {purpose !== 'all' && matched && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        )}
                        {hasGhataka && (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        )}
                      </div>

                      <div className="space-y-0.5 text-[10px] leading-tight">
                        <div className="text-slate-800 font-medium truncate">
                          {pakshaShort}. {or ? day.tithiNameOr : day.tithiNameEn}
                        </div>
                        <div className="text-slate-500 truncate">
                          {or
                            ? NAKSHATRAS[day.nakshatraIndex].or
                            : NAKSHATRAS[day.nakshatraIndex].en}
                        </div>
                        <div
                          className={`truncate font-medium ${
                            day.shivaVasa.auspicious
                              ? 'text-emerald-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {or ? day.shivaVasa.locationOr : day.shivaVasa.locationEn.split(' ')[0]}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse min-w-[680px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">{or ? 'ତାରିଖ' : 'Date'}</th>
                      <th className="py-2.5 px-3 font-semibold">{or ? 'ତିଥି (ସୂର୍ଯ୍ୟୋଦୟ)' : 'Tithi'}</th>
                      <th className="py-2.5 px-3 font-semibold">{or ? 'ନକ୍ଷତ୍ର' : 'Nakshatra'}</th>
                      <th className="py-2.5 px-3 font-semibold">{or ? 'ଶିବ ବାସ' : 'Shiva Vasa'}</th>
                      <th className="py-2.5 px-3 font-semibold">{or ? 'ବିଶେଷ ଯୋଗ / ସତର୍କତା' : 'Yogas / Notes'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {days
                      .filter((item) => (purpose === 'all' ? true : isDayMatched(item)))
                      .map((day) => {
                        const notes: string[] = [];
                        if (day.isAmritaSiddhi)
                          notes.push(or ? 'ଅମୃତ ସିଦ୍ଧି' : 'Amrita Siddhi');
                        else if (day.isSarvarthaSiddhi)
                          notes.push(or ? 'ସର୍ବାର୍ଥ ସିଦ୍ଧି' : 'Sarvartha Siddhi');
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
                              {d(day.date)} · {or ? day.weekdayOr : day.weekdayEn}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                              {day.paksha === 'shukla'
                                ? or ? 'ଶୁକ୍ଳ' : 'Shukla'
                                : or ? 'କୃଷ୍ଣ' : 'Krishna'}{' '}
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
                  ? or ? 'ଶୁକ୍ଳ ' : 'Shukla '
                  : or ? 'କୃଷ୍ଣ ' : 'Krishna '}
                {or ? activeDay.tithiNameOr : activeDay.tithiNameEn} ·{' '}
                {or
                  ? NAKSHATRAS[activeDay.nakshatraIndex].or
                  : NAKSHATRAS[activeDay.nakshatraIndex].en}
              </h2>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ସୂର୍ଯ୍ୟୋଦୟ / ସୂର୍ଯ୍ୟାସ୍ତ' : 'Sunrise / Sunset'}</span>
                <span className="font-data font-semibold text-slate-900">
                  {activeDay.sunriseTime ? d(activeDay.sunriseTime) : '—'} /{' '}
                  {activeDay.sunsetTime ? d(activeDay.sunsetTime) : '—'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ତିଥି ଅନ୍ତ' : 'Tithi Ends'}</span>
                <span className="font-data text-slate-900">
                  {d(activeDay.tithiEndTime)}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ନକ୍ଷତ୍ର ଅନ୍ତ' : 'Nakshatra Ends'}</span>
                <span className="font-data text-slate-900">
                  {d(activeDay.nakshatraEndTime)}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ନିତ୍ୟ ଯୋଗ' : 'Nitya Yoga'}</span>
                <span className="font-medium text-slate-900">
                  {or ? activeDay.yogaNameOr : activeDay.yogaNameEn}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ଚନ୍ଦ୍ର ରାଶି' : 'Moon Rashi'}</span>
                <span className="font-medium text-slate-900">
                  {or ? RASHIS[activeDay.moonRashiIndex].or : RASHIS[activeDay.moonRashiIndex].en}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ରାହୁ କାଳ (ବର୍ଜ୍ୟ)' : 'Rahu Kalam'}</span>
                <span className="font-data text-rose-700 font-medium">
                  {activeDay.rahuKalam ? d(activeDay.rahuKalam) : '—'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">{or ? 'ଶିବ ବାସ (ରୁଦ୍ରାଭିଷେକ)' : 'Shiva Vasa'}</span>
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

            {/* Siddhi & Dosha summary */}
            {(activeDay.isAmritaSiddhi ||
              activeDay.isSarvarthaSiddhi ||
              activeDay.isPanchaka ||
              activeDay.isBhadraAtSunrise) && (
              <div className="border-t border-slate-100 pt-3 space-y-1.5 text-xs">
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
              <div className="grid grid-cols-1 gap-1">
                {purposes
                  .filter((p) => p.id !== 'all')
                  .map((p) => {
                    const ok =
                      activeDay.suitableFor[p.id as Exclude<MuhurtaPurpose, 'all'>];
                    return (
                      <div key={p.id} className="flex items-center justify-between gap-2">
                        <span className="text-slate-600">{or ? p.or : p.en}</span>
                        <span
                          className={`font-semibold ${
                            ok ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {ok ? (or ? 'ଶୁଭ' : 'Yes') : (or ? 'ନୁହେଁ' : 'No')}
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
