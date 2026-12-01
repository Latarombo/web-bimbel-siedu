"use client";

import { useState, useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Search, X } from "lucide-react";

export interface QuickSearchClassItem {
  id: number;
  name: string;
  jenjang: string;
  tingkat?: string | null;
}

export interface QuickSearchStudentItem {
  id: number; // pendaftaranId
  nama: string;
  kelasNama: string;
}

interface TeacherQuickSearchProps {
  isOpen: boolean;
  onClose: () => void;
  classes: QuickSearchClassItem[];
  students: QuickSearchStudentItem[];
}

export function TeacherQuickSearch({
  isOpen,
  onClose,
  classes,
  students,
}: TeacherQuickSearchProps) {
  const t = useTranslations("teacher");
  const router = useRouter();
  const [query, setQuery] = useState("");

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Reset query when modal closes
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (!isOpen) setQuery("");
  }

  const filteredClasses = useMemo(() => {
    if (!query.trim()) return classes.slice(0, 4);
    const q = query.toLowerCase();
    return classes.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.jenjang.toLowerCase().includes(q) ||
        (c.tingkat && c.tingkat.toLowerCase().includes(q))
    );
  }, [classes, query]);

  const filteredStudents = useMemo(() => {
    if (!query.trim()) return students.slice(0, 5);
    const q = query.toLowerCase();
    return students.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        s.kelasNama.toLowerCase().includes(q)
    );
  }, [students, query]);

  if (!isOpen) return null;

  const handleSelectClass = (id: number) => {
    onClose();
    router.push(`/teacher/classes/${id}`);
  };

  const handleSelectStudent = (id: number) => {
    onClose();
    router.push(`/teacher/grades/${id}`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-search-title"
      className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-6 md:p-20 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl animate-in fade-in-0 zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center border-b border-slate-200 dark:border-slate-800 px-4 py-3 bg-white dark:bg-slate-900">
          <Search className="size-5 text-slate-400 dark:text-slate-500 shrink-0 mr-3" aria-hidden="true" />
          <input
            id="quick-search-title"
            type="search"
            autoFocus
            aria-label={t("tQuickSearchAria")}
            placeholder={t("tQuickSearchPlaceholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-base sm:text-sm text-slate-950 dark:text-slate-50 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus-visible:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("classDetailClearStudentSearch")}
              className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/20"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-block rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
              ESC
            </kbd>
          )}
        </div>

        {/* Search Results List */}
        <div className="max-h-96 overflow-y-auto p-2 space-y-4">
          {/* Section: Kelas */}
          {filteredClasses.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                Kelas Diampu
              </p>
              <div className="mt-1 space-y-0.5">
                {filteredClasses.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectClass(c.id)}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs sm:text-sm text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer group"
                  >
                    <div>
                      <span className="font-semibold text-slate-950 dark:text-slate-50 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                        {c.name}
                      </span>
                      <span className="ml-2 text-xs text-slate-600 dark:text-slate-400">
                        {c.jenjang} {c.tingkat ? `· ${c.tingkat}` : ""}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Section: Siswa */}
          {filteredStudents.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                Murid
              </p>
              <div className="mt-1 space-y-0.5">
                {filteredStudents.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectStudent(s.id)}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs sm:text-sm text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer group"
                  >
                    <div>
                      <span className="font-semibold text-slate-950 dark:text-slate-50 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                        {s.nama}
                      </span>
                      <span className="ml-2 text-xs text-slate-600 dark:text-slate-400">
                        {s.kelasNama}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredClasses.length === 0 && filteredStudents.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
              Tidak ada hasil yang sesuai dengan kata kunci &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>

        {/* Footer Hint */}
        <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-4 py-2 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
          <span>Tekan ESC untuk menutup</span>
          <span>{t("tQuickSearchHint")}</span>
        </div>
      </div>
    </div>
  );
}
