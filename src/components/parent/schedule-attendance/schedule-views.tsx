"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { motion, LayoutGroup, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FilterDropdown } from "@/components/ui/filter-dropdown";
import { SimpleTooltip } from "@/components/ui/tooltip";
import { Link } from "@/i18n/navigation";
import {
  useSchedule,
  parseCalendarDate,
  formatCalendarDate,
  getCalendarSunday,
  type ParentCalendarSessionItem,
  type ScheduleViewMode,
} from "./schedule-context";

const DAY_KEYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;

const CLASSROOM_SOLID_COLORS: Record<string, string> = {
  TK: "bg-pink-600 hover:bg-pink-700 active:bg-pink-800",
  SD: "bg-blue-600 hover:bg-blue-700 active:bg-blue-800",
  SMP: "bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900",
  SMA: "bg-[#964000] hover:bg-[#853800] active:bg-[#743000]",
};
const DEFAULT_SOLID_COLOR = "bg-[#964000] hover:bg-[#853800] active:bg-[#743000]";

const CLASSROOM_ROW_BORDERS: Record<string, string> = {
  TK: "border-l-pink-500 dark:border-l-pink-400",
  SD: "border-l-blue-600 dark:border-l-blue-500",
  SMP: "border-l-emerald-600 dark:border-l-emerald-500",
  SMA: "border-l-amber-600 dark:border-l-amber-500",
};
const DEFAULT_ROW_BORDER = "border-l-slate-500 dark:border-l-slate-400";

function getIntlLocale(locale: string): string {
  return locale === "en" ? "en-GB" : "id-ID";
}

