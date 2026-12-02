"use client";

import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import React, { useId } from "react";
import { Link } from "@/i18n/navigation";

export interface UnderlineTabItem<T extends string = string> {
  id: T;
  label: React.ReactNode;
  href?: string;
  ariaLabel?: string;
  count?: number;
  badge?: React.ReactNode;
  attention?: boolean;
}

export interface UnderlineTabsProps<T extends string = string> {
  tabs: readonly UnderlineTabItem<T>[] | UnderlineTabItem<T>[];
  activeTab: T;
  onChange?: (id: T) => void;
  ariaLabel?: string;
  layoutId?: string;
  className?: string;
  navClassName?: string;
  tabClassName?: string;
  indicatorClassName?: string;
}

export function UnderlineTabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel = "Tabs",
  layoutId,
  className = "",
  navClassName = "",
  tabClassName = "",
  indicatorClassName = "",
}: UnderlineTabsProps<T>) {
  const autoId = useId();
  const groupId = layoutId ?? `underline-tabs-${autoId}`;
  const shouldReduceMotion = useReducedMotion();
  const hasLinks = tabs.some((t) => Boolean(t.href));

  return (
    <div
      className={`border-b border-slate-200 dark:border-slate-800 overflow-x-auto scrollbar-none ${className}`}
    >
      <LayoutGroup id={groupId}>
        <nav
          className={`flex space-x-6 sm:space-x-8 min-w-max pb-px ${navClassName}`}
          aria-label={ariaLabel}
          role={hasLinks ? undefined : "tablist"}
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const activeTextClass = tab.attention
              ? "text-amber-700 dark:text-amber-400"
              : "text-blue-600 dark:text-blue-400";
            const activeBadgeClass = tab.attention
              ? "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300"
              : "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300";
            const activeIndicatorColor = tab.attention
              ? "bg-amber-500"
              : "bg-blue-600 dark:bg-blue-400";

            const sharedClassName = `relative pb-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer select-none whitespace-nowrap focus-visible:outline-none focus-visible:text-blue-600 dark:focus-visible:text-blue-400 ${
              isActive
                ? activeTextClass
                : "text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100"
            } ${tabClassName}`;

            const innerContent = (
              <>
                <span className="flex items-center gap-2">
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full tabular-nums ${
                        isActive
                          ? activeBadgeClass
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                  {tab.badge}
                </span>

                {isActive && (
                  <motion.div
                    layoutId={`${groupId}-active-indicator`}
                    className={`absolute -bottom-px left-0 right-0 h-[3px] z-10 rounded-full ${activeIndicatorColor} ${indicatorClassName}`}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 400, damping: 32 }
                    }
                  />
                )}
              </>
            );

            if (tab.href) {
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={tab.ariaLabel}
                  className={sharedClassName}
                >
                  {innerContent}
                </Link>
              );
            }

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={tab.ariaLabel}
                onClick={() => onChange?.(tab.id)}
                className={sharedClassName}
              >
                {innerContent}
              </button>
            );
          })}
        </nav>
      </LayoutGroup>
    </div>
  );
}
