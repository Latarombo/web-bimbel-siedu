'use client';

import { useId } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { NativeDialog } from '@/components/common/native-dialog';
import { ChildEditForm } from '@/components/parent/child-edit-form';
import type { ChildData } from './types';

interface ChildEditModalProps {
  child: ChildData | null;
  parentPhone: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ChildEditModal({
  child,
  parentPhone,
  isOpen,
  onClose,
}: ChildEditModalProps) {
  const router = useRouter();
  const tr = useTranslations('parent');
  const titleId = useId();

  if (!child) return null;

  return (
    <NativeDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy={titleId}
      className="w-full max-w-[500px]"
    >
      <div className="relative flex max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 px-6 py-4 shrink-0">
          <div className="min-w-0">
            <h1
              id={titleId}
              className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate"
            >
              {tr('editProfileTitle', { name: child.nama })}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {child.isLocked ? tr('editDescLocked') : tr('editDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('cancel')}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto px-6 py-5 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] dark:[scrollbar-color:#334155_transparent]"
        >
          <ChildEditForm
            key={child.id}
            parentPhone={parentPhone}
            isLocked={child.isLocked}
            isModal={true}
            onSuccess={() => {
              onClose();
              router.refresh();
            }}
            onCancel={onClose}
            anak={{
              id: child.id,
              nama: child.nama,
              tanggalLahir: child.tanggalLahir,
              jenjangTerakhir: child.jenjangTerakhir ?? '',
              tingkat: child.tingkat ?? '',
              emailNotifikasi: child.emailNotifikasi ?? '',
              nomorTelepon: child.nomorTelepon ?? '',
            }}
          />
        </div>
      </div>
    </NativeDialog>
  );
}
