'use client';

import { useTranslations } from 'next-intl';
import { UserPlus } from 'lucide-react';

interface AddChildBentoTileProps {
  onAdd: () => void;
}

export function AddChildBentoTile({ onAdd }: AddChildBentoTileProps) {
  const t = useTranslations('parent');

  return (
    <button
      type="button"
      onClick={onAdd}
      className="group relative flex h-full min-h-[260px] w-full flex-col items-center justify-center rounded-2xl sm:rounded-3xl border-2 border-dashed border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-900 hover:border-brand hover:bg-blue-50/70 dark:hover:bg-blue-950/30 hover:shadow-lg hover:shadow-blue-500/10 hover:-translate-y-1 p-6 sm:p-8 text-center shadow-sm transition-all duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
    >
      <div className="flex size-14 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-brand dark:text-blue-400 border border-blue-200 dark:border-blue-800 shadow-xs transition-all duration-200 group-hover:scale-105 group-hover:bg-brand group-hover:text-white group-hover:border-brand group-hover:shadow-md">
        <UserPlus className="size-6" aria-hidden="true" />
      </div>

      <div className="mt-4 space-y-1.5">
        <h3 className="text-base font-black text-slate-900 dark:text-slate-100 group-hover:text-blue-950 dark:group-hover:text-white transition-colors">
          {t('bentoAddChildTitle')}
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 group-hover:text-blue-800 dark:group-hover:text-blue-200 font-medium max-w-[240px] leading-relaxed transition-colors">
          {t('bentoAddChildDesc')}
        </p>
      </div>

      <div className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-brand text-white px-4 py-2 text-xs font-bold shadow-xs group-hover:shadow-md transition-all">
        <span>+ {t('bentoAddChildTitle')}</span>
      </div>
    </button>
  );
}