export function CalendarToolbar() {
  const { state, actions } = useSchedule();
  const tr = useTranslations("parent");
  const shouldReduceMotion = useReducedMotion();

  const anchorDate = useMemo(
    () => parseCalendarDate(state.anchorDateStr),
    [state.anchorDateStr],
  );
  const intlLocale = getIntlLocale(state.locale);

  const rangeLabel = useMemo(() => {
    if (state.viewMode === "daily") {
      return anchorDate.toLocaleDateString(intlLocale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }

    if (state.viewMode === "monthly") {
      return anchorDate.toLocaleDateString(intlLocale, {
        month: "long",
        year: "numeric",
      });
    }

    const sunday = getCalendarSunday(anchorDate);
    const saturday = new Date(
      sunday.getFullYear(),
      sunday.getMonth(),
      sunday.getDate() + 6,
    );
    const startStr = sunday.toLocaleDateString(intlLocale, {
      day: "numeric",
      month: "short",
    });
    const endStr = saturday.toLocaleDateString(intlLocale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return `${startStr} – ${endStr}`;
  }, [state.viewMode, anchorDate, intlLocale]);

  const viewModes: ReadonlyArray<{ key: ScheduleViewMode; label: string }> = [
    { key: "daily", label: tr("calDaily") },
    { key: "weekly", label: tr("calWeekly") },
    { key: "monthly", label: tr("calMonthly") },
  ];

  return (
    <div className="flex flex-col gap-3 border-b border-slate-300 dark:border-slate-700 p-3 sm:p-4 bg-slate-50/50 dark:bg-slate-800/40 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center">
      {/* Kiri: Tombol Hari Ini + Filter Kelas */}
      <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
        <button
          type="button"
          onClick={actions.handleToday}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-2xs transition-all cursor-pointer ${
            state.anchorDateStr === state.todayStr
              ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          }`}
        >
          {tr("calToday")}
        </button>

        {state.classes.length > 0 ? (
          <div className="w-48 sm:w-56">
            <FilterDropdown
              value={String(state.selectedClassId ?? "")}
              onChange={(val) => actions.setSelectedClassId(val ? Number(val) : null)}
              options={[
                { value: "", label: tr("calAllClasses") },
                ...state.classes.map((c) => ({
                  value: String(c.id),
                  label: c.label,
                })),
              ]}
              size="sm"
              ariaLabel={tr("calPickClass")}
            />
          </div>
        ) : null}
      </div>

      {/* Tengah: Navigation Stepper */}
      <div className="flex items-center justify-center">
        <div className="inline-flex items-center gap-1 sm:gap-2">
          <SimpleTooltip content={tr("calPrev")}>
            <button
              type="button"
              onClick={actions.handlePrev}
              aria-label={tr("calPrevAria")}
              className="grid size-8 place-items-center rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <ChevronLeft className="size-4" />
            </button>
          </SimpleTooltip>

          <h2 className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base px-2 select-none whitespace-nowrap text-center">
            {rangeLabel}
          </h2>

          <SimpleTooltip content={tr("calNext")}>
            <button
              type="button"
              onClick={actions.handleNext}
              aria-label={tr("calNextAria")}
              className="grid size-8 place-items-center rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <ChevronRight className="size-4" />
            </button>
          </SimpleTooltip>
        </div>
      </div>

      {/* Kanan: Mode View Tabs (Harian / Mingguan / Bulanan) */}
      <div className="flex items-center justify-center md:justify-end">
        <LayoutGroup id="parent-calendar-view-mode-tabs">
          <div
            className="relative inline-flex items-center rounded-xl bg-slate-200/50 dark:bg-slate-900/60 p-1 border border-slate-300/60 dark:border-slate-800/80 backdrop-blur-md shadow-[inset_0_1px_2.5px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.4)] gap-1"
            role="group"
            aria-label={tr("calViewModeAria")}
          >
            {viewModes.map((item) => {
              const isActive = state.viewMode === item.key;
              return (
                <motion.button
                  key={item.key}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => actions.setViewMode(item.key)}
                  aria-label={item.label}
                  title={item.label}
                  className={`relative inline-flex items-center justify-center rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer select-none transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? "text-blue-600 dark:text-blue-400 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/40 dark:hover:bg-slate-800/40"
                  }`}
                >
                  {isActive ? (
                    <motion.div
                      layoutId="parent-calendar-view-pill"
                      className="absolute inset-0 rounded-lg bg-white dark:bg-slate-800 shadow-sm border border-slate-200/90 dark:border-slate-700"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 500, damping: 35 }
                      }
                    />
                  ) : null}
                  <span className="relative z-10">{item.label}</span>
                </motion.button>
              );
            })}
          </div>
        </LayoutGroup>
      </div>
    </div>
  );
}

export function DailyScheduleView() {
  const { state, actions } = useSchedule();
  const tr = useTranslations("parent");
  const intlLocale = getIntlLocale(state.locale);

  const anchorDate = useMemo(
    () => parseCalendarDate(state.anchorDateStr),
    [state.anchorDateStr],
  );
  const dailyDayKey = DAY_KEYS[anchorDate.getDay()];
  const dailyDayName = tr(`day_${dailyDayKey}`);
  const dailyFullDate = anchorDate.toLocaleDateString(intlLocale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const isDailyToday = state.anchorDateStr === state.todayStr;

  const dailySessions = useMemo(
    () =>
      state.filteredSessions.filter(
        (s) => s.tanggalPertemuan === state.anchorDateStr,
      ),
    [state.filteredSessions, state.anchorDateStr],
  );

  if (dailySessions.length === 0) {
    return (
      <div className="p-10 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
          {tr("calEmptyDay")}
        </p>
        {state.anchorDateStr !== state.todayStr ? (
          <button
            type="button"
            onClick={actions.handleToday}
            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            {tr("calBackToToday")}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <div
        className={`flex items-center justify-between border-b border-slate-300 dark:border-slate-700 px-4 py-2.5 ${
          isDailyToday
            ? "bg-blue-50/80 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200 font-bold"
            : "bg-slate-50/80 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100"
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-tight">
            {dailyDayName}, {dailyFullDate}
          </span>
          {isDailyToday ? (
            <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[9px] font-bold text-white">
              {tr("calTodayBadge")}
            </span>
          ) : null}
        </div>
        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
          {tr("calSessionsCount", { count: dailySessions.length })}
        </span>
      </div>

      <div className="divide-y divide-slate-300 dark:divide-slate-700">
        {dailySessions.map((session) => {
          const borderColor =
            CLASSROOM_ROW_BORDERS[session.jenjang] ?? DEFAULT_ROW_BORDER;
          const isCancelled = session.statusSesi === "dibatalkan";
          const showKelasSuffix =
            session.kelasNama && session.kelasNama !== session.mapel;

          const rowInner = (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  {session.jamMulai} – {session.jamSelesai}
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-slate-950 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                    {session.mapel}
                    {showKelasSuffix ? (
                      <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                        · {session.kelasNama}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {session.anak} · {session.guru}
                    {session.ruangan ? ` · ${session.ruangan}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {isCancelled ? (
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {tr("calCancelled")}
                  </span>
                ) : (
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
                    {tr("calViewDetail")}
                  </span>
                )}
              </div>
            </>
          );

          if (isCancelled) {
            return (
              <div
                key={session.id}
                className={`group relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 px-4 py-3.5 border-l-4 ${borderColor} opacity-60 line-through cursor-not-allowed`}
              >
                {rowInner}
              </div>
            );
          }

          return (
            <Link
              key={session.id}
              href={`/enrollments/${session.pendaftaranId}`}
              className={`group relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 px-4 py-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors cursor-pointer border-l-4 ${borderColor}`}
            >
              {rowInner}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function WeeklyScheduleGrid() {
  const { state } = useSchedule();
  const tr = useTranslations("parent");

  const anchorDate = useMemo(
    () => parseCalendarDate(state.anchorDateStr),
    [state.anchorDateStr],
  );

  const weekDays = useMemo(() => {
    const sunday = getCalendarSunday(anchorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(
        sunday.getFullYear(),
        sunday.getMonth(),
        sunday.getDate() + i,
      );
      const dateStr = formatCalendarDate(d);
      const dayKey = DAY_KEYS[d.getDay()];
      return {
        dateStr,
        dayNum: d.getDate(),
        dayNameShort: tr(`day_${dayKey}`).slice(0, 3),
        isToday: dateStr === state.todayStr,
      };
    });
  }, [anchorDate, state.todayStr, tr]);

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, ParentCalendarSessionItem[]>();
    for (const s of state.filteredSessions) {
      const list = map.get(s.tanggalPertemuan) ?? [];
      list.push(s);
      map.set(s.tanggalPertemuan, list);
    }
    return map;
  }, [state.filteredSessions]);

  return (
    <div className="overflow-x-auto scrollbar-thin">
      <div className="grid grid-cols-7 min-w-[700px] divide-x divide-slate-300 dark:divide-slate-700 min-h-[520px] bg-white dark:bg-slate-900">
        {weekDays.map((d) => {
          const daySessions = sessionsByDate.get(d.dateStr) ?? [];
          return (
            <div
              key={d.dateStr}
              className={`flex flex-col transition-colors ${
                d.isToday ? "bg-blue-50/15 dark:bg-blue-950/20" : ""
              }`}
            >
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

              <div className="flex-1 p-2 space-y-2">
                {daySessions.map((session) => {
                  const solidColor =
                    CLASSROOM_SOLID_COLORS[session.jenjang] ?? DEFAULT_SOLID_COLOR;
                  const isCancelled = session.statusSesi === "dibatalkan";

                  const cardInner = (
                    <>
                      <h4 className="font-display text-xs font-semibold text-white leading-tight line-clamp-2">
                        {session.mapel}
                      </h4>
                      <p className="mt-1 text-[11px] font-medium text-white/90 tabular-nums">
                        {session.jamMulai} – {session.jamSelesai}
                      </p>
                      <p className="text-[10px] text-white/85 truncate mt-0.5">
                        {session.anak} · {session.guru}
                      </p>
                      {session.ruangan ? (
                        <p className="text-[9px] text-white/75 truncate mt-0.5">
                          {session.ruangan}
                        </p>
                      ) : null}
                    </>
                  );

                  if (isCancelled) {
                    return (
                      <div
                        key={session.id}
                        title={tr("calCancelledTitle", {
                          time: session.jamMulai,
                          class: session.mapel,
                        })}
                        className={`w-full rounded-md p-2.5 text-left text-white shadow-2xs opacity-60 line-through cursor-not-allowed ${solidColor}`}
                      >
                        {cardInner}
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={session.id}
                      href={`/enrollments/${session.pendaftaranId}`}
                      className={`block w-full rounded-md p-2.5 text-left text-white shadow-2xs transition-all duration-150 cursor-pointer hover:brightness-105 active:scale-[0.98] ${solidColor}`}
                    >
                      {cardInner}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MonthlyScheduleGrid() {
  const { state, actions } = useSchedule();
  const tr = useTranslations("parent");

  const anchorDate = useMemo(
    () => parseCalendarDate(state.anchorDateStr),
    [state.anchorDateStr],
  );

  const monthGridDays = useMemo(() => {
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days: Array<{
      dateStr: string;
      dayNum: number;
      isCurrentMonth: boolean;
      isToday: boolean;
    }> = [];

    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const dateStr = formatCalendarDate(new Date(year, month - 1, d));
      days.push({
        dateStr,
        dayNum: d,
        isCurrentMonth: false,
        isToday: dateStr === state.todayStr,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = formatCalendarDate(new Date(year, month, d));
      days.push({
        dateStr,
        dayNum: d,
        isCurrentMonth: true,
        isToday: dateStr === state.todayStr,
      });
    }

    const totalCells = days.length > 35 ? 42 : 35;
    const remaining = totalCells - days.length;
    for (let d = 1; d <= remaining; d++) {
      const dateStr = formatCalendarDate(new Date(year, month + 1, d));
      days.push({
        dateStr,
        dayNum: d,
        isCurrentMonth: false,
        isToday: dateStr === state.todayStr,
      });
    }

    return days;
  }, [anchorDate, state.todayStr]);

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, ParentCalendarSessionItem[]>();
    for (const s of state.filteredSessions) {
      const list = map.get(s.tanggalPertemuan) ?? [];
      list.push(s);
      map.set(s.tanggalPertemuan, list);
    }
    return map;
  }, [state.filteredSessions]);

  return (
    <div>
      <div className="grid grid-cols-7 border-b border-slate-300 dark:border-slate-700 divide-x divide-slate-300 dark:divide-slate-700 bg-slate-50/90 dark:bg-slate-800/60 text-center">
        {DAY_KEYS.map((dayKey) => {
          const dayLabel = tr(`day_${dayKey}`);
          return (
            <div
              key={dayKey}
              className="py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              <span className="hidden sm:inline">{dayLabel}</span>
              <span className="sm:hidden">{dayLabel.slice(0, 3)}</span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y divide-slate-300 dark:divide-slate-700 bg-white dark:bg-slate-900">
        {monthGridDays.map((day, idx) => {
          const daySessions = sessionsByDate.get(day.dateStr) ?? [];
          const hasSessions = daySessions.length > 0;

          return (
            <div
              key={`${day.dateStr}-${idx}`}
              className={`min-h-[95px] sm:min-h-[120px] p-2 transition-colors flex flex-col justify-between ${
                day.isCurrentMonth
                  ? "bg-white dark:bg-slate-900"
                  : "bg-slate-50/70 dark:bg-slate-950/60 text-slate-400 dark:text-slate-600"
              } ${day.isToday ? "bg-blue-50/30 dark:bg-blue-950/30" : ""}`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`size-7 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                    day.isToday
                      ? "bg-blue-600 text-white shadow-xs ring-1 ring-blue-600/30"
                      : day.isCurrentMonth
                        ? "text-slate-900 dark:text-slate-100"
                        : "text-slate-400 dark:text-slate-600"
                  }`}
                >
                  {day.dayNum}
                </span>

                {hasSessions ? (
                  <button
                    type="button"
                    onClick={() => actions.jumpToViewDate(day.dateStr, "daily")}
                    className="rounded-full bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-slate-700 dark:text-slate-300 sm:hidden cursor-pointer"
                  >
                    {daySessions.length}
                  </button>
                ) : null}
              </div>

              <div className="mt-1.5 space-y-1 overflow-hidden flex-1">
                {daySessions.slice(0, 2).map((s) => {
                  const solidColor =
                    CLASSROOM_SOLID_COLORS[s.jenjang] ?? DEFAULT_SOLID_COLOR;
                  const isCancelled = s.statusSesi === "dibatalkan";
                  const chipInner = (
                    <>
                      <span className="tabular-nums font-bold shrink-0">
                        {s.jamMulai}
                      </span>
                      <span className="truncate">{s.mapel}</span>
                    </>
                  );

                  if (isCancelled) {
                    return (
                      <div
                        key={s.id}
                        title={tr("calCancelledTitle", {
                          time: s.jamMulai,
                          class: s.mapel,
                        })}
                        className={`hidden sm:flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold truncate opacity-60 line-through cursor-not-allowed text-white shadow-2xs ${solidColor}`}
                      >
                        {chipInner}
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={s.id}
                      href={`/enrollments/${s.pendaftaranId}`}
                      title={`${s.jamMulai} ${s.mapel} (${s.anak})`}
                      className={`hidden sm:flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold truncate cursor-pointer hover:brightness-105 active:scale-[0.98] transition-all text-white shadow-2xs ${solidColor}`}
                    >
                      {chipInner}
                    </Link>
                  );
                })}

                {daySessions.length > 2 ? (
                  <button
                    type="button"
                    onClick={() => actions.jumpToViewDate(day.dateStr, "weekly")}
                    className="hidden sm:inline-block text-[9px] font-bold text-blue-600 dark:text-blue-400 pl-1 hover:underline cursor-pointer"
                  >
                    {tr("calMoreCount", { count: daySessions.length - 2 })}
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
