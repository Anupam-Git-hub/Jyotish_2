import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Menu,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { OrbitLoader } from './components/OrbitLoader.tsx';
import {
  formatDms,
  localizeDigits,
  type AyanamsaId,
  type BodyId,
  type ChartQueryInput,
  type ChartResponse,
  type NodeDisplayMode,
} from './shared/astronomy.ts';
import { computeSwissChart } from './shared/swissEngine.ts';
import {
  AYANAMSA_OPTIONS,
  BODY_LABELS,
  RASHIS,
  UI_TEXT,
  type Language,
} from './shared/i18n.ts';
import { PlaceSearchPicker } from './components/PlaceSearchPicker.tsx';
import { PurbaBharatiyaChart } from './components/PurbaBharatiyaChart.tsx';
import { DataTable } from './components/DataTable.tsx';
import { NavDrawer, type AppView } from './components/NavDrawer.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { PanjikaDayStrip } from './components/PanjikaDayStrip.tsx';
import { GandaMulaSection } from './components/GandaMulaSection.tsx';
import { YogaDetailsSection } from './components/YogaDetailsSection.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { TodayHomeView } from './components/TodayHomeView.tsx';
import { PATRIKA_TEXT } from './shared/patrikaI18n.ts';

const PersonPatrikaView = lazy(() =>
  import('./components/PersonPatrikaView.tsx').then((m) => ({ default: m.PersonPatrikaView }))
);
const JatakaView = lazy(() =>
  import('./components/JatakaView.tsx').then((m) => ({ default: m.JatakaView }))
);
const VimshottariDashaView = lazy(() =>
  import('./components/VimshottariDashaView.tsx').then((m) => ({ default: m.VimshottariDashaView }))
);
const VargasAndChalitView = lazy(() =>
  import('./components/VargasAndChalitView.tsx').then((m) => ({ default: m.VargasAndChalitView }))
);
const StrengthsAndAVView = lazy(() =>
  import('./components/StrengthsAndAVView.tsx').then((m) => ({ default: m.StrengthsAndAVView }))
);
const ExtendedPanchangaView = lazy(() =>
  import('./components/ExtendedPanchangaView.tsx').then((m) => ({ default: m.ExtendedPanchangaView }))
);
const TransitsAndDashasView = lazy(() =>
  import('./components/TransitsAndDashasView.tsx').then((m) => ({ default: m.TransitsAndDashasView }))
);
const GuidanceAndRemediesView = lazy(() =>
  import('./components/GuidanceAndRemediesView.tsx').then((m) => ({ default: m.GuidanceAndRemediesView }))
);
const MuhurtaCalendarView = lazy(() =>
  import('./components/MuhurtaCalendarView.tsx').then((m) => ({ default: m.MuhurtaCalendarView }))
);
const KundaliMatchingView = lazy(() =>
  import('./components/KundaliMatchingView.tsx').then((m) => ({ default: m.KundaliMatchingView }))
);
const MrutyuDoshaView = lazy(() =>
  import('./components/MrutyuDoshaView.tsx').then((m) => ({ default: m.MrutyuDoshaView }))
);
const AshubhaVarshaView = lazy(() =>
  import('./components/AshubhaVarshaView.tsx').then((m) => ({ default: m.AshubhaVarshaView }))
);
import { loadPersonProfiles } from './shared/profiles.ts';
import { computeVargaSign, type VargaId } from './shared/vargasAndConditions.ts';
import { SIGN_LORDS } from './shared/yogas.ts';

const LAGNA_SHADVARGA_ITEMS: ReadonlyArray<{
  id: VargaId;
  code: string;
  or: string;
  en: string;
}> = [
  { id: 'D1', code: 'D-1', or: 'କ୍ଷେତ୍ର', en: 'Kshetra' },
  { id: 'D2', code: 'D-2', or: 'ହୋରା', en: 'Hora' },
  { id: 'D3', code: 'D-3', or: 'ଦ୍ରେକାଣ', en: 'Drekkana' },
  { id: 'D9', code: 'D-9', or: 'ନବାଂଶ', en: 'Navamsa' },
  { id: 'D12', code: 'D-12', or: 'ଦ୍ୱାଦଶାଂଶ', en: 'Dwadasamsa' },
  { id: 'D30', code: 'D-30', or: 'ତ୍ରୀଶାଂଶ', en: 'Trimsamsha' },
];

interface FormState {
  date: string;
  time: string;
  tzOffsetHours: string;
  lat: string;
  lon: string;
  ayanamsa: AyanamsaId;
  customOffsetArcmin: number;
  includeNodes: boolean;
}

function getDefaultNowIst(): { date: string; time: string } {
  // Default to current moment in IST (+05:30)
  const istMs = Date.now() + 5.5 * 3600 * 1000;
  const ist = new Date(istMs);
  const date = ist.toISOString().slice(0, 10);
  const time = ist.toISOString().slice(11, 19);
  return { date, time };
}

