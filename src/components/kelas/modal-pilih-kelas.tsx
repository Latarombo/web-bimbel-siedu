"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import type { KelasKatalog } from "@/lib/kelas";
import { NativeDialog } from "@/components/common/native-dialog";
import { matchesTingkat } from "@/lib/katalog-shared";

type Props = {
  currentClassId: number;
  currentJenjang: string;
  currentTingkat?: string | null;
  currentMapel?: string;
  classes: KelasKatalog[];
};

const JENJANG_BUTTONS = [
  { id: "TK", label: "TK" },
  { id: "SD", label: "SD" },
  { id: "SMP", label: "SMP" },
  { id: "SMA", label: "SMA" },
] as const;

const KELAS_PER_JENJANG: Record<string, Array<{ value: string; labelKey: string; labelValue: string | number }>> = {
  SD: [
    { value: "Kelas 1", labelKey: "gradeLabel", labelValue: 1 },
    { value: "Kelas 2", labelKey: "gradeLabel", labelValue: 2 },
    { value: "Kelas 3", labelKey: "gradeLabel", labelValue: 3 },
    { value: "Kelas 4", labelKey: "gradeLabel", labelValue: 4 },
    { value: "Kelas 5", labelKey: "gradeLabel", labelValue: 5 },
    { value: "Kelas 6", labelKey: "gradeLabel", labelValue: 6 },
  ],
  SMP: [
    { value: "Kelas 7", labelKey: "gradeLabel", labelValue: 7 },
    { value: "Kelas 8", labelKey: "gradeLabel", labelValue: 8 },
    { value: "Kelas 9", labelKey: "gradeLabel", labelValue: 9 },
  ],
  SMA: [
    { value: "Kelas 10", labelKey: "gradeLabel", labelValue: 10 },
    { value: "Kelas 11", labelKey: "gradeLabel", labelValue: 11 },
    { value: "Kelas 12", labelKey: "gradeLabel", labelValue: 12 },
  ],
  TK: [
    { value: "TK A", labelKey: "kindergartenLabel", labelValue: "A" },
    { value: "TK B", labelKey: "kindergartenLabel", labelValue: "B" },
  ],
};



function resolveInitialTingkat(currentTingkat: string | null | undefined, jenjang: string): string {
  const options = KELAS_PER_JENJANG[jenjang.toUpperCase()] || KELAS_PER_JENJANG.SD;
  if (!currentTingkat) return options[0]?.value ?? "Kelas 1";
  const found = options.find((opt) => matchesTingkat(currentTingkat, opt.value, jenjang));
  return found ? found.value : options[0]?.value ?? "Kelas 1";
}

