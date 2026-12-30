import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Globe, Loader2, MapPin, Search, X } from 'lucide-react';
import { CITY_PRESETS, type Language } from '../shared/i18n.ts';
import {
  savePlaceToCache,
  searchPlacesOffline,
  searchPlacesOnline,
  type PlaceResult,
} from '../shared/geocoding.ts';

interface PlaceSearchPickerProps {
  lang: Language;
  label?: string;
  placeholder?: string;
  currentLat?: number | string;
  currentLon?: number | string;
  compact?: boolean;
  showQuickChips?: boolean;
  className?: string;
  onSelect: (place: PlaceResult) => void;
}

const QUICK_CHIP_IDS = [
  'bhubaneswar',
  'cuttack',
  'puri',
  'jajpur',
  'sambalpur',
  'berhampur',
] as const;

function formatUtcOffset(offsetHours: number): string {
  const sign = offsetHours >= 0 ? '+' : '-';
  const abs = Math.abs(offsetHours);
  const whole = Math.floor(abs);
  const mins = Math.round((abs - whole) * 60);
  if (mins === 0) return `UTC${sign}${whole}`;
  return `UTC${sign}${whole}:${String(mins).padStart(2, '0')}`;
}

export function PlaceSearchPicker({
  lang,
  label,
  placeholder,
  currentLat,
  currentLon,
  compact = false,
  showQuickChips,
  className = '',
  onSelect,
}: PlaceSearchPickerProps) {
  const or = lang === 'or';
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [onlineResults, setOnlineResults] = useState<PlaceResult[]>([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [onlineSearchedQuery, setOnlineSearchedQuery] = useState('');
  const [onlineError, setOnlineError] = useState(false);
  const [cacheVersion, setCacheVersion] = useState(0);

  const renderChips = showQuickChips ?? !compact;

  const quickChips = useMemo(() => {
    return QUICK_CHIP_IDS.map((id) => CITY_PRESETS.find((c) => c.id === id)).filter(
      (c): c is (typeof CITY_PRESETS)[number] => Boolean(c)
    );
  }, []);

  const offlineResults = useMemo(
    () => searchPlacesOffline(query, lang),
    // cacheVersion forces re-read of localStorage saved places after selection
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, lang, cacheVersion]
  );

  const mergedResults = useMemo(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return offlineResults;

    const dedupedOnline = onlineResults.filter(
      (on) =>
        !offlineResults.some(
          (off) =>
            Math.abs(off.lat - on.lat) < 0.03 &&
            Math.abs(off.lon - on.lon) < 0.03
        )
    );
    return [...offlineResults, ...dedupedOnline].slice(0, 18);
  }, [offlineResults, onlineResults, query]);

  const cancelPendingOnline = useCallback(() => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const runOnlineSearch = useCallback(
    async (rawQuery: string) => {
      const trimmed = rawQuery.trim();
      if (trimmed.length < 2) {
        setOnlineResults([]);
        setOnlineSearchedQuery('');
        setIsSearchingOnline(false);
        setOnlineError(false);
        return;
      }

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setIsSearchingOnline(true);
      setOnlineError(false);
      try {
        const results = await searchPlacesOnline(trimmed, controller.signal);
        if (controller.signal.aborted) return;
        setOnlineResults(results);
        setOnlineSearchedQuery(trimmed);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setOnlineResults([]);
        setOnlineSearchedQuery(trimmed);
        setOnlineError(true);
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingOnline(false);
        }
      }
    },
    []
  );

  // Debounced live online geocoding as the user types
  useEffect(() => {
    if (!open) return;
    cancelPendingOnline();

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setOnlineResults([]);
      setOnlineSearchedQuery('');
      setIsSearchingOnline(false);
      setOnlineError(false);
      return;
    }

    debounceRef.current = window.setTimeout(() => {
      void runOnlineSearch(trimmed);
    }, 380);

    return () => {
      cancelPendingOnline();
    };
  }, [query, open, cancelPendingOnline, runOnlineSearch]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  // Reset highlighted index when list changes
  useEffect(() => {
    setActiveIndex(-1);
  }, [query, onlineResults.length]);

  const handleSelect = (place: PlaceResult) => {
    cancelPendingOnline();
    savePlaceToCache(place);
    if (place.source !== 'offline') {
      setCacheVersion((v) => v + 1);
    }
    onSelect(place);
    setQuery(place.name);
    setOpen(false);
    setActiveIndex(-1);
    setOnlineResults([]);
    setOnlineSearchedQuery('');
    setIsSearchingOnline(false);
  };

  const handleClear = () => {
    cancelPendingOnline();
    setQuery('');
    setOnlineResults([]);
    setOnlineSearchedQuery('');
    setIsSearchingOnline(false);
    setOnlineError(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (mergedResults.length > 0) {
        setActiveIndex((prev) => (prev + 1) % mergedResults.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (mergedResults.length > 0) {
        setActiveIndex((prev) =>
          prev <= 0 ? mergedResults.length - 1 : prev - 1
        );
      }
    } else if (e.key === 'Enter') {
      if (open && activeIndex >= 0 && mergedResults[activeIndex]) {
        e.preventDefault();
        handleSelect(mergedResults[activeIndex]);
      } else if (query.trim().length >= 2) {
        // Prevent parent form submit and trigger immediate online search
        e.preventDefault();
        setOpen(true);
        cancelPendingOnline();
        void runOnlineSearch(query);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const resolvedLabel = label ?? (or ? 'ଜନ୍ମସ୍ଥାନ ଖୋଜନ୍ତୁ' : 'Search Birth Place');
  const resolvedPlaceholder =
    placeholder ??
    (or
      ? 'ସହର, ଜିଲ୍ଲା ବା ଗ୍ରାମ ଖୋଜନ୍ତୁ (ଉଦା. Jajpur, Puri, Delhi)...'
      : 'Search town, district or village (e.g. Jajpur, Puri, Delhi)...');

  const latNum = currentLat !== undefined && currentLat !== '' ? Number(currentLat) : NaN;
  const lonNum = currentLon !== undefined && currentLon !== '' ? Number(currentLon) : NaN;
  const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;

  const sourceLabel = (source: PlaceResult['source']) => {
    if (source === 'offline') return or ? 'ଅଫଲାଇନ୍' : 'Offline';
    if (source === 'saved') return or ? 'ସଂରକ୍ଷିତ' : 'Saved';
    return or ? 'ଅନଲାଇନ୍' : 'Online';
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {resolvedLabel && (
        <label
          htmlFor={inputId}
          className={`block font-medium text-slate-600 mb-1 ${
            compact ? 'text-[11px]' : 'text-xs'
          }`}
        >
          {resolvedLabel}
        </label>
      )}

      <div className="relative">
        <Search
          className={`absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none ${
            compact ? 'w-3.5 h-3.5' : 'w-4 h-4'
          }`}
        />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={resolvedPlaceholder}
          autoComplete="off"
          className={`w-full bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#C2410C] placeholder:text-slate-400 ${
            compact
              ? 'pl-8 pr-8 py-1.5 text-base sm:text-xs'
              : 'pl-9 pr-9 py-2 text-base sm:text-sm'
          }`}
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {isSearchingOnline && (
            <Loader2
              className={`animate-spin text-[#C2410C] ${
                compact ? 'w-3.5 h-3.5' : 'w-4 h-4'
              }`}
              aria-label={or ? 'ଅନଲାଇନରେ ଖୋଜୁଛି...' : 'Searching online...'}
            />
          )}
          {query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={or ? 'ସଫା କରନ୍ତୁ' : 'Clear search'}
              className="p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            </button>
          )}
        </div>
      </div>

      {/* Dropdown results */}
      {open && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-md shadow-lg max-h-72 overflow-y-auto"
        >
          {mergedResults.length > 0 && (
            <ul className="divide-y divide-slate-100">
              {mergedResults.map((place, idx) => {
                const isHighlighted = idx === activeIndex;
                return (
                  <li key={place.id} role="option" aria-selected={isHighlighted}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(place)}
                      className={`w-full text-left px-3 py-2 flex items-start justify-between gap-2 cursor-pointer transition-colors ${
                        isHighlighted ? 'bg-orange-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex items-start gap-2">
                        {place.source === 'online' ? (
                          <Globe className="w-3.5 h-3.5 mt-0.5 shrink-0 text-sky-600" />
                        ) : (
                          <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#C2410C]" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs sm:text-sm font-medium text-slate-900 truncate">
                              {place.name}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 whitespace-nowrap">
                              {sourceLabel(place.source)}
                            </span>
                          </div>
                          {place.subtitle && (
                            <p className="text-[11px] text-slate-500 truncate">
                              {place.subtitle}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-data text-[10px] leading-tight text-slate-400">
                        <div>
                          {place.lat.toFixed(2)}, {place.lon.toFixed(2)}
                        </div>
                        <div className="text-slate-500">
                          {formatUtcOffset(place.tzOffsetHours)}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Footer / empty / online status line inside dropdown */}
          {query.trim().length >= 2 && isSearchingOnline && (
            <div className="px-3 py-2 text-[11px] text-slate-500 flex items-center gap-1.5 border-t border-slate-100">
              <Loader2 className="w-3 h-3 animate-spin text-[#C2410C]" />
              <span>
                {or ? 'ଅନଲାଇନ୍ ସ୍ଥାନ ଖୋଜୁଛି...' : 'Searching more places online...'}
              </span>
            </div>
          )}

          {mergedResults.length === 0 && !isSearchingOnline && (
            <div className="px-3 py-3 text-xs text-slate-500 text-center">
              {isOfflineNow
                ? or
                  ? 'ଇଣ୍ଟରନେଟ୍ ନାହିଁ — କେବଳ ଅଫଲାଇନ୍ ତାଲିକାରୁ ଖୋଜନ୍ତୁ।'
                  : 'Offline — showing built-in and saved places only.'
                : onlineError
                ? or
                  ? 'ଅନଲାଇନ୍ ଖୋଜ ବିଫଳ ହେଲା — ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।'
                  : 'Online lookup unavailable right now.'
                : onlineSearchedQuery
                ? or
                  ? 'କୌଣସି ସ୍ଥାନ ମିଳିଲା ନାହିଁ — ଇଂରାଜୀ ବନାନରେ ଚେଷ୍ଟା କରନ୍ତୁ।'
                  : 'No places found — try another spelling.'
                : or
                ? 'ଅଧିକ ସ୍ଥାନ ପାଇଁ ଅତିକମରେ ୨ ଅକ୍ଷର ଲେଖନ୍ତୁ।'
                : 'Type at least 2 characters to search online.'}
            </div>
          )}

          {mergedResults.length > 0 && query.trim().length < 2 && (
            <div className="px-3 py-1.5 text-[10px] text-slate-400 border-t border-slate-100 bg-slate-50/70">
              {or
                ? 'ଯେକୌଣସି ଗ୍ରାମ ବା ସହର ଅନଲାଇନ୍ ଖୋଜିବାକୁ ୨+ ଅକ୍ଷର ଲେଖନ୍ତୁ।'
                : 'Type 2+ characters to search any village or city worldwide.'}
            </div>
          )}
        </div>
      )}

      {/* Quick popular Odisha city chips */}
      {renderChips && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {quickChips.map((city) => {
            const isActive =
              Number.isFinite(latNum) &&
              Number.isFinite(lonNum) &&
              Math.abs(latNum - city.lat) < 0.01 &&
              Math.abs(lonNum - city.lon) < 0.01;
            return (
              <button
                key={city.id}
                type="button"
                onClick={() => {
                  const place: PlaceResult = {
                    id: `preset_${city.id}`,
                    name: or ? city.label.or : city.label.en,
                    subtitle: city.region
                      ? or
                        ? city.region.or
                        : city.region.en
                      : '',
                    lat: city.lat,
                    lon: city.lon,
                    tzOffsetHours: city.tzOffsetHours,
                    source: 'offline',
                  };
                  onSelect(place);
                  setQuery(place.name);
                  setOpen(false);
                }}
                className={`px-2 py-1 text-xs rounded border transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-orange-50 border-[#C2410C] text-[#9A3412] font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {or ? city.label.or : city.label.en}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
