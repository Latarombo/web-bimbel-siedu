'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { SimpleTooltip } from '@/components/ui/tooltip';

export type TableActionTone = 'neutral' | 'primary' | 'danger' | 'success';

const TONE_CLASSES: Record<TableActionTone, string> = {
  neutral:
    'text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800',
  primary:
    'text-slate-500 hover:text-blue-700 hover:bg-blue-50 dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-blue-950/40',
  danger:
    'text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40',
  success:
    'text-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40',
};

const BASE_ACTION_CLASS =
  'grid size-8 place-items-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600';

/**
 * Borderless icon-only table row action button matching AdminTableShell.
 */
export function TableActionIconButton({
  onClick,
  ariaLabel,
  tooltip,
  tone = 'neutral',
  disabled = false,
  children,
}: {
  onClick: () => void;
  ariaLabel: string;
  tooltip: string;
  tone?: TableActionTone;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <SimpleTooltip content={tooltip}>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        className={`${BASE_ACTION_CLASS} disabled:opacity-50 disabled:cursor-not-allowed ${TONE_CLASSES[tone]}`}
      >
        {children}
      </button>
    </SimpleTooltip>
  );
}

/**
 * Borderless icon-only table row action link matching AdminTableShell.
 */
export function TableActionIconLink({
  href,
  ariaLabel,
  tooltip,
  tone = 'neutral',
  children,
}: {
  href: ComponentProps<typeof Link>['href'];
  ariaLabel: string;
  tooltip: string;
  tone?: Exclude<TableActionTone, 'danger'>;
  children: ReactNode;
}) {
  return (
    <SimpleTooltip content={tooltip}>
      <Link
        href={href}
        aria-label={ariaLabel}
        className={`${BASE_ACTION_CLASS} ${TONE_CLASSES[tone]}`}
      >
        {children}
      </Link>
    </SimpleTooltip>
  );
}