export default function App() {
  const initialNow = useRef(getDefaultNowIst()).current;

  const DEFAULTS_VERSION = '2';
  const ensureDefaultsMigrated = (() => {
    let checked = false;
    return () => {
      if (checked || typeof window === 'undefined' || !window.localStorage) return;
      checked = true;
      try {
        if (window.localStorage.getItem('jyotish_defaults_v') !== DEFAULTS_VERSION) {
          window.localStorage.setItem('jyotish_lang', JSON.stringify('or'));
          window.localStorage.setItem('jyotish_odia_digits', JSON.stringify(true));
          window.localStorage.setItem('jyotish_node_mode', JSON.stringify('mean'));
          window.localStorage.setItem('jyotish_defaults_v', DEFAULTS_VERSION);
        }
      } catch {
        // Ignore storage quota errors
      }
    };
  })();

  const readSavedSetting = <T,>(key: string, fallback: T): T => {
    ensureDefaultsMigrated();
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  };

  const [lang, setLang] = useState<Language>(() => {
    const saved = readSavedSetting<string>('jyotish_lang', 'or');
    return saved === 'en' ? 'en' : 'or';
  });
  const [useOdiaDigits, setUseOdiaDigits] = useState<boolean>(() =>
    readSavedSetting<boolean>('jyotish_odia_digits', true)
  );
  const [nodeMode, setNodeMode] = useState<NodeDisplayMode>(() => {
    const saved = readSavedSetting<string>('jyotish_node_mode', 'mean');
    return saved === 'both' || saved === 'true' ? saved : 'mean';
  });
  const [showHouseNumbers, setShowHouseNumbers] = useState<boolean>(() =>
    readSavedSetting<boolean>('jyotish_house_numbers', true)
  );
  const [allowAutoFillFromChart, setAllowAutoFillFromChart] = useState<boolean>(() =>
    readSavedSetting<boolean>('jyotish_allow_autofill_from_chart', false)
  );
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [selectedBodyId, setSelectedBodyId] = useState<BodyId | null>(null);
  const [selectedYogaId, setSelectedYogaId] = useState<string | null>(null);
  const [highlightedYogaBodies, setHighlightedYogaBodies] = useState<BodyId[]>([]);
  const [activeView, setActiveView] = useState<AppView>('today');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [savedProfilesCount, setSavedProfilesCount] = useState<number>(
    () => loadPersonProfiles().length
  );
  const [patrikaGenerateTrigger, setPatrikaGenerateTrigger] = useState<number>(0);
  const [dashaCalculateTrigger, setDashaCalculateTrigger] = useState<number>(0);

  const [form, setForm] = useState<FormState>({
    date: initialNow.date,
    time: initialNow.time,
    tzOffsetHours: '5.5',
    lat: '20.2961',
    lon: '85.8245',
    ayanamsa: 'lahiri',
    customOffsetArcmin: 0,
    includeNodes: true,
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('jyotish_lang', JSON.stringify(lang));
      window.localStorage.setItem('jyotish_odia_digits', JSON.stringify(useOdiaDigits));
      window.localStorage.setItem('jyotish_node_mode', JSON.stringify(nodeMode));
      window.localStorage.setItem('jyotish_house_numbers', JSON.stringify(showHouseNumbers));
      window.localStorage.setItem(
        'jyotish_allow_autofill_from_chart',
        JSON.stringify(allowAutoFillFromChart)
      );
      window.localStorage.setItem('jyotish_defaults_v', DEFAULTS_VERSION);
    } catch {
      // Ignore storage quota errors
    }
  }, [lang, useOdiaDigits, nodeMode, showHouseNumbers, allowAutoFillFromChart]);

  const [chart, setChart] = useState<ChartResponse | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const t = UI_TEXT[lang];
  const d = (val: string | number) => localizeDigits(val, useOdiaDigits);

  // Sync <html lang> dynamically when toggling Odia / English
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const toQueryInput = useCallback((state: FormState): ChartQueryInput => {
    const customOffsetDeg =
      state.ayanamsa === 'biraja_custom' ? state.customOffsetArcmin / 60 : 0;
    return {
      date: state.date,
      time: state.time.length === 5 ? `${state.time}:00` : state.time,
      tzOffsetHours: Number(state.tzOffsetHours),
      lat: Number(state.lat),
      lon: Number(state.lon),
      ayanamsa: state.ayanamsa,
      customOffsetDeg,
      includeNodes: state.includeNodes,
    };
  }, []);

  const fetchSwissChart = useCallback(
    async (target: FormState) => {
      setIsBusy(true);
      try {
        // Runs 100% statically in the browser via swisseph-wasm (no backend required)
        const result = await computeSwissChart(toQueryInput(target));
        setChart(result);
        setSelectedBodyId(null);
        setSelectedYogaId(null);
        setHighlightedYogaBodies([]);
      } finally {
        setIsBusy(false);
      }
    },
    [toQueryInput]
  );

  const validateForm = useCallback(
    (target: FormState): boolean => {
      const latNum = Number(target.lat);
      const lonNum = Number(target.lon);
      const tzNum = Number(target.tzOffsetHours);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(target.date) ||
        !/^\d{2}:\d{2}(:\d{2})?$/.test(target.time) ||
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
        setErrorMsg(t.errorInvalid);
        return false;
      }
      return true;
    },
    [t.errorInvalid]
  );

  const generateChart = useCallback(
    (overrideState?: FormState) => {
      const target = overrideState ?? form;
      if (!validateForm(target)) return;

      setErrorMsg(null);
      fetchSwissChart(target).catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : t.errorServer);
      });
    },
    [fetchSwissChart, form, t.errorServer, validateForm]
  );

  // Initial load with static Swiss Ephemeris (works offline & on Cloudflare Pages without a backend)
  useEffect(() => {
    generateChart(form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    generateChart();
  };

  const handleUseNow = () => {
    const now = getDefaultNowIst();
    const updated: FormState = {
      ...form,
      date: now.date,
      time: now.time,
      tzOffsetHours: '5.5',
    };
    setForm(updated);
    generateChart(updated);
  };

  const handleCitySelect = (lat: number, lon: number, tzOffsetHours: number) => {
    setForm((prev) => ({
      ...prev,
      lat: lat.toFixed(4),
      lon: lon.toFixed(4),
      tzOffsetHours: String(tzOffsetHours),
    }));
  };

  const handleExportSvg = () => {
    const targetRef = svgRef.current;
    if (!targetRef || !chart) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(targetRef);
    const blob = new Blob(
      ['<?xml version="1.0" encoding="UTF-8"?>\n', source],
      { type: 'image/svg+xml;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `purba-bharatiya-lagna-swiss-${chart.input.date}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    if (!chart) return;
    const blob = new Blob([JSON.stringify(chart, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `purba-bharatiya-lagna-swiss-${chart.input.date}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeAyanamsaMeta = AYANAMSA_OPTIONS.find((a) => a.id === form.ayanamsa);

  const navigateToView = useCallback((view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  type NavCategoryId =
    | 'today_cat'
    | 'patrika_cat'
    | 'charts_cat'
    | 'panchanga_cat'
    | 'guidance_cat'
    | 'ashubha_cat';

  const navCategories: ReadonlyArray<{
    id: NavCategoryId;
    label: string;
    views: ReadonlyArray<{ id: AppView; label: string }>;
  }> = [
    {
      id: 'today_cat',
      label: lang === 'or' ? 'ଆଜି (ମୂଳ)' : 'Today',
      views: [{ id: 'today', label: lang === 'or' ? 'ଆଜି' : 'Today' }],
    },
    {
      id: 'patrika_cat',
      label: lang === 'or' ? 'ପତ୍ରିକା ଓ ଜାତକ' : 'Patrika & Jataka',
      views: [
        { id: 'patrika', label: lang === 'or' ? 'ଜନ୍ମ ପତ୍ରିକା' : 'Janma Patrika' },
        { id: 'jataka', label: lang === 'or' ? 'ଜାତକ' : 'Jataka' },
      ],
    },
    {
      id: 'charts_cat',
      label: lang === 'or' ? 'ଲଗ୍ନ ଓ ବଳ' : 'Charts & Strengths',
      views: [
        { id: 'workbench', label: lang === 'or' ? 'ଲଗ୍ନ ଚକ୍ର' : 'Lagna Chart' },
        { id: 'vargas', label: lang === 'or' ? 'ବର୍ଗ ଓ ଭାବ' : 'Vargas & Bhava' },
        { id: 'strengths', label: lang === 'or' ? 'ଷଡ଼ବଳ ଓ AV' : 'Shadbala & AV' },
        { id: 'dasha', label: lang === 'or' ? 'ବିଂଶୋତ୍ତରୀ ଦଶା' : 'Vimshottari' },
      ],
    },
    {
      id: 'panchanga_cat',
      label: lang === 'or' ? 'ପଞ୍ଚାଙ୍ଗ ଓ ମୁହୂର୍ତ୍ତ' : 'Panchanga & Muhurta',
      views: [
        { id: 'panchanga', label: lang === 'or' ? 'ସୂକ୍ଷ୍ମ ପଞ୍ଚାଙ୍ଗ' : 'Exact Panchanga' },
        { id: 'muhurta', label: lang === 'or' ? 'ଶୁଭ ମୁହୂର୍ତ୍ତ କ୍ୟାଲେଣ୍ଡର' : 'Muhurta Calendar' },
        { id: 'mrutyu', label: lang === 'or' ? 'ମୃତ୍ୟୁ ଓ ପୁଷ୍କର ଦୋଷ' : 'Mrutyu & Pushkara' },
      ],
    },
    {
      id: 'guidance_cat',
      label: lang === 'or' ? 'ଫଳାଫଳ ଓ ମେଳକ' : 'Guidance & Matching',
      views: [
        { id: 'guidance', label: lang === 'or' ? 'ଫଳାଫଳ ଓ ଉପାୟ' : 'Guidance & Remedies' },
        { id: 'matching', label: lang === 'or' ? 'ବିବାହ ମେଳକ' : 'Kundali Matching' },
        { id: 'transits', label: lang === 'or' ? 'ଗୋଚର ଓ ଅତିରିକ୍ତ ଦଶା' : 'Transits & Dashas' },
      ],
    },
    {
      id: 'ashubha_cat',
      label: lang === 'or' ? 'ଅଶୁଭ ବର୍ଷ (ନକ୍ଷତ୍ର)' : 'Inauspicious Years',
      views: [
        { id: 'ashubha', label: lang === 'or' ? 'ଅଶୁଭ ବର୍ଷ (ନକ୍ଷତ୍ର)' : 'Inauspicious Years' },
      ],
    },
  ];

  const activeCategory =
    navCategories.find((cat) => cat.views.some((v) => v.id === activeView)) ??
    navCategories[0];
  const visibleSubTabs = activeCategory.views;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#0F172A] print:min-h-0 print:block print:bg-white">
      <NavDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeView={activeView}
        onSelectView={navigateToView}
        lang={lang}
        useOdiaDigits={useOdiaDigits}
        savedProfilesCount={savedProfilesCount}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        lang={lang}
        onChangeLang={setLang}
        useOdiaDigits={useOdiaDigits}
        onChangeOdiaDigits={setUseOdiaDigits}
        nodeMode={nodeMode}
        onChangeNodeMode={setNodeMode}
        showHouseNumbers={showHouseNumbers}
        onToggleHouseNumbers={() => setShowHouseNumbers((v) => !v)}
        allowAutoFillFromChart={allowAutoFillFromChart}
        onToggleAllowAutoFillFromChart={() => setAllowAutoFillFromChart((v) => !v)}
        onResetDefaults={() => {
          setLang('or');
          setUseOdiaDigits(true);
          setNodeMode('mean');
          setShowHouseNumbers(true);
          setAllowAutoFillFromChart(false);
        }}
      />

      {/* Strict 3-Zone Top Bar Contract with Left Hamburger Trigger */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2 sm:gap-8">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 md:flex-initial">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={PATRIKA_TEXT[lang].menuOpenLabel}
              className="w-9 h-9 sm:w-10 sm:h-10 -ml-1 rounded-md flex items-center justify-center text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => navigateToView('today')}
              className="flex items-center gap-2 text-[15px] sm:text-lg font-bold tracking-tight text-slate-900 font-display-odia text-left min-w-0 cursor-pointer"
            >
              <img
                src="/assets/aistudio/app_logo_1_c342b587.png"
                alt={t.brand}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-[22%] object-cover shrink-0 shadow-xs"
              />
              <span className="truncate">{t.brand}</span>
            </button>
          </div>

          {activeView === 'workbench' ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <a
                href="#chart-stage"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navChart}
              </a>
              <a
                href="#positions"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navTable}
              </a>
              <a
                href="#yogas"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {lang === 'or' ? 'ଯୋଗ' : 'Yogas'}
              </a>
              <a
                href="#parameters"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navAstro}
              </a>
              <a
                href="#methodology"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navMethod}
              </a>
            </nav>
          ) : activeView === 'patrika' ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <a
                href="#patrika-form"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {lang === 'or' ? 'ମାନୁଆଲ୍ ବିବରଣୀ' : 'Manual Entry'}
              </a>
              <a
                href="#patrika-sheet"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {PATRIKA_TEXT[lang].docTitle}
              </a>
            </nav>
          ) : activeView === 'jataka' ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <span className="text-slate-800 whitespace-nowrap shrink-0 font-display-odia">
                {lang === 'or' ? 'ଜାତକ (ଏଡିଟେବୁଲ୍ ଫର୍ମ)' : 'Jataka (Editable Form)'}
              </span>
            </nav>
          ) : (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <span className="text-slate-800 whitespace-nowrap shrink-0">
                {activeView === 'today'
                  ? lang === 'or' ? 'ଆଜିର ସାରାଂଶ' : 'Today Summary'
                  : activeView === 'dasha'
                    ? PATRIKA_TEXT[lang].menuDashaTitle
                    : activeView === 'vargas'
                      ? lang === 'or' ? 'ବର୍ଗ ଚକ୍ର ଓ ଭାବ ଚଳିତ' : 'Vargas & Bhava Chalit'
                      : activeView === 'strengths'
                        ? lang === 'or' ? 'ଷଡ଼ବଳ ଓ ଅଷ୍ଟକବର୍ଗ' : 'Shadbala & Ashtakavarga'
                        : activeView === 'panchanga'
                          ? lang === 'or' ? 'ପଞ୍ଚାଙ୍ଗ ଓ ମୁହୂର୍ତ୍ତ' : 'Panchanga & Muhurta'
                          : activeView === 'muhurta'
                            ? lang === 'or' ? 'ଶୁଭ ମୁହୂର୍ତ୍ତ କ୍ୟାଲେଣ୍ଡର' : 'Muhurta Calendar'
                            : activeView === 'mrutyu'
                              ? lang === 'or' ? 'ମୃତ୍ୟୁ ଓ ପୁଷ୍କର ଦୋଷ' : 'Mrutyu & Pushkara Dosha'
                              : activeView === 'ashubha'
                                ? lang === 'or' ? 'ନକ୍ଷତ୍ର ଅନୁସାରେ ଅଶୁଭ ବର୍ଷ' : 'Inauspicious Years by Nakshatra'
                                : activeView === 'transits'
                                  ? lang === 'or' ? 'ଗୋଚର ଓ ଦଶା' : 'Transits & Dashas'
                                  : activeView === 'guidance'
                                    ? lang === 'or' ? 'ଫଳାଫଳ ଓ ଉପାୟ' : 'Guidance & Remedies'
                                    : lang === 'or' ? 'ବିବାହ ମେଳକ' : 'Kundali Matching'}
              </span>
            </nav>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={lang === 'or' ? 'ସେଟିଂସ୍' : 'Settings'}
              title={lang === 'or' ? 'ସେଟିଂସ୍' : 'Settings'}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-md flex items-center justify-center text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C]"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>

            {activeView !== 'today' &&
              activeView !== 'patrika' &&
              activeView !== 'jataka' &&
              activeView !== 'muhurta' &&
              activeView !== 'mrutyu' &&
              activeView !== 'ashubha' &&
              activeView !== 'matching' && (
              <button
                type="button"
                onClick={() => {
                  if (activeView === 'dasha') {
                    setDashaCalculateTrigger((n) => n + 1);
                  } else {
                    generateChart();
                  }
                }}
                disabled={activeView === 'workbench' && isBusy}
                className="px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 sm:gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C]"
              >
                {activeView === 'workbench' && isBusy ? (
                  <OrbitLoader size="xs" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {activeView === 'dasha'
                    ? lang === 'or'
                      ? 'ଦଶା ଗଣନା'
                      : 'Calculate'
                    : isBusy
                      ? t.generatingBtn
                      : t.generateBtn}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Grouped 5-Category Navigation Bar + Sub-Tabs */}
      <div className="no-print bg-white border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="flex items-center gap-1 overflow-x-auto max-w-full" role="tablist" aria-label="Workspace categories">
              {navCategories.map((cat) => {
                const active = activeCategory.id === cat.id;
                const firstView = cat.views[0].id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => navigateToView(firstView)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#C2410C] text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {visibleSubTabs.length > 1 && (
            <div className="flex items-center gap-1.5 pb-2 pt-1 border-t border-slate-100 overflow-x-auto">
              {visibleSubTabs.map((tab) => {
                const isSubActive = activeView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => navigateToView(tab.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSubActive
                        ? 'bg-orange-50 text-[#9A3412] border border-orange-200'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-3 sm:px-5 py-5 sm:py-8 space-y-8 sm:space-y-10 patrika-print-root">
        {activeView === 'today' && (
          <TodayHomeView
            chart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
            onNavigate={navigateToView}
          />
        )}
        <Suspense
          fallback={
            <div className="py-20 flex items-center justify-center">
              <OrbitLoader
                size="md"
                label={lang === 'or' ? 'ଲୋଡ୍ ହେଉଛି...' : 'Loading...'}
              />
            </div>
          }
        >
        {activeView === 'patrika' && (
          <PersonPatrikaView
            lang={lang}
            onChangeLang={setLang}
            useOdiaDigits={useOdiaDigits}
            onChangeOdiaDigits={setUseOdiaDigits}
            nodeMode={nodeMode}
            onChangeNodeMode={setNodeMode}
            showHouseNumbers={showHouseNumbers}
            onToggleHouseNumbers={() => setShowHouseNumbers((v) => !v)}
            onProfilesCountChange={setSavedProfilesCount}
            generateTrigger={patrikaGenerateTrigger}
            allowAutoFillFromChart={allowAutoFillFromChart}
            activeChart={chart}
          />
        )}

        {activeView === 'jataka' && (
          <JatakaView
            lang={lang}
            useOdiaDigits={useOdiaDigits}
            showHouseNumbers={showHouseNumbers}
            allowAutoFillFromChart={allowAutoFillFromChart}
            activeChart={chart}
          />
        )}

        {activeView === 'dasha' && (
          <VimshottariDashaView
            lang={lang}
            onChangeLang={setLang}
            useOdiaDigits={useOdiaDigits}
            onChangeOdiaDigits={setUseOdiaDigits}
            calculateTrigger={dashaCalculateTrigger}
          />
        )}

        {activeView === 'vargas' && (
          <VargasAndChalitView
            chart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
            nodeMode={nodeMode}
            showHouseNumbers={showHouseNumbers}
            onGoToWorkbench={() => navigateToView('workbench')}
            onGenerateNow={() => generateChart()}
          />
        )}

        {activeView === 'strengths' && (
          <StrengthsAndAVView
            chart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
            onGoToWorkbench={() => navigateToView('workbench')}
            onGenerateNow={() => generateChart()}
          />
        )}

        {activeView === 'panchanga' && (
          <ExtendedPanchangaView
            chart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
            onGoToWorkbench={() => navigateToView('workbench')}
            onGenerateNow={() => generateChart()}
            onOpenMuhurta={() => navigateToView('muhurta')}
          />
        )}

        {activeView === 'muhurta' && (
          <MuhurtaCalendarView
            chart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
          />
        )}

        {activeView === 'mrutyu' && (
          <MrutyuDoshaView
            chart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
          />
        )}

        {activeView === 'transits' && (
          <TransitsAndDashasView
            chart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
            onGoToWorkbench={() => navigateToView('workbench')}
            onGenerateNow={() => generateChart()}
          />
        )}

        {activeView === 'guidance' && (
          <GuidanceAndRemediesView
            chart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
            nodeMode={nodeMode}
            onGoToWorkbench={() => navigateToView('workbench')}
            onGenerateNow={() => generateChart()}
          />
        )}

        {activeView === 'matching' && (
          <KundaliMatchingView
            activeChart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
          />
        )}

        {activeView === 'ashubha' && (
          <AshubhaVarshaView
            chart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
          />
        )}
        </Suspense>

        <div className={activeView === 'workbench' ? 'space-y-10 no-print' : 'hidden no-print'}>
        {/* Intro Heading & Interactive Display Controls Toolbar */}
        <section className="flex flex-col gap-6 border-b border-slate-200 pb-6">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-slate-500">{t.eyebrow}</p>
            <h1 className="mt-2 text-[clamp(1.65rem,3vw,2.35rem)] font-bold leading-tight text-slate-900 font-display-odia [text-wrap:balance]">
              {t.heroTitle}
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-2xl leading-relaxed">
              {t.heroSubtitle}
            </p>
          </div>

          {/* Export Actions (All settings live inside the header Gear icon) */}
          {chart && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleExportSvg}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.exportSvg}</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>{t.exportJson}</span>
              </button>
            </div>
          )}
        </section>

        {/* Asymmetric Split Console: Left Parameter Form + Right Dominant SVG Chart Stage */}
        <section
          id="chart-stage"
          className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-8 items-start"
        >
          {/* Left Parameter Column */}
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-md p-5 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-semibold text-slate-900 font-display-odia">
                {t.formHeading}
              </h2>
              <button
                type="button"
                onClick={handleUseNow}
                className="text-xs font-medium text-[#C2410C] hover:text-[#9A3412] cursor-pointer whitespace-nowrap"
              >
                {t.nowBtn}
              </button>
            </div>

            {/* Birth Place Search (Offline list + Live online lookup) */}
            <PlaceSearchPicker
              lang={lang}
              label={t.cityPresetsLabel}
              currentLat={form.lat}
              currentLon={form.lon}
              onSelect={(place) =>
                handleCitySelect(place.lat, place.lon, place.tzOffsetHours)
              }
            />

            {/* Date & Time */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="input-date"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  {t.dateLabel}
                </label>
                <input
                  id="input-date"
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                  required
                  className="w-full min-w-0 px-3 py-2 text-sm font-data bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
                />
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="input-time"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  {t.timeLabel}
                </label>
                <input
                  id="input-time"
                  type="time"
                  step="1"
                  value={form.time}
                  onChange={(e) => setForm((p) => ({ ...p, time: e.target.value }))}
                  required
                  className="w-full min-w-0 px-3 py-2 text-sm font-data bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
                />
              </div>
            </div>

            {/* Timezone Offset */}
            <div>
              <label
                htmlFor="input-tz"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {t.tzLabel}
              </label>
              <input
                id="input-tz"
                type="number"
                step="0.25"
                min="-14"
                max="14"
                value={form.tzOffsetHours}
                onChange={(e) =>
                  setForm((p) => ({ ...p, tzOffsetHours: e.target.value }))
                }
                required
                className="w-full px-3 py-2 text-sm font-data bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
              />
            </div>

            {/* Latitude & Longitude */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="input-lat"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  {t.latLabel}
                </label>
                <input
                  id="input-lat"
                  type="number"
                  step="0.0001"
                  min="-90"
                  max="90"
                  value={form.lat}
                  onChange={(e) => setForm((p) => ({ ...p, lat: e.target.value }))}
                  required
                  className="w-full px-3 py-2 text-sm font-data bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
                />
              </div>
              <div>
                <label
                  htmlFor="input-lon"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  {t.lonLabel}
                </label>
                <input
                  id="input-lon"
                  type="number"
                  step="0.0001"
                  min="-180"
                  max="180"
                  value={form.lon}
                  onChange={(e) => setForm((p) => ({ ...p, lon: e.target.value }))}
                  required
                  className="w-full px-3 py-2 text-sm font-data bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
                />
              </div>
            </div>

            {/* Ayanamsa Selector */}
            <div>
              <label
                htmlFor="input-ayanamsa"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {t.ayanamsaLabel}
              </label>
              <select
                id="input-ayanamsa"
                value={form.ayanamsa}
                onChange={(e) =>
                  setForm((p) => ({ ...p, ayanamsa: e.target.value as AyanamsaId }))
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C]"
              >
                {AYANAMSA_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {lang === 'or' ? opt.or : opt.en}
                  </option>
                ))}
              </select>
              {activeAyanamsaMeta && (
                <p className="mt-1 text-xs text-slate-500">
                  {lang === 'or'
                    ? activeAyanamsaMeta.descOr
                    : activeAyanamsaMeta.descEn}
                </p>
              )}
            </div>

            {/* Biraja / Odia Panjika Calibration Slider (±5° = ±300′) */}
            {form.ayanamsa === 'biraja_custom' && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="biraja-slider"
                    className="text-xs font-semibold text-slate-800"
                  >
                    {t.customOffsetLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({ ...p, customOffsetArcmin: 0 }))
                    }
                    className="text-[11px] font-medium text-[#C2410C] cursor-pointer"
                  >
                    {t.resetOffset}
                  </button>
                </div>
                <input
                  id="biraja-slider"
                  type="range"
                  min="-300"
                  max="300"
                  step="0.5"
                  value={form.customOffsetArcmin}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customOffsetArcmin: Number(e.target.value),
                    }))
                  }
                  className="w-full calibration-slider"
                />
                <div className="flex items-center justify-between gap-2 text-xs font-data text-slate-700">
                  <div className="flex items-center gap-1.5">
                    <input
                      aria-label={t.customOffsetLabel}
                      type="number"
                      min="-300"
                      max="300"
                      step="0.5"
                      value={form.customOffsetArcmin}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        if (!Number.isFinite(raw)) return;
                        const clamped = Math.max(-300, Math.min(300, raw));
                        setForm((p) => ({ ...p, customOffsetArcmin: clamped }));
                      }}
                      className="w-20 px-2 py-1 text-xs font-data bg-white border border-slate-300 rounded focus-visible:outline-2 focus-visible:outline-[#C2410C]"
                    />
                    <span>′</span>
                  </div>
                  <span className="text-slate-500">
                    ({d(`${form.customOffsetArcmin >= 0 ? '+' : ''}${(form.customOffsetArcmin / 60).toFixed(4)}°`)})
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-data text-slate-400">
                  <span>{d('-300′ (-5°)')}</span>
                  <span>{d('0′')}</span>
                  <span>{d('+300′ (+5°)')}</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {t.customOffsetHint}
                </p>
              </div>
            )}

            {/* Nodes Control */}
            <div className="space-y-2.5 pt-1 border-t border-slate-100">
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.includeNodes}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, includeNodes: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#C2410C] rounded"
                />
                <span>{t.includeNodesLabel}</span>
              </label>
            </div>

            {/* Error Notice */}
            {errorMsg && (
              <div
                role="alert"
                className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 rounded-md transition-colors cursor-pointer flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C]"
            >
              {isBusy ? <OrbitLoader size="xs" /> : null}
              <span>{isBusy ? t.generatingBtn : t.generateBtn}</span>
            </button>
          </form>

          {/* Right Dominant Chart Stage */}
          <div className="flex flex-col items-center w-full space-y-4">
            {/* Swiss Ephemeris Source Banner */}
            {chart && (
              <div
                className={`w-full max-w-[620px] px-4 py-2.5 rounded-md border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  chart.ephemerisSource === 'swisseph-moseph'
                    ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 font-medium">
                  {chart.ephemerisSource === 'swisseph-moseph' ? (
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                  )}
                  <span>
                    {chart.ephemerisSource === 'swisseph-moseph'
                      ? t.sourceSwissMoseph
                      : t.sourceSwissVerified}
                  </span>
                </div>
                <span className="font-data text-[11px] text-slate-500">
                  {t.staticTag}
                </span>
              </div>
            )}

            {/* Polar Warning Banner */}
            {chart?.polarWarning && (
              <div className="w-full max-w-[620px] px-4 py-2 rounded-md border border-amber-300 bg-amber-50 text-amber-900 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{t.polarWarning}</span>
              </div>
            )}

            {/* Main SVG Chart */}
            {chart ? (
              <PurbaBharatiyaChart
                chart={chart}
                lang={lang}
                useOdiaDigits={useOdiaDigits}
                showHouseNumbers={showHouseNumbers}
                nodeMode={nodeMode}
                selectedBodyId={selectedBodyId}
                highlightedBodyIds={highlightedYogaBodies}
                onSelectBody={(id) => {
                  setSelectedBodyId(id);
                  if (id !== null) {
                    setSelectedYogaId(null);
                    setHighlightedYogaBodies([]);
                  }
                }}
                svgRef={svgRef}
              />
            ) : (
              <div className="w-full max-w-[620px] aspect-square bg-white border border-slate-200 rounded-md flex flex-col items-center justify-center p-8 text-center text-sm text-slate-500 gap-3">
                {isBusy ? (
                  <OrbitLoader size="lg" label={t.swissComputing} />
                ) : (
                  <span>{t.emptyChart}</span>
                )}
              </div>
            )}
            {/* Lagna Shadvarga Summary (Kshetra, Hora, Drekkana, Navamsa, Dwadasamsa, Trimsamsha) */}
            {chart && (
              <section
                id="lagna-shadvarga"
                aria-label={lang === 'or' ? 'ଲଗ୍ନ ଷଡ଼ବର୍ଗ' : 'Lagna Shadvarga'}
                className="w-full max-w-[620px] bg-white border border-slate-200 rounded-md overflow-hidden"
              >
                <div className="px-3.5 py-2 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
                  <h3 className="text-xs font-semibold text-slate-900 font-display-odia">
                    {lang === 'or' ? 'ଲଗ୍ନ ଷଡ଼ବର୍ଗ (ରାଶି ଓ ଅଧିପତି)' : 'Lagna Shadvarga (Sign & Lord)'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => navigateToView('vargas')}
                    className="text-[11px] font-medium text-[#C2410C] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'or' ? 'ସମସ୍ତ ବର୍ଗଚକ୍ର →' : 'All Vargas →'}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-slate-200">
                  {LAGNA_SHADVARGA_ITEMS.map((item) => {
                    const signIdx = computeVargaSign(chart.lagna.siderealLon, item.id);
                    const lordId = SIGN_LORDS[signIdx];
                    const lordLabel =
                      lang === 'or'
                        ? BODY_LABELS[lordId].or.split(' ')[0]
                        : BODY_LABELS[lordId].en.split(' ')[0];
                    const rashiLabel =
                      lang === 'or'
                        ? RASHIS[signIdx].or
                        : RASHIS[signIdx].en.split(' ')[0];
                    const isPrimary = item.id === 'D1';
                    return (
                      <div key={item.id} className="bg-white px-3 py-2.5">
                        <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500">
                          <span className="font-display-odia truncate">
                            {lang === 'or' ? item.or : item.en}
                          </span>
                          <span className="font-data tabular-nums text-[10px] text-slate-400 shrink-0">
                            {d(item.code)}
                          </span>
                        </div>
                        <div
                          className={`mt-0.5 text-sm font-semibold font-display-odia leading-tight ${
                            isPrimary ? 'text-[#C2410C]' : 'text-slate-900'
                          }`}
                        >
                          {lordLabel}
                        </div>
                        <div className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5 truncate">
                          <span>{rashiLabel}</span>
                          {isPrimary && (
                            <span className="font-data tabular-nums text-slate-500">
                              · {d(formatDms(chart.lagna.degInSign))}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
            {/* Quick Workflow Links Below Main Chart */}
            {chart && (
              <div className="w-full max-w-[620px] flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigateToView('guidance')}
                  className="px-3 py-1.5 text-xs font-semibold text-[#C2410C] bg-white border border-orange-200 hover:bg-orange-50/70 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'or' ? 'ଫଳାଫଳ ଓ ଉପାୟ ଦେଖନ୍ତୁ' : 'View Career & Remedies'}
                </button>
                <button
                  type="button"
                  onClick={() => navigateToView('muhurta')}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'or' ? 'ଶୁଭ ମୁହୂର୍ତ୍ତ କ୍ୟାଲେଣ୍ଡର' : 'Muhurta Calendar'}
                </button>
                <button
                  type="button"
                  onClick={() => navigateToView('matching')}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'or' ? 'ବିବାହ ମେଳକ' : 'Kundali Matching'}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Daily Panjika Timing: Sunrise, Sunset & Nakshatra Start-to-End */}
        <PanjikaDayStrip
          date={form.date}
          time={form.time}
          tzOffsetHours={Number(form.tzOffsetHours)}
          lat={Number(form.lat)}
          lon={Number(form.lon)}
          ayanamsa={form.ayanamsa}
          customOffsetArcmin={form.customOffsetArcmin}
          lang={lang}
          useOdiaDigits={useOdiaDigits}
          onUseSunrise={(sunriseTime) => {
            const updated: FormState = { ...form, time: sunriseTime };
            setForm(updated);
            generateChart(updated);
          }}
        />

        {/* Ganda Mula, Abhukta Mula, Tithi & Lagna Gandanta Analyzer */}
        <GandaMulaSection
          date={form.date}
          time={form.time}
          tzOffsetHours={Number(form.tzOffsetHours)}
          lat={Number(form.lat)}
          lon={Number(form.lon)}
          ayanamsa={form.ayanamsa}
          customOffsetArcmin={form.customOffsetArcmin}
          lang={lang}
          useOdiaDigits={useOdiaDigits}
        />

        {/* Full-Width Astronomical Reference Summary Strip */}
        {chart && (
          <section id="parameters" className="w-full">
            <h2 className="text-lg font-semibold text-slate-900 font-display-odia mb-3">
              {t.astroSummaryTitle}
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
              <div className="bg-white p-4">
                <div className="text-[11px] text-slate-500">{t.lblLagnaRashi}</div>
                <div className="mt-1 text-base font-semibold text-[#C2410C]">
                  {lang === 'or'
                    ? RASHIS[chart.lagna.rashiIndex].or
                    : RASHIS[chart.lagna.rashiIndex].en.split(' ')[0]}
                </div>
                <div className="text-xs font-data text-slate-600">
                  {d(formatDms(chart.lagna.degInSign))}
                </div>
              </div>

              <div className="bg-white p-4">
                <div className="text-[11px] text-slate-500">{t.lblUtc}</div>
                <div className="mt-1 text-xs font-semibold font-data text-slate-900 break-all">
                  {d(chart.utcIso.replace('T', ' ').slice(0, 19))}Z
                </div>
              </div>

              <div className="bg-white p-4">
                <div className="text-[11px] text-slate-500">{t.lblJd}</div>
                <div className="mt-1 text-sm font-semibold font-data text-slate-900">
                  {d(chart.julianDayUT.toFixed(6))}
                </div>
              </div>

              <div className="bg-white p-4">
                <div className="text-[11px] text-slate-500">{t.lblSiderealTime}</div>
                <div className="mt-1 text-xs font-semibold font-data text-slate-900">
                  {d(`${chart.gmstDeg.toFixed(3)}°`)} / {d(`${chart.lstDeg.toFixed(3)}°`)}
                </div>
              </div>

              <div className="bg-white p-4">
                <div className="text-[11px] text-slate-500">{t.lblObliquity}</div>
                <div className="mt-1 text-sm font-semibold font-data text-slate-900">
                  {d(formatDms(chart.trueObliquityDeg))}
                </div>
              </div>

              <div className="bg-white p-4">
                <div className="text-[11px] text-slate-500">{t.lblAyanamsa}</div>
                <div className="mt-1 text-sm font-semibold font-data text-slate-900">
                  {d(formatDms(chart.ayanamsaTotalDeg))}
                </div>
                {chart.customOffsetDeg !== 0 && (
                  <div className="text-[11px] font-data text-slate-500">
                    Δ {d(`${(chart.customOffsetDeg * 60 >= 0 ? '+' : '')}${(chart.customOffsetDeg * 60).toFixed(1)}′`)}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Data Table showing Lagna, 7 Grahas, AND both Mean/True Rahu & Ketu */}
        {chart && (
          <DataTable
            chart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
            nodeMode={nodeMode}
            selectedBodyId={selectedBodyId}
            onSelectBody={(id) => {
              setSelectedBodyId(id);
              if (id !== null) {
                setSelectedYogaId(null);
                setHighlightedYogaBodies([]);
              }
            }}
          />
        )}

        {/* Bilingual Vedic Yoga & Dosha Analysis Panel (including Mangalika Dosha) */}
        {chart && (
          <YogaDetailsSection
            chart={chart}
            lang={lang}
            useOdiaDigits={useOdiaDigits}
            nodeMode={nodeMode}
            selectedYogaId={selectedYogaId}
            onSelectYoga={(yogaId, bodies) => {
              setSelectedBodyId(null);
              setSelectedYogaId(yogaId);
              setHighlightedYogaBodies(bodies);
            }}
            onJumpToChart={() => {
              document
                .getElementById('chart-stage')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />
        )}

        {/* Methodology & Biraja Panjika Note */}
        <section
          id="methodology"
          className="border-t border-slate-200 pt-8"
        >
          <h2 className="text-lg font-semibold text-slate-900 font-display-odia mb-4">
            {t.methodTitle}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-slate-600 leading-relaxed">
            <p>{t.methodNote1}</p>
            <p>{t.methodNote2}</p>
            <p>{t.methodNote3}</p>
          </div>
        </section>
        </div>
      </main>

      <footer className="no-print border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-5 py-5 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-3">
          <span>{t.footerText}</span>
          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton lang={lang} variant="compact" />
            <span>
              {lang === 'or' ? 'ଓଡ଼ିଆ ଓ English' : 'Odia & English'} ·{' '}
              {useOdiaDigits ? '୧୨୩' : '123'}
            </span>
          </div>
        </div>
      </footer>
      <OfflineIndicator lang={lang} />
    </div>
  );
}
