"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { NativeDialog } from "@/components/common/native-dialog";

export type FilterKatalogModalProps = {
  isOpen: boolean;
  onClose: () => void;
  currentJenjang: string;
  currentTingkat?: string;
  currentQ?: string;
  currentSort?: string;
  translations: {
    welcomeTitle: string;
    welcomeSubtitle: string;
    chooseClass: string;
    applyFilterSelection: string;
    resetFilter: string;
    allLevelsFull: string;
  };
};

type JenjangKey = "TK" | "SD" | "SMP" | "SMA" | "Semua";

const JENJANG_BUTTONS: Array<{ id: JenjangKey; label: string; labelKey?: string }> = [
  { id: "TK", label: "TK" },
  { id: "SD", label: "SD" },
  { id: "SMP", label: "SMP" },
  { id: "SMA", label: "SMA" },
  { id: "Semua", label: "", labelKey: "filterAllLevels" },
];

const KELAS_PER_JENJANG: Record<
  JenjangKey,
  Array<{ value: string; labelKey: string; labelValue?: string | number }>
> = {
  TK: [
    { value: "TK A", labelKey: "kindergartenLabel", labelValue: "A" },
    { value: "TK B", labelKey: "kindergartenLabel", labelValue: "B" },
    { value: "Semua", labelKey: "filterAllClassesTK" },
  ],
  SD: [
    { value: "Kelas 1", labelKey: "gradeLabel", labelValue: 1 },
    { value: "Kelas 2", labelKey: "gradeLabel", labelValue: 2 },
    { value: "Kelas 3", labelKey: "gradeLabel", labelValue: 3 },
    { value: "Kelas 4", labelKey: "gradeLabel", labelValue: 4 },
    { value: "Kelas 5", labelKey: "gradeLabel", labelValue: 5 },
    { value: "Kelas 6", labelKey: "gradeLabel", labelValue: 6 },
    { value: "Semua", labelKey: "filterAllClassesSD" },
  ],
  SMP: [
    { value: "Kelas 7", labelKey: "gradeLabel", labelValue: 7 },
    { value: "Kelas 8", labelKey: "gradeLabel", labelValue: 8 },
    { value: "Kelas 9", labelKey: "gradeLabel", labelValue: 9 },
    { value: "Semua", labelKey: "filterAllClassesSMP" },
  ],
  SMA: [
    { value: "Kelas 10", labelKey: "gradeLabel", labelValue: 10 },
    { value: "Kelas 11", labelKey: "gradeLabel", labelValue: 11 },
    { value: "Kelas 12", labelKey: "gradeLabel", labelValue: 12 },
    { value: "Semua", labelKey: "filterAllClassesSMA" },
  ],
  Semua: [
    { value: "Semua", labelKey: "filterAllClassesAndLevels" },
  ],
};

