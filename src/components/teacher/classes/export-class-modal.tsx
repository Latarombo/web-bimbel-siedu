"use client";

import { useState, useRef } from "react";
import { X } from "lucide-react";
import { NativeDialog } from "@/components/common/native-dialog";
import { useTranslations } from "next-intl";

export type ExportType = "summary" | "attendance" | "grades";

interface ExportClassModalProps {
  isOpen: boolean;
  onClose: () => void;
  classId: number;
  initialType?: ExportType;
}

const EXPORT_OPTIONS: {
  id: ExportType;
  titleKey: string;
  descKey: string;
}[] = [
  { id: "summary", titleKey: "exportOptionSummaryTitle", descKey: "exportOptionSummaryDesc" },
  { id: "attendance", titleKey: "exportOptionAttendanceTitle", descKey: "exportOptionAttendanceDesc" },
  { id: "grades", titleKey: "exportOptionGradesTitle", descKey: "exportOptionGradesDesc" },
];

export function ExportClassModal({
  isOpen,
  onClose,
  classId,
  initialType = "summary",
}: ExportClassModalProps) {
  const t = useTranslations("teacher");
  const [selectedType, setSelectedType] = useState<ExportType>(initialType);
  const [prevInitialType, setPrevInitialType] = useState(initialType);
  if (initialType !== prevInitialType) {
    setPrevInitialType(initialType);
    setSelectedType(initialType);
  }
  const modalRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const downloadUrl = `/api/export/class/${classId}?type=${selectedType}`;

  return (
    <NativeDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="export-modal-title"
    >
      <div
        ref={modalRef}
        className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3
              id="export-modal-title"
              className="text-base font-semibold text-slate-950 dark:text-slate-50 tracking-tight"
            >
              {t("exportTitle")}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t("exportDesc")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("exportCloseAria")}
            className="grid size-8 place-items-center rounded-md text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body: Radio options */}
        <div className="p-6 space-y-3">
          {EXPORT_OPTIONS.map((opt) => {
            const isSelected = selectedType === opt.id;
            return (
              <label
                key={opt.id}
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  isSelected
                    ? "border-blue-600 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/20"
                    : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900"
                }`}
              >
                <input
                  type="radio"
                  name="exportType"
                  value={opt.id}
                  checked={isSelected}
                  onChange={() => setSelectedType(opt.id)}
                  className="mt-0.5 size-4 text-blue-600 dark:text-blue-400 focus:ring-blue-500 border-slate-300 dark:border-slate-700"
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100">
                    {t(opt.titleKey)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t(opt.descKey)}
                  </p>
                </div>
              </label>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50/70 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-950 dark:hover:text-white hover:border-slate-400 dark:hover:border-slate-600 transition-colors cursor-pointer"
          >
            <span>{t("qamCancel")}</span>
          </button>

          <a
            href={downloadUrl}
            download
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-xs transition-colors cursor-pointer"
          >
            <span>{t("exportDownload")}</span>
          </a>
        </div>
      </div>
    </NativeDialog>
  );
}