export function ModalPilihKelas({
  currentClassId,
  currentJenjang,
  currentTingkat,
  currentMapel,
  classes,
}: Props) {
  const tCommon = useTranslations("common");
  const tr = useTranslations("public");
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedJenjang, setSelectedJenjang] = useState<string>(currentJenjang || "SD");
  const [selectedTingkat, setSelectedTingkat] = useState<string>(() =>
    resolveInitialTingkat(currentTingkat, currentJenjang)
  );

  // Sinkronisasi jenjang & tingkat saat modal dibuka
  const [prevSync, setPrevSync] = useState({ isOpen, currentJenjang, currentTingkat });
  if (
    isOpen !== prevSync.isOpen ||
    currentJenjang !== prevSync.currentJenjang ||
    currentTingkat !== prevSync.currentTingkat
  ) {
    setPrevSync({ isOpen, currentJenjang, currentTingkat });
    if (isOpen) {
      const validJenjang = currentJenjang || "SD";
      setSelectedJenjang(validJenjang);
      setSelectedTingkat(resolveInitialTingkat(currentTingkat, validJenjang));
    }
  }

  const normalizedJenjang = selectedJenjang.toUpperCase();
  const kelasOptions = KELAS_PER_JENJANG[normalizedJenjang] || KELAS_PER_JENJANG.SD;

  function findTargetClass(jenjang: string, tingkat: string) {
    // 1. Cari kelas dengan mata pelajaran yang sama
    const sameMapel = classes.find(
      (c) =>
        c.jenjang.toUpperCase() === jenjang.toUpperCase() &&
        matchesTingkat(c.tingkat, tingkat, jenjang) &&
        (!currentMapel || c.mapel.toLowerCase() === currentMapel.toLowerCase())
    );
    if (sameMapel) return sameMapel;

    // 2. Cari kelas apapun di tingkat tersebut
    return classes.find(
      (c) =>
        c.jenjang.toUpperCase() === jenjang.toUpperCase() &&
        matchesTingkat(c.tingkat, tingkat, jenjang)
    );
  }

  function handleSelectJenjang(jenjangId: string) {
    setSelectedJenjang(jenjangId);
    const opts = KELAS_PER_JENJANG[jenjangId.toUpperCase()] || [];
    if (opts.length > 0) {
      setSelectedTingkat(opts[0].value);
    }
  }

  function handleClassClick(tingkatVal: string) {
    setSelectedTingkat(tingkatVal);
    const target = findTargetClass(selectedJenjang, tingkatVal);
    if (target) {
      setIsOpen(false);
      if (target.id !== currentClassId) {
        router.push(`/classes/${target.id}`);
      }
    }
  }

  function handleApply() {
    const target = findTargetClass(selectedJenjang, selectedTingkat);
    if (target) {
      setIsOpen(false);
      if (target.id !== currentClassId) {
        router.push(`/classes/${target.id}`);
      }
    } else {
      // Fallback: kelas apapun pada jenjang ini
      const fallback = classes.find(
        (c) => c.jenjang.toUpperCase() === selectedJenjang.toUpperCase()
      );
      if (fallback) {
        setIsOpen(false);
        if (fallback.id !== currentClassId) {
          router.push(`/classes/${fallback.id}`);
        }
      }
    }
  }

  return (
    <>
      {/* Tombol filter di seberang judul Detail Pelaksanaan Kelas */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-brand hover:text-brand hover:bg-blue-50/40 dark:hover:bg-blue-500/10 shadow-2xs transition-colors cursor-pointer"
        aria-label={tr("modalPickAria")}
      >
        <SlidersHorizontal className="size-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
        <span>{tr("modalPickButton")}</span>
      </button>

      {/* Modal Dialog Berdesain Mirip Filter Tab Katalog */}
      <NativeDialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        ariaLabelledBy="filter-detail-dialog-title"
      >
        <div
          data-lenis-prevent
          className="relative w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-6 sm:p-7 shadow-2xl transition-all border border-slate-100 dark:border-slate-800/70 max-h-[90vh] overflow-y-auto"
        >
            {/* Tombol Tutup Silang di pojok kanan atas */}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label={tCommon("closeDialog")}
              className="absolute top-5 right-5 rounded-full p-1.5 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-600 dark:hover:text-slate-400 transition cursor-pointer"
            >
              <X className="size-5" />
            </button>

            {/* Header Dialog */}
            <div className="pr-6">
              <h2
                id="filter-detail-dialog-title"
                className="text-lg sm:text-xl font-bold tracking-tight text-foreground"
              >
                {tr("selectLevelAndClass")}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {tr("modalPickSubtitle")}
              </p>
            </div>

            {/* Bagian 1: Pilihan Jenjang (Sesuai Gaya Katalog) */}
            <div className="mt-5">
              <div className="grid grid-cols-2 gap-2.5">
                {JENJANG_BUTTONS.map((item) => {
                  const isActive = selectedJenjang.toUpperCase() === item.id.toUpperCase();
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectJenjang(item.id)}
                      className={`rounded-lg py-2.5 px-4 text-center text-sm font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? "border-2 border-brand bg-brand-soft text-brand font-bold"
                          : "border border-border bg-white dark:bg-slate-900 text-foreground hover:bg-slate-50 dark:hover:bg-slate-900/40"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bagian 2: Pilih Kelas (Sesuai Gaya Katalog) */}
            <div className="mt-6 pt-4 border-t border-border">
              <h3 className="text-sm font-semibold text-foreground mb-3">
                {tr("chooseClass")}
              </h3>

              <div className="grid grid-cols-2 gap-2">
                {kelasOptions.map((opt) => {
                  const target = findTargetClass(selectedJenjang, opt.value);
                  const isAvailable = Boolean(target);
                  const isCurrent = isAvailable && target?.id === currentClassId;
                  const isSelected = selectedTingkat === opt.value || isCurrent;

                  if (!isAvailable) {
                    return (
                      <div
                        key={opt.value}
                        className="rounded-lg py-2 px-3 text-center text-sm font-medium border border-dashed border-border/70 bg-slate-50 dark:bg-slate-900/40 text-slate-300 dark:text-slate-600 select-none cursor-not-allowed flex items-center justify-between"
                      >
                        <span>{tr(opt.labelKey, { grade: opt.labelValue })}</span>
                        <span className="text-[10px] text-slate-600 dark:text-slate-400">{tr("modalPickNotAvailable")}</span>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleClassClick(opt.value)}
                      className={`rounded-lg py-2 px-3 text-center text-sm font-medium transition-colors cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? "border-2 border-brand bg-brand-soft text-brand font-bold"
                          : "border border-border bg-white dark:bg-slate-900 text-body hover:bg-slate-50 dark:hover:bg-slate-900/40"
                      }`}
                    >
                      <span>{tr(opt.labelKey, { grade: opt.labelValue })}</span>
                      {isCurrent ? (
                        <span className="text-[10px] text-brand font-bold">{tr("modalPickCurrent")}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bagian 3: Tombol Aksi Bawah */}
            <div className="mt-6 pt-4 border-t border-border flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleApply}
                className="flex-1 rounded-lg bg-brand hover:bg-brand-strong text-white py-2.5 px-4 font-bold text-sm transition-colors cursor-pointer"
              >
                {tr("modalPickApply")}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg border border-border py-2.5 px-4 text-xs font-semibold text-muted hover:bg-slate-50 dark:hover:bg-slate-900/40 hover:text-foreground transition-colors cursor-pointer"
              >
                {tr("cardSelectClose")}
              </button>
            </div>
          </div>
      </NativeDialog>
    </>
  );
}
