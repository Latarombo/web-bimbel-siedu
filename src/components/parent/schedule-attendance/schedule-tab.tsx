"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Card, CardPad } from "@/components/ui/card";
import {
  ScheduleProvider,
  useSchedule,
  type ParentCalendarClassOption,
  type ParentCalendarSessionItem,
} from "./schedule-context";
import {
  CalendarToolbar,
  DailyScheduleView,
  WeeklyScheduleGrid,
  MonthlyScheduleGrid,
} from "./schedule-views";

function ScheduleContent() {
  const { state } = useSchedule();
  const tr = useTranslations("parent");

  if (state.classes.length === 0 && state.sessions.length === 0) {
    return (
      <Card className="mt-4 border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
        <CardPad className="py-14 text-center">
          <p className="text-base font-bold text-slate-800 dark:text-slate-200">
            {tr("text171")}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs sm:text-sm text-muted leading-relaxed">
            {tr("calEmptyClasses")}
          </p>
        </CardPad>
      </Card>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xs">
      <CalendarToolbar />
      {state.viewMode === "daily" ? (
        <DailyScheduleView />
      ) : state.viewMode === "monthly" ? (
        <MonthlyScheduleGrid />
      ) : (
        <WeeklyScheduleGrid />
      )}
    </div>
  );
}

export function ScheduleTab({
  sessions,
  classes,
  todayStr,
  locale,
}: {
  sessions: ParentCalendarSessionItem[];
  classes: ParentCalendarClassOption[];
  todayStr: string;
  locale: string;
}) {
  return (
    <ScheduleProvider
      sessions={sessions}
      classes={classes}
      todayStr={todayStr}
      locale={locale}
    >
      <ScheduleContent />
    </ScheduleProvider>
  );
}
