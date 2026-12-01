'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { NativeDialog } from '@/components/common/native-dialog';

interface ParentModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

/**
 * ParentModal — mengikuti gaya persis AdminModal (rounded-2xl, header ber-border,
 * tombol tutup ber-border, body scrollable) dengan native <dialog> + modern-web-guidance.
 */
export function ParentModal({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'sm:max-w-xl',
  children,
}: ParentModalProps) {
  const t = useTranslations('parent');
  const titleId = useId();

  return (
    <NativeDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy={titleId}
      className={`m-auto w-full ${maxWidthClass} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0 shadow-2xl overflow-hidden`}
    >
      <div className="flex max-h-[90vh] flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 px-6 py-4 shrink-0">
          <div className="min-w-0">
            <h1
              id={titleId}
              className="font-display text-base font-bold text-slate-950 dark:text-slate-50 truncate"
            >
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('closeDialog')}
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto px-6 py-5 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] dark:[scrollbar-color:#334155_transparent]"
        >
          {children}
        </div>
      </div>
    </NativeDialog>
  );
}

export default ParentModal;
