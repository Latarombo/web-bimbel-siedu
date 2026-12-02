'use client';

import { useState, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { motion, LayoutGroup, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { FilterDropdown } from '@/components/ui/filter-dropdown';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { Link } from '@/i18n/navigation';
import type { AdminScheduleRow } from './schedule-view';

export type AdminCalendarViewMode = 'daily' | 'weekly' | 'monthly';

export interface AdminCalendarViewProps {
  schedules: AdminScheduleRow[];
  classOptions: { id: number; label: string }[];
  todayStr?: string; // YYYY-MM-DD
}

// Helper: Convert YYYY-MM-DD to local Date object
function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// Helper: Format Date to YYYY-MM-DD
function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Helper: Get Sunday of the week for a given date
function getSunday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay(); // 0 is Sunday
  const diff = date.getDate() - day;
  return new Date(date.getFullYear(), date.getMonth(), diff);
}

const DAY_SHORT_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
const DAY_KEYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;

// Classroom solid card colors per jenjang (high-contrast white text)
const CLASSROOM_SOLID_COLORS: Record<string, string> = {
  TK: 'bg-pink-600 hover:bg-pink-700 active:bg-pink-800',
  SD: 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800',
  SMP: 'bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900',
  SMA: 'bg-[#964000] hover:bg-[#853800] active:bg-[#743000]',
};
const DEFAULT_SOLID_COLOR = 'bg-[#964000] hover:bg-[#853800] active:bg-[#743000]';

const CLASSROOM_THEMES: Record<
  string,
  {
    cardBorder: string;
    cardBg: string;
    dot: string;
  }
> = {
  TK: {
    cardBorder: 'border-l-pink-500 dark:border-l-pink-400',
    cardBg: 'bg-pink-50/50 hover:bg-pink-50/80 dark:bg-pink-950/20 dark:hover:bg-pink-950/40',
    dot: 'bg-pink-500',
  },
  SD: {
    cardBorder: 'border-l-blue-600 dark:border-l-blue-500',
    cardBg: 'bg-blue-50/50 hover:bg-blue-50/80 dark:bg-blue-950/20 dark:hover:bg-blue-950/40',
    dot: 'bg-blue-600',
  },
  SMP: {
    cardBorder: 'border-l-emerald-600 dark:border-l-emerald-500',
    cardBg: 'bg-emerald-50/50 hover:bg-emerald-50/80 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/40',
    dot: 'bg-emerald-600',
  },
  SMA: {
    cardBorder: 'border-l-amber-600 dark:border-l-amber-500',
    cardBg: 'bg-amber-50/50 hover:bg-amber-50/80 dark:bg-amber-950/20 dark:hover:bg-amber-950/40',
    dot: 'bg-amber-600',
  },
};

const DEFAULT_CLASSROOM_THEME = {
  cardBorder: 'border-l-slate-500 dark:border-l-slate-400',
  cardBg: 'bg-slate-50/60 hover:bg-slate-100/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/60',
  dot: 'bg-slate-500',
};

export function AdminCalendarView({
  schedules,
  classOptions,
  todayStr: initialTodayStr,
}: AdminCalendarViewProps) {
  const todayStr = useMemo(() => initialTodayStr || formatDate(new Date()), [initialTodayStr]);
  const shouldReduceMotion = useReducedMotion();
  const t = useTranslations('admin');

  const [viewMode, setViewMode] = useState<AdminCalendarViewMode>('weekly');
  const [anchorDateStr, setAnchorDateStr] = useState<string>(todayStr);
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedJenjang, setSelectedJenjang] = useState<string>('all');

  const anchorDate = useMemo(() => parseDate(anchorDateStr), [anchorDateStr]);

  // Filter schedules
  const filteredSchedules = useMemo(() => {
    return schedules.filter((s) => {
      if (selectedClassId !== 'all' && String(s.kelasId) !== selectedClassId) return false;
      if (selectedJenjang !== 'all' && s.jenjang !== selectedJenjang) return false;
      return true;
    });
  }, [schedules, selectedClassId, selectedJenjang]);

  // Index schedules by day name
  const schedulesByDay = useMemo(() => {
    const map = new Map<string, AdminScheduleRow[]>();
    for (const d of DAY_KEYS) map.set(d, []);
    for (const s of filteredSchedules) {
      const list = map.get(s.hari) ?? [];
      list.push(s);
      map.set(s.hari, list);
    }
    // Sort each day chronologically by start time
    for (const d of DAY_KEYS) {
      map.get(d)?.sort((a, b) => a.jamMulai.localeCompare(b.jamMulai));
    }
    return map;
  }, [filteredSchedules]);

  // Navigation handlers
  const handleToday = () => {
    setAnchorDateStr(todayStr);
  };

  const handlePrev = () => {
    const d = new Date(anchorDate);
    if (viewMode === 'daily') {
      d.setDate(d.getDate() - 1);
    } else if (viewMode === 'weekly') {
      d.setDate(d.getDate() - 7);
    } else if (viewMode === 'monthly') {
      d.setMonth(d.getMonth() - 1);
    }
    setAnchorDateStr(formatDate(d));
  };

  const handleNext = () => {
    const d = new Date(anchorDate);
    if (viewMode === 'daily') {
      d.setDate(d.getDate() + 1);
    } else if (viewMode === 'weekly') {
      d.setDate(d.getDate() + 7);
    } else if (viewMode === 'monthly') {
      d.setMonth(d.getMonth() + 1);
    }
    setAnchorDateStr(formatDate(d));
  };

  // Week days (Sunday to Saturday)
  const weekDays = useMemo(() => {
    const sunday = getSunday(anchorDate);
    const days: Array<{
      dateStr: string;
      dayNum: number;
      dayKey: (typeof DAY_KEYS)[number];
      dayNameShort: string;
      fullDateFormatted: string;
      isToday: boolean;
    }> = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i);
      const dateStr = formatDate(d);
      const dayIndex = d.getDay();
      const dayKey = DAY_KEYS[dayIndex];
      const dayNameShort = DAY_SHORT_NAMES[dayIndex];
      const fullDateFormatted = d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      });

      days.push({
        dateStr,
        dayNum: d.getDate(),
        dayKey,
        dayNameShort,
        fullDateFormatted,
        isToday: dateStr === todayStr,
      });
    }
    return days;
  }, [anchorDate, todayStr]);

  // Month grid days (35 or 42 cells)
  const monthGridDays = useMemo(() => {
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days: Array<{
      dateStr: string;
      dayNum: number;
      dayKey: (typeof DAY_KEYS)[number];
      isCurrentMonth: boolean;
      isToday: boolean;
    }> = [];

    // Preceding month padding
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevDate = new Date(year, month - 1, d);
      days.push({
        dateStr: formatDate(prevDate),
        dayNum: d,
        dayKey: DAY_KEYS[prevDate.getDay()],
        isCurrentMonth: false,
        isToday: formatDate(prevDate) === todayStr,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const curDate = new Date(year, month, d);
      days.push({
        dateStr: formatDate(curDate),
        dayNum: d,
        dayKey: DAY_KEYS[curDate.getDay()],
        isCurrentMonth: true,
        isToday: formatDate(curDate) === todayStr,
      });
    }

    // Trailing padding to fill 35 or 42 cells
    const totalCells = days.length > 35 ? 42 : 35;
    const remaining = totalCells - days.length;
    for (let d = 1; d <= remaining; d++) {
      const nextDate = new Date(year, month + 1, d);
      days.push({
        dateStr: formatDate(nextDate),
        dayNum: d,
        dayKey: DAY_KEYS[nextDate.getDay()],
        isCurrentMonth: false,
        isToday: formatDate(nextDate) === todayStr,
      });
    }

    return days;
  }, [anchorDate, todayStr]);

  // Range label for header
  const rangeLabel = useMemo(() => {
    if (viewMode === 'daily') {
      return anchorDate.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }

    if (viewMode === 'monthly') {
      return anchorDate.toLocaleDateString('id-ID', {
        month: 'long',
        year: 'numeric',
      });
    }

    // Weekly
    const sunday = getSunday(anchorDate);
    const saturday = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + 6);
    const formatOpt: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
    const startStr = sunday.toLocaleDateString('id-ID', formatOpt);
    const endStr = saturday.toLocaleDateString('id-ID', { ...formatOpt, year: 'numeric' });
    return `${startStr} – ${endStr}`;
  }, [viewMode, anchorDate]);

  // Current day in daily view
  const dailyDayIndex = anchorDate.getDay();
  const dailyDayKey = DAY_KEYS[dailyDayIndex];
  const dailySessions = schedulesByDay.get(dailyDayKey) ?? [];
  const isDailyToday = anchorDateStr === todayStr;

  return (
    <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
      {/* ========================================================= */}
      {/* 1. TOP TOOLBAR (Filter, Stepper Nav, View Mode Switcher)   */}
      {/* ========================================================= */}
      <div className="flex flex-col gap-3 p-3 sm:p-4 border-b border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          {/* Left: Quick Filters & Today Button */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleToday}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-2xs transition-all cursor-pointer ${
                anchorDateStr === todayStr
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {t('calToday')}
            </button>

            {/* Jenjang Filter */}
            <div className="min-w-0 max-w-full shrink-0">
              <FilterDropdown
                value={selectedJenjang}
                onChange={setSelectedJenjang}
                options={[
                  { value: 'all', label: t('calAllLevels') },
                  { value: 'TK', label: 'TK' },
                  { value: 'SD', label: 'SD' },
                  { value: 'SMP', label: 'SMP' },
                  { value: 'SMA', label: 'SMA' },
                ]}
                size="sm"
                className="max-w-full"
                triggerClassName="max-w-full"
                ariaLabel={t('calLevelFilter')}
              />
            </div>

            {/* Class Filter */}
            {classOptions.length > 0 && (
              <div className="w-full sm:w-56 min-w-0">
                <FilterDropdown
                  value={selectedClassId}
                  onChange={setSelectedClassId}
                  options={[
                    { value: 'all', label: t('calAllClasses') },
                    ...classOptions.map((c) => ({
                      value: String(c.id),
                      label: c.label,
                    })),
                  ]}
                  size="sm"
                  className="w-full"
                  triggerClassName="w-full"
                  ariaLabel={t('calPickClass')}
                />
              </div>
            )}
          </div>

          {/* Center: Navigation Stepper (Chevron Left + Date Range Label + Chevron Right) */}
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center gap-1 sm:gap-2">
              <SimpleTooltip content={t('calPrev')}>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label={t('calPrevAria')}
                  className="grid size-8 place-items-center rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <ChevronLeft className="size-4" />
                </button>
              </SimpleTooltip>

              <h2 className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base px-2 select-none whitespace-nowrap text-center">
                {rangeLabel}
              </h2>

              <SimpleTooltip content={t('calNext')}>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label={t('calNextAria')}
                  className="grid size-8 place-items-center rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <ChevronRight className="size-4" />
                </button>
              </SimpleTooltip>
            </div>
          </div>

          {/* Right: View Mode Tabs (Harian / Mingguan / Bulanan) with Smooth Animation */}
          <div className="flex items-center justify-center md:justify-end">
            <LayoutGroup id="admin-calendar-view-mode-tabs">
              <div
                className="relative inline-flex items-center rounded-xl bg-slate-200/50 dark:bg-slate-900/60 p-1 border border-slate-300/60 dark:border-slate-800/80 backdrop-blur-md shadow-[inset_0_1px_2.5px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.4)] gap-1"
                role="group"
                aria-label={t('calViewModeAria')}
              >
                {(
                  [
                    { key: 'daily' as const, label: t('calDaily') },
                    { key: 'weekly' as const, label: t('calWeekly') },
                    { key: 'monthly' as const, label: t('calMonthly') },
                  ] as const
                ).map((item) => {
                  const isActive = viewMode === item.key;
                  return (
                    <motion.button
                      key={item.key}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setViewMode(item.key)}
                      aria-label={item.label}
                      title={item.label}
                      className={`relative inline-flex items-center justify-center rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer select-none transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isActive
                          ? 'text-blue-600 dark:text-blue-400 font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/40 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="admin-calendar-view-pill"
                          className="absolute inset-0 rounded-lg bg-white dark:bg-slate-800 shadow-sm border border-slate-200/90 dark:border-slate-700"
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 500, damping: 35 }
                          }
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </LayoutGroup>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. MODE A: DAILY SCHEDULE VIEW                            */}
      {/* ========================================================= */}
      {viewMode === 'daily' && (
        <div>
          {dailySessions.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                {t('calEmptyDay', { day: dailyDayKey })}
              </p>
              {anchorDateStr !== todayStr && (
                <button
                  type="button"
                  onClick={handleToday}
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {t('calBackToToday')}
                </button>
              )}
            </div>
          ) : (
            <div>
              {/* Date Header Ribbon */}
              <div
                className={`flex items-center justify-between border-b border-slate-300 dark:border-slate-700 px-4 py-2.5 ${
                  isDailyToday
                    ? 'bg-blue-50/80 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200 font-bold'
                    : 'bg-slate-50/80 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-tight">
                    {dailyDayKey}, {rangeLabel}
                  </span>
                  {isDailyToday && (
                    <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[9px] font-bold text-white">
                      {t('calTodayBadge')}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                  {t('calSessionsCount', { count: dailySessions.length })}
                </span>
              </div>

              {/* Scannable Classroom Rows */}
              <div className="divide-y divide-slate-300 dark:divide-slate-700">
                {dailySessions.map((session) => {
                  const theme = CLASSROOM_THEMES[session.jenjang] ?? DEFAULT_CLASSROOM_THEME;
                  return (
                    <Link
                      key={session.id}
                      href={`/admin/classes/${session.kelasId}`}
                      className={`group relative flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors cursor-pointer border-l-4 ${theme.cardBorder}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {session.jamMulai} – {session.jamSelesai}
                        </span>
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-slate-950 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                            {session.kelasNama}
                            <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                              · {session.kelasMapel}
                            </span>
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {session.guruNama}
                            {session.tempat ? ` · ${t('calRoom', { room: session.tempat })}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                          {t('calStudents', {
                            filled: session.kuotaTerisi,
                            total: session.kuotaMaksimum,
                          })}
                        </span>
                        <span className="text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
                          {t('calViewClass')}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. MODE B: GOOGLE CLASSROOM WEEKLY GRID (7-COLUMN CANVAS) */}
      {/* ========================================================= */}
      {viewMode === 'weekly' && (
        <div className="overflow-x-auto scrollbar-thin">
          <div className="grid grid-cols-7 min-w-[700px] divide-x divide-slate-300 dark:divide-slate-700 min-h-[520px] bg-white dark:bg-slate-900">
            {weekDays.map((d) => {
              const daySessions = schedulesByDay.get(d.dayKey) ?? [];
              return (
                <div
                  key={d.dateStr}
                  className={`flex flex-col transition-colors ${
                    d.isToday ? 'bg-blue-50/15 dark:bg-blue-950/20' : ''
                  }`}
                >
                  {/* Date Header: Abbreviated Day Name + Big Date Number (with Circle on Today) */}
                  <div className="pt-4 pb-3 px-2 flex flex-col items-center justify-center text-center select-none border-b border-slate-200 dark:border-slate-800">
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                      {d.dayNameShort}
                    </p>
                    <div className="mt-1 flex items-center justify-center min-h-[44px]">
                      {d.isToday ? (
                        <span className="flex size-10 sm:size-11 items-center justify-center rounded-full bg-blue-600 text-white font-bold text-2xl sm:text-3xl tabular-nums shadow-sm ring-2 ring-blue-600/20">
                          {d.dayNum}
                        </span>
                      ) : (
                        <span className="text-3xl sm:text-4xl font-normal text-slate-800 dark:text-slate-100 tabular-nums">
                          {d.dayNum}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Column Content: Stacked Solid Color Cards */}
                  <div className="flex-1 p-2 space-y-2">
                    {daySessions.map((session) => {
                      const solidColor =
                        CLASSROOM_SOLID_COLORS[session.jenjang] ?? DEFAULT_SOLID_COLOR;

                      return (
                        <Link
                          key={session.id}
                          href={`/admin/classes/${session.kelasId}`}
                          className={`block w-full rounded-md p-2.5 text-left text-white shadow-2xs transition-all duration-150 cursor-pointer hover:brightness-105 active:scale-[0.98] ${solidColor}`}
                        >
                          <h4 className="font-display text-xs font-semibold text-white leading-tight line-clamp-2">
                            {session.kelasNama}
                          </h4>
                          <p className="mt-1 text-[11px] font-medium text-white/90 tabular-nums">
                            {session.jamMulai} – {session.jamSelesai}
                          </p>
                          <p className="text-[10px] text-white/80 truncate mt-0.5">
                            {session.guruNama}
                          </p>
                          {session.tempat ? (
                            <p className="text-[9px] text-white/70 truncate mt-0.5">
                              {session.tempat}
                            </p>
                          ) : null}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. MODE C: MONTHLY FULL-GRID                              */}
      {/* ========================================================= */}
      {viewMode === 'monthly' && (
        <div>
          {/* Day Headers (Sun - Sat) */}
          <div className="grid grid-cols-7 border-b border-slate-300 dark:border-slate-700 divide-x divide-slate-300 dark:divide-slate-700 bg-slate-50/90 dark:bg-slate-800/60 text-center">
            {['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((day) => (
              <div
                key={day}
                className="py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                <span className="hidden sm:inline">{day}</span>
                <span className="sm:hidden">{day.slice(0, 3)}</span>
              </div>
            ))}
          </div>

          {/* Month Grid */}
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-300 dark:divide-slate-700 bg-white dark:bg-slate-900">
            {monthGridDays.map((day, idx) => {
              const daySessions = schedulesByDay.get(day.dayKey) ?? [];
              const hasSessions = daySessions.length > 0;

              return (
                <div
                  key={`${day.dateStr}-${idx}`}
                  className={`min-h-[95px] sm:min-h-[120px] p-2 transition-colors flex flex-col justify-between ${
                    day.isCurrentMonth
                      ? 'bg-white dark:bg-slate-900'
                      : 'bg-slate-50/70 dark:bg-slate-950/60 text-slate-400 dark:text-slate-600'
                  } ${day.isToday ? 'bg-blue-50/30 dark:bg-blue-950/30' : ''}`}
                >
                  {/* Top: Date Number + Count */}
                  <div className="flex items-center justify-between">
                    <span
                      className={`size-7 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                        day.isToday
                          ? 'bg-blue-600 text-white shadow-xs ring-1 ring-blue-600/30'
                          : day.isCurrentMonth
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {day.dayNum}
                    </span>
                    {hasSessions && (
                      <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-slate-700 dark:text-slate-300 sm:hidden">
                        {daySessions.length}
                      </span>
                    )}
                  </div>

                  {/* Scheduled Sessions Chips */}
                  <div className="mt-1.5 space-y-1 overflow-hidden flex-1">
                    {daySessions.slice(0, 2).map((s) => {
                      const solidColor =
                        CLASSROOM_SOLID_COLORS[s.jenjang] ?? DEFAULT_SOLID_COLOR;

                      return (
                        <Link
                          key={s.id}
                          href={`/admin/classes/${s.kelasId}`}
                          title={`${s.jamMulai} ${s.kelasNama} (${s.guruNama})`}
                          className={`hidden sm:flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold truncate cursor-pointer hover:brightness-105 active:scale-[0.98] transition-all text-white shadow-2xs ${solidColor}`}
                        >
                          <span className="tabular-nums font-bold shrink-0">{s.jamMulai}</span>
                          <span className="truncate">{s.kelasNama}</span>
                        </Link>
                      );
                    })}

                    {daySessions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          setAnchorDateStr(day.dateStr);
                          setViewMode('weekly');
                        }}
                        className="hidden sm:inline-block text-[9px] font-bold text-blue-600 dark:text-blue-400 pl-1 hover:underline cursor-pointer"
                      >
                        +{daySessions.length - 2} lainnya
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
