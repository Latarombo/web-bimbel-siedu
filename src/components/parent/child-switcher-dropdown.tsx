'use client';

import { useState, useRef, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ChevronDown, UserPlus } from 'lucide-react';
import { StudentAvatar } from '@/components/parent/student-avatar';
import { ChildCreateModal } from '@/components/parent/children/child-create-modal';

export interface ChildItem {
  id: number;
  nama: string;
  jenjang?: string | null;
  kelas?: { mapel: string; guru: string } | null;
  tertunggak: boolean;
  belumDibayar: number;
}

interface Props {
  anakList: ChildItem[];
  dipilihId: number;
  label?: string;
  addChildLabel?: string;
  parentPhone?: string;
  variant?: 'surface' | 'hero';
}

export function ChildSwitcherDropdown({
  anakList,
  dipilihId,
  label,
  addChildLabel,
  parentPhone = '',
  variant = 'surface',
}: Props) {
  const t = useTranslations('parent');
  const labelTeks = label ?? t('dashSwitcherLabel');
  const addChildTeks = addChildLabel ?? t('bentoAddChildTitle');
  const [isOpen, setIsOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const dipilih = anakList.find((a) => a.id === dipilihId) ?? anakList[0];

  // Close when clicked outside or on Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!dipilih || anakList.length === 0) {
    return null;
  }

  const getDotColor = (child: ChildItem) => {
    if (child.tertunggak) return 'bg-rose-500';
    if (child.belumDibayar > 0) return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  const isHero = variant === 'hero';

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className={`group inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-2xs transition-all focus:outline-hidden focus:ring-2 active:scale-[0.98] cursor-pointer ${
          isHero
            ? 'border-white/25 bg-white/10 dark:bg-slate-900/10 text-white backdrop-blur-xs hover:border-white/40 hover:bg-white/15 dark:hover:bg-slate-900/15 focus:ring-white/40'
            : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50 focus:ring-blue-600/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-800'
        }`}
      >
        <StudentAvatar
          nama={dipilih.nama}
          jenjang={dipilih.jenjang}
          size="xs"
          showRing={false}
          className="size-6 shrink-0"
        />
        <span
          className={`max-w-[140px] truncate font-bold ${
            isHero ? 'text-white' : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {dipilih.nama}
        </span>
        <span
          className={`size-2 rounded-full ${getDotColor(dipilih)}`}
          title={
            dipilih.tertunggak
              ? t('statusOverdue')
              : dipilih.belumDibayar > 0
                ? t('statusPending')
                : t('dashAllClear')
          }
        />
        <ChevronDown
          className={`size-3.5 transition-transform duration-200 ${
            isHero
              ? isOpen
                ? 'rotate-180 text-white'
                : 'text-white/70 group-hover:text-white'
              : isOpen
                ? 'rotate-180 text-slate-900 dark:text-white'
                : 'text-slate-500 group-hover:text-slate-800 dark:text-slate-400 dark:group-hover:text-slate-200'
          }`}
        />
      </button>

      {/* Dropdown Menu Flyout */}
      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-72 origin-top-right overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-2 shadow-xl ring-1 ring-black/5 backdrop-blur-md z-50 animate-in fade-in-0 zoom-in-95 duration-100">
          <div className="mb-1 flex items-center justify-between gap-2 rounded-xl bg-brand/5 dark:bg-blue-950/50 px-3 py-2">
            <span className="flex items-center gap-2 text-[11px] font-semibold text-brand dark:text-blue-400">
              <span className="size-1.5 rounded-full bg-brand dark:bg-blue-400" />
              {labelTeks}
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {t('profileCount', { count: anakList.length })}
            </span>
          </div>

          <div
            data-lenis-prevent
            className="mt-1 space-y-1 max-h-64 overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] dark:[scrollbar-color:#334155_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400"
          >
            {anakList.map((child) => {
              const isSelected = child.id === dipilih.id;
              return (
                <Link
                  key={child.id}
                  href={`/home?anak=${child.id}`}
                  scroll={false}
                  onClick={() => setIsOpen(false)}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`group flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs transition-all ${
                    isSelected
                      ? 'border-brand/30 bg-brand/10 text-slate-900 dark:border-blue-700/60 dark:bg-blue-950/50 dark:text-slate-100 shadow-xs'
                      : 'border-transparent text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <StudentAvatar
                      nama={child.nama}
                      jenjang={child.jenjang}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p
                        className={`truncate font-bold ${
                          isSelected
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {child.nama}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        {child.kelas?.mapel || child.jenjang || t('childNoClass')}
                      </p>
                    </div>
                  </div>

                  <span
                    role="radio"
                    aria-checked={isSelected}
                    className={`flex size-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                      isSelected
                        ? 'border-brand dark:border-blue-400'
                        : 'border-slate-300 dark:border-slate-600 group-hover:border-slate-400 dark:group-hover:border-slate-600'
                    }`}
                  >
                    {isSelected && (
                      <span className="size-1.5 rounded-full bg-brand dark:bg-blue-400" />
                    )}
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="mt-1.5 border-t border-slate-100 dark:border-slate-800 pt-1.5">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setIsCreateOpen(true);
              }}
              className="mt-1 flex w-full items-center gap-2.5 rounded-xl bg-brand/5 dark:bg-blue-950/40 px-2.5 py-2 text-xs font-bold text-brand dark:text-blue-400 transition-colors hover:bg-brand/10 dark:hover:bg-blue-950/60 cursor-pointer"
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-brand/10 dark:bg-blue-900/50">
                <UserPlus className="size-3.5" aria-hidden="true" />
              </span>
              <span>{addChildTeks}</span>
            </button>
          </div>
        </div>
      )}

      <ChildCreateModal
        parentPhone={parentPhone}
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
      />
    </div>
  );
}
