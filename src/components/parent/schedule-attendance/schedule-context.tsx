"use client";

import React, { createContext, use, useMemo, useState } from "react";

export interface ParentCalendarSessionItem {
  id: string;
  pendaftaranId: number;
  kelasId: number;
  jadwalItemId: number;
  tanggalPertemuan: string; // "YYYY-MM-DD"
  jamMulai: string; // "HH:mm"
  jamSelesai: string; // "HH:mm"
  mapel: string;
  kelasNama: string;
  guru: string;
  ruangan: string | null;
  anak: string;
  jenjang: string;
  tingkat?: string | null;
  statusSesi: string; // "terjadwal" | "selesai" | "dibatalkan"
}

export interface ParentCalendarClassOption {
  id: number;
  label: string;
}

export type ScheduleViewMode = "daily" | "weekly" | "monthly";

export function parseCalendarDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatCalendarDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getCalendarSunday(d: Date): Date {
  const date = new Date(d);
  const diff = date.getDate() - date.getDay();
  return new Date(date.getFullYear(), date.getMonth(), diff);
}

interface ScheduleState {
  sessions: ParentCalendarSessionItem[];
  filteredSessions: ParentCalendarSessionItem[];
  classes: ParentCalendarClassOption[];
  todayStr: string;
  locale: string;
  viewMode: ScheduleViewMode;
  anchorDateStr: string;
  selectedClassId: number | null;
}

interface ScheduleActions {
  setViewMode: (mode: ScheduleViewMode) => void;
  setSelectedClassId: (kelasId: number | null) => void;
  handleToday: () => void;
  handlePrev: () => void;
  handleNext: () => void;
  jumpToViewDate: (dateStr: string, mode: ScheduleViewMode) => void;
}

interface ScheduleContextValue {
  state: ScheduleState;
  actions: ScheduleActions;
}

const ScheduleContext = createContext<ScheduleContextValue | null>(null);

export function ScheduleProvider({
  children,
  sessions,
  classes,
  todayStr,
  locale,
}: {
  children: React.ReactNode;
  sessions: ParentCalendarSessionItem[];
  classes: ParentCalendarClassOption[];
  todayStr: string;
  locale: string;
}) {
  const [viewMode, setViewMode] = useState<ScheduleViewMode>("weekly");
  const [anchorDateStr, setAnchorDateStr] = useState<string>(todayStr);
  const [rawSelectedClassId, setSelectedClassId] = useState<number | null>(null);

  // Turunkan langsung saat render agar reset otomatis bila filter anak di URL berubah
  const selectedClassId =
    rawSelectedClassId !== null && classes.some((c) => c.id === rawSelectedClassId)
      ? rawSelectedClassId
      : null;

  const filteredSessions = useMemo(() => {
    if (selectedClassId === null) return sessions;
    return sessions.filter((s) => s.kelasId === selectedClassId);
  }, [sessions, selectedClassId]);

  const handleToday = () => {
    setAnchorDateStr(todayStr);
  };

  const shiftAnchor = (direction: -1 | 1) => {
    const d = parseCalendarDate(anchorDateStr);
    if (viewMode === "daily") {
      d.setDate(d.getDate() + direction);
    } else if (viewMode === "weekly") {
      d.setDate(d.getDate() + direction * 7);
    } else {
      d.setMonth(d.getMonth() + direction);
    }
    setAnchorDateStr(formatCalendarDate(d));
  };

  const jumpToViewDate = (dateStr: string, mode: ScheduleViewMode) => {
    setAnchorDateStr(dateStr);
    setViewMode(mode);
  };

  return (
    <ScheduleContext
      value={{
        state: {
          sessions,
          filteredSessions,
          classes,
          todayStr,
          locale,
          viewMode,
          anchorDateStr,
          selectedClassId,
        },
        actions: {
          setViewMode,
          setSelectedClassId,
          handleToday,
          handlePrev: () => shiftAnchor(-1),
          handleNext: () => shiftAnchor(1),
          jumpToViewDate,
        },
      }}
    >
      {children}
    </ScheduleContext>
  );
}

export function useSchedule() {
  const context = use(ScheduleContext);
  if (!context) {
    throw new Error("useSchedule must be used within ScheduleProvider");
  }
  return context;
}
