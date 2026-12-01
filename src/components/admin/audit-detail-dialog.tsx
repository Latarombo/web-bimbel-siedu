'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Eye } from 'lucide-react';
import { AdminModal, RowActionIconBtn } from '@/components/admin/admin-table-kit';

function formatJson(value: unknown, emptyLabel: string): string {
  if (value === null || value === undefined) return emptyLabel;
  if (typeof value === 'string') {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  return JSON.stringify(value, null, 2);
}

export function AuditDetailDialog({
  aksi,
  entitas,
  entitasId,
  sebelum,
  sesudah,
  alasan,
}: {
  aksi: string;
  entitas: string;
  entitasId: number;
  sebelum?: unknown;
  sesudah?: unknown;
  alasan?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const t = useTranslations('admin');

  return (
    <>
      <RowActionIconBtn
        onClick={() => setOpen(true)}
        ariaLabel={t('auditPayloadAria', { entitas, id: entitasId })}
        title={t('auditViewDetail')}
      >
        <Eye className="size-4" aria-hidden="true" />
      </RowActionIconBtn>

      <AdminModal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={t('auditDetailTitle')}
        subtitle={t('auditDetailSubtitle', {
          entitas: entitas.toUpperCase(),
          id: entitasId,
          aksi,
        })}
        maxWidthClass="sm:max-w-2xl"
      >
        <div className="space-y-4">
          {alasan ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 text-xs text-slate-700 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {t('auditNote')}:{' '}
              </span>
              {alasan}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div>
              <span className="mb-1.5 block font-semibold text-rose-700 dark:text-rose-400">
                {t('auditBefore')}:
              </span>
              <pre className="max-h-64 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                {formatJson(sebelum, t('noData'))}
              </pre>
            </div>
            <div>
              <span className="mb-1.5 block font-semibold text-emerald-700 dark:text-emerald-400">
                {t('auditAfter')}:
              </span>
              <pre className="max-h-64 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                {formatJson(sesudah, t('noData'))}
              </pre>
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 dark:border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {t('close')}
            </button>
          </div>
        </div>
      </AdminModal>
    </>
  );
}