export function FilterKatalogModal({
  isOpen,
  onClose,
  currentJenjang,
  currentTingkat,
  currentQ = "",
  currentSort = "terbaru",
  translations,
}: FilterKatalogModalProps) {
  const tCommon = useTranslations("common");
  const tr = useTranslations("public");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [selectedJenjang, setSelectedJenjang] = useState<JenjangKey>(
    currentJenjang === "TK" || currentJenjang === "SD" || currentJenjang === "SMP" || currentJenjang === "SMA"
      ? currentJenjang
      : "Semua",
  );
  const [selectedTingkat, setSelectedTingkat] = useState<string>(
    currentTingkat || "Semua",
  );

  // Sinkronisasi state saat modal dibuka
  const [prevSync, setPrevSync] = useState({ isOpen, currentJenjang, currentTingkat });
  if (
    isOpen !== prevSync.isOpen ||
    currentJenjang !== prevSync.currentJenjang ||
    currentTingkat !== prevSync.currentTingkat
  ) {
    setPrevSync({ isOpen, currentJenjang, currentTingkat });
    if (isOpen) {
      const validJenjang =
        currentJenjang === "TK" || currentJenjang === "SD" || currentJenjang === "SMP" || currentJenjang === "SMA"
          ? currentJenjang
          : "Semua";
      setSelectedJenjang(validJenjang);
      setSelectedTingkat(currentTingkat || "Semua");
    }
  }

  function handleSelectJenjang(jenjang: JenjangKey) {
    setSelectedJenjang(jenjang);
    setSelectedTingkat("Semua");
  }

  function handleApplyWith(
    targetJenjang: JenjangKey,
    targetTingkat: string,
  ) {
    const params = new URLSearchParams();
    if (currentQ) params.set("q", currentQ);
    if (targetJenjang !== "Semua") params.set("jenjang", targetJenjang);
    if (targetTingkat && targetTingkat !== "Semua") params.set("tingkat", targetTingkat);
    if (currentSort !== "terbaru") params.set("sort", currentSort);

    startTransition(() => {
      router.push(`/classes${params.size ? `?${params.toString()}` : ""}`);
      onClose();
    });
  }

  function handleApply() {
    handleApplyWith(selectedJenjang, selectedTingkat);
  }

  function handleClassClick(val: string) {
    setSelectedTingkat(val);
    handleApplyWith(selectedJenjang, val);
  }

  function handleReset() {
    setSelectedJenjang("Semua");
    setSelectedTingkat("Semua");
    startTransition(() => {
      router.push("/classes");
      onClose();
    });
  }

  const kelasOptions = KELAS_PER_JENJANG[selectedJenjang] ?? KELAS_PER_JENJANG.Semua;

  return (
    <NativeDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="filter-dialog-title"
    >
      <div
        data-lenis-prevent
        className="relative w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-6 sm:p-7 shadow-2xl transition-all border border-slate-100 dark:border-slate-800/70 max-h-[90vh] overflow-y-auto"
      >
        {/* Tombol Tutup Silang di pojok kanan atas */}
        <button
          type="button"
          onClick={onClose}
          aria-label={tCommon("closeDialog")}
          className="absolute top-5 right-5 rounded-full p-1.5 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-600 dark:hover:text-slate-400 transition cursor-pointer"
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {/* Header Dialog */}
        <div className="pr-6">
          <h2
            id="filter-dialog-title"
            className="text-lg sm:text-xl font-bold tracking-tight text-foreground"
          >
            {translations.welcomeTitle}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {translations.welcomeSubtitle}
          </p>
        </div>

        {/* Bagian 1: Pilihan Jenjang */}
        <div className="mt-5">
          <div className="grid grid-cols-2 gap-2.5">
            {JENJANG_BUTTONS.map((item) => {
              const isActive = selectedJenjang === item.id;
              const isSemua = item.id === "Semua";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectJenjang(item.id)}
                  className={`rounded-lg py-2.5 px-4 text-center text-sm font-semibold transition-colors cursor-pointer ${
                    isSemua ? "col-span-2" : ""
                  } ${
                    isActive
                      ? "border-2 border-brand bg-brand-soft text-brand font-bold"
                      : "border border-border bg-white dark:bg-slate-900 text-foreground hover:bg-slate-50 dark:hover:bg-slate-900/40"
                  }`}
                >
                  {item.labelKey ? tr(item.labelKey) : item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bagian 2: Pilih Kelas */}
        <div className="mt-6 pt-4 border-t border-border">
          <h3 className="text-sm font-semibold text-foreground mb-3">
            {translations.chooseClass}
          </h3>

          <div className="grid grid-cols-2 gap-2">
            {kelasOptions.map((opt) => {
              const isClassActive = selectedTingkat === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleClassClick(opt.value)}
                  className={`rounded-lg py-2 px-3 text-center text-sm font-medium transition-colors cursor-pointer ${
                    isClassActive
                      ? "border-2 border-brand bg-brand-soft text-brand font-bold"
                      : "border border-border bg-white dark:bg-slate-900 text-body hover:bg-slate-50 dark:hover:bg-slate-900/40"
                  }`}
                >
                  {tr(opt.labelKey, { grade: opt.labelValue ?? "" })}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bagian 3: Tombol Aksi Bawah */}
        <div className="mt-6 pt-4 border-t border-border flex items-center gap-2.5">
          <button
            type="button"
            disabled={isPending}
            onClick={handleApply}
            className="flex-1 rounded-lg bg-brand hover:bg-brand-strong text-white py-2.5 px-4 font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            {isPending ? tr("catalogLoading") : translations.applyFilterSelection}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="rounded-lg border border-border py-2.5 px-4 text-xs font-semibold text-muted hover:bg-slate-50 dark:hover:bg-slate-900/40 hover:text-foreground transition-colors cursor-pointer"
          >
            {translations.resetFilter}
          </button>
        </div>
      </div>
    </NativeDialog>
  );
}
