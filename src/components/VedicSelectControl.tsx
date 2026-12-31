import type { Language } from '../shared/i18n.ts';
import {
  formatDateFromIsoInput,
  hasOptionValue,
  toIsoDateInput,
  type FieldOptionGroup,
} from '../shared/patrikaFieldOptions.ts';

interface VedicSelectControlProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  groups: ReadonlyArray<FieldOptionGroup>;
  lang: Language;
  ariaLabel?: string;
  placeholder?: string;
  className?: string;
}

export function VedicSelectControl({
  id,
  value,
  onChange,
  groups,
  lang,
  ariaLabel,
  placeholder,
  className = '',
}: VedicSelectControlProps) {
  const or = lang === 'or';
  const showLegacyOption =
    value.trim() !== '' && !hasOptionValue(groups, value, lang);
  const resolvedPlaceholder = placeholder ?? (or ? '— ବାଛନ୍ତୁ —' : '— Select —');

  return (
    <select
      id={id}
      value={value}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value)}
      className={className}
    >
      <option value="">{resolvedPlaceholder}</option>
      {showLegacyOption && <option value={value}>{value}</option>}
      {groups.map((grp, gIdx) => {
        const optionNodes = grp.options.map((opt) => {
          const optValue = or ? opt.valueOr : opt.valueEn;
          const optLabel = or ? opt.labelOr : opt.labelEn;
          return (
            <option key={`${gIdx}-${optValue}`} value={optValue}>
              {optLabel}
            </option>
          );
        });
        const grpLabel = or ? grp.groupOr : grp.groupEn;
        if (grpLabel && groups.length > 1) {
          return (
            <optgroup key={`${gIdx}-${grpLabel}`} label={grpLabel}>
              {optionNodes}
            </optgroup>
          );
        }
        return optionNodes;
      })}
    </select>
  );
}

interface VedicDateControlProps {
  id?: string;
  value: string;
  onChange: (formattedValue: string) => void;
  lang: Language;
  useOdiaDigits: boolean;
  ariaLabel?: string;
  className?: string;
}

export function VedicDateControl({
  id,
  value,
  onChange,
  lang,
  useOdiaDigits,
  ariaLabel,
  className = '',
}: VedicDateControlProps) {
  const or = lang === 'or';
  const isoValue = toIsoDateInput(value);
  const hasUnparsedLegacyText = value.trim() !== '' && isoValue === '';

  return (
    <div>
      <input
        id={id}
        type="date"
        value={isoValue}
        aria-label={ariaLabel}
        onChange={(e) => {
          const rawIso = e.target.value;
          onChange(
            rawIso ? formatDateFromIsoInput(rawIso, useOdiaDigits) : ''
          );
        }}
        className={className}
      />
      {hasUnparsedLegacyText && (
        <p className="mt-0.5 text-[11px] text-slate-500 truncate">
          {or ? `ପୂର୍ବ ଲେଖା: ${value}` : `Saved text: ${value}`}
        </p>
      )}
    </div>
  );
}
