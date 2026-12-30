import { ArrowRight, Compass } from 'lucide-react';
import type { Language } from '../shared/i18n.ts';

interface EmptyChartStateProps {
  lang: Language;
  titleOr: string;
  titleEn: string;
  descOr: string;
  descEn: string;
  onGoToWorkbench?: () => void;
  onGenerateNow?: () => void;
}

export function EmptyChartState({
  lang,
  titleOr,
  titleEn,
  descOr,
  descEn,
  onGoToWorkbench,
  onGenerateNow,
}: EmptyChartStateProps) {
  const or = lang === 'or';

  return (
    <div className="bg-white border border-slate-200 rounded-md p-8 max-w-xl mx-auto text-center space-y-4">
      <div className="w-10 h-10 mx-auto rounded-md bg-orange-50 border border-orange-200/70 flex items-center justify-center text-[#C2410C]">
        <Compass className="w-5 h-5" />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-base font-bold text-slate-900 font-display-odia">
          {or ? titleOr : titleEn}
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {or ? descOr : descEn}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {onGenerateNow && (
          <button
            type="button"
            onClick={onGenerateNow}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {or ? 'ବର୍ତ୍ତମାନର ଚକ୍ର ଗଣନା କରନ୍ତୁ' : 'Generate Current Chart'}
          </button>
        )}
        {onGoToWorkbench && (
          <button
            type="button"
            onClick={onGoToWorkbench}
            className="px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>{or ? 'ଜନ୍ମ ତଥ୍ୟ / ଲଗ୍ନ ଚକ୍ର ଖୋଲନ୍ତୁ' : 'Enter Birth Details'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
