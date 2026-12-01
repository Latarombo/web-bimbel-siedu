"use client";

import { useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { QuickAssessmentModal } from "@/components/teacher/classes/quick-assessment-modal";
import { FilterDropdown } from "@/components/ui/filter-dropdown";
import { TruncatedText } from "@/components/ui/tooltip";
import {
  Search,
  FileEdit,
  BookOpen,
  Eye,
  Pencil,
  ClipboardCheck,
  X,
} from "lucide-react";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import { TablePagination } from "@/components/ui/table-pagination";
import { Badge } from "@/components/ui/badge";
import { TableActionIconLink } from "@/components/ui/table-action-button";

export interface AssessmentItem {
  id: number;
  nama: string;
  kelasId: number;
  kelasNama: string;
  jenjang: string;
  tingkat?: string | null;
  tanggal: string; // YYYY-MM-DD
  nilaiMaksimum: number;
  draf: boolean;
  diterbitkanPada?: string | null;
  countDinilai: number;
  countTidakIkut: number;
  countBelum: number;
  totalSiswa: number;
}

export interface StudentGradeItem {
  id: number; // pendaftaranId
  anakId: number;
  nama: string;
  kelasId: number;
  kelasNama: string;
  jenjang: string;
  tingkat?: string | null;
  jumlahNilai: number;
  rataRata: number | null;
  nilaiTerakhir?: string | null; // YYYY-MM-DD
  status: "terdaftar" | "tertunggak" | string;
}

export interface ClassFilterOption {
  id: number;
  nama: string;
  jenjang: string;
  tingkat?: string | null;
}

export interface TeacherGradesViewProps {
  assessments: AssessmentItem[];
  students: StudentGradeItem[];
  classes: ClassFilterOption[];
  locale: string;
  initialTab?: "tugas" | "murid";
  stats: {
    totalAssessments: number;
    totalPublished: number;
    studentsGraded: number;
    studentsUngraded: number;
  };
}

const ITEMS_PER_PAGE = 10;

export function TeacherGradesView({
  assessments,
  students,
  classes,
  locale,
  initialTab = "tugas",
  stats,
}: TeacherGradesViewProps) {
  const t = useTranslations("teacher");
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"tugas" | "murid">(initialTab);
  const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState(false);

  // Filter states for Tab 1 (Asesmen Kelas)
  const [assessmentSearch, setAssessmentSearch] = useState("");
  const [assessmentClassFilter, setAssessmentClassFilter] = useState<string>("all");
  const [assessmentStatusFilter, setAssessmentStatusFilter] = useState<"all" | "terbit" | "draf">("all");
  const [assessmentPage, setAssessmentPage] = useState(1);

  // Filter states for Tab 2 (Rekap Murid)
  const [studentSearch, setStudentSearch] = useState("");
  const [studentClassFilter, setStudentClassFilter] = useState<string>("all");
  const [studentGradeStatusFilter, setStudentGradeStatusFilter] = useState<"all" | "sudah" | "belum">("all");
  const [studentPage, setStudentPage] = useState(1);

  const classFilterOptions = useMemo(() => [
    { value: "all", label: t("allClasses") },
    ...classes.map((c) => ({
      value: String(c.id),
      label: `${c.nama} · ${c.jenjang}`,
    })),
  ], [classes, t]);

  const assessmentStatusOptions = useMemo(() => [
    { value: "all", label: t("gradesViewAllStatuses") },
    { value: "terbit", label: t("gradesViewPublishedLabel") },
    { value: "draf", label: t("gradesViewDraftLabel") },
  ], [t]);

  const studentGradeStatusOptions = useMemo(() => [
    { value: "all", label: t("gradesViewAllStudents") },
    { value: "sudah", label: t("gradesViewGradedFilter") },
    { value: "belum", label: t("gradesViewUngradedFilter") },
  ], [t]);

  // Filtered Assessments
  const filteredAssessments = useMemo(() => {
    return assessments.filter((a) => {
      if (assessmentClassFilter !== "all" && String(a.kelasId) !== assessmentClassFilter) {
        return false;
      }
      if (assessmentStatusFilter === "terbit" && a.draf) return false;
      if (assessmentStatusFilter === "draf" && !a.draf) return false;
      if (assessmentSearch.trim()) {
        const q = assessmentSearch.toLowerCase();
        const matchName = a.nama.toLowerCase().includes(q);
        const matchClass = a.kelasNama.toLowerCase().includes(q);
        const matchJenjang = a.jenjang.toLowerCase().includes(q);
        if (!matchName && !matchClass && !matchJenjang) return false;
      }
      return true;
    });
  }, [assessments, assessmentClassFilter, assessmentStatusFilter, assessmentSearch]);

  const totalAssessmentPages = Math.ceil(filteredAssessments.length / ITEMS_PER_PAGE) || 1;
  const paginatedAssessments = useMemo(() => {
    const start = (assessmentPage - 1) * ITEMS_PER_PAGE;
    return filteredAssessments.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredAssessments, assessmentPage]);

  // Filtered Students
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (studentClassFilter !== "all" && String(s.kelasId) !== studentClassFilter) {
        return false;
      }
      if (studentGradeStatusFilter === "sudah" && s.jumlahNilai === 0) return false;
      if (studentGradeStatusFilter === "belum" && s.jumlahNilai > 0) return false;
      if (studentSearch.trim()) {
        const q = studentSearch.toLowerCase();
        const matchName = s.nama.toLowerCase().includes(q);
        const matchClass = s.kelasNama.toLowerCase().includes(q);
        if (!matchName && !matchClass) return false;
      }
      return true;
    });
  }, [students, studentClassFilter, studentGradeStatusFilter, studentSearch]);

  const totalStudentPages = Math.ceil(filteredStudents.length / ITEMS_PER_PAGE) || 1;
  const paginatedStudents = useMemo(() => {
    const start = (studentPage - 1) * ITEMS_PER_PAGE;
    return filteredStudents.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredStudents, studentPage]);

  // Helper date formatter
  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return "-";
    try {
      const d = new Date(`${dateStr}T00:00:00+07:00`);
      return d.toLocaleDateString(locale === "en" ? "en-GB" : "id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-6">
      {/* 1. Page Header (Clean, zero gradients) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
            {t("gradesViewTitle")}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {t("gradesViewDescription")}
          </p>
        </div>

        {classes.length > 0 ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsAssessmentModalOpen(true)}
              className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
            >
              <span>{t("gradesViewNewTask")}</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* 2. Banner Perlu Dinilai (Hanya Muncul Saat Ada Antrean Siswa Belum Dinilai) */}
      {stats.studentsUngraded > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/40 px-4 py-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <p className="font-medium">
              {t.rich("gradesViewUngradedBanner", {
                count: stats.studentsUngraded,
                b: (chunks) => <b>{chunks}</b>,
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("murid")}
            className="font-bold text-amber-800 dark:text-amber-300 hover:underline shrink-0 cursor-pointer"
          >
            {t("gradesViewOpenStudentRecap")}
          </button>
        </div>
      )}

      {/* 3. Propify Underline Tab Switcher with sliding animation */}
      <UnderlineTabs
        tabs={[
          { id: "tugas", label: t("gradesViewTabAssessments") },
          { id: "murid", label: t("gradesViewTabStudents") },
        ]}
        activeTab={activeTab}
        onChange={setActiveTab}
        ariaLabel={t("gradesViewTabsAria")}
        layoutId="teacher-grades-tabs"
      />

      {/* ================================================================= */}
      {/* TAB 1: ASESMEN KELAS (Propify Data Table)                         */}
      {/* ================================================================= */}
      {activeTab === "tugas" && (
        <div className="space-y-4">
          {/* Table Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* Search input */}
              <div className="relative w-full sm:w-72">
                <label htmlFor="search-assessment" className="sr-only">
                  {t("gradesViewSearchTaskLabel")}
                </label>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400 dark:text-slate-500 pointer-events-none" aria-hidden="true" />
                <input
                  id="search-assessment"
                  type="search"
                  autoComplete="off"
                  placeholder={t("gradesViewSearchTaskPlaceholder")}
                  value={assessmentSearch}
                  onChange={(e) => {
                    setAssessmentSearch(e.target.value);
                    setAssessmentPage(1);
                  }}
                  className="h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-8 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-slate-400 dark:hover:border-slate-600 focus-visible:outline-none focus-visible:border-blue-600 focus-visible:ring-2 focus-visible:ring-blue-600/20 transition-colors shadow-2xs"
                />
                {assessmentSearch ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAssessmentSearch("");
                      setAssessmentPage(1);
                    }}
                    aria-label={t("gradesViewClearTaskSearch")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {/* Class Filter Dropdown */}
              <FilterDropdown
                value={assessmentClassFilter}
                onChange={(val) => {
                  setAssessmentClassFilter(val);
                  setAssessmentPage(1);
                }}
                options={classFilterOptions}
                ariaLabel={t("gradesViewFilterClassAria")}
                size="sm"
              />

              {/* Status Filter Dropdown */}
              <FilterDropdown
                value={assessmentStatusFilter}
                onChange={(val) => {
                  setAssessmentStatusFilter(val as "all" | "terbit" | "draf");
                  setAssessmentPage(1);
                }}
                options={assessmentStatusOptions}
                ariaLabel={t("gradesViewFilterStatusAria")}
                size="sm"
              />
            </div>
          </div>

          {/* Propify Table & Mobile Cards */}
          <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
            {/* Desktop Table View (>= md) */}
            <div
              tabIndex={0}
              role="region"
              aria-label={t("gradesViewAssessmentTableAria")}
              className="hidden md:block overflow-x-auto overscroll-x-contain focus:outline-hidden focus:ring-1 focus:ring-brand/30"
            >
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-blue-200 dark:border-blue-900 bg-blue-100 dark:bg-blue-950 text-xs font-semibold text-blue-900 dark:text-blue-100">
                    <th scope="col" className="sticky left-0 z-20 w-12 bg-blue-100 dark:bg-blue-950 px-4 py-3 text-center">{t("classDetailTableNo")}</th>
                    <th scope="col" className="sticky left-12 z-20 min-w-[160px] max-w-[240px] bg-blue-100 dark:bg-blue-950 py-3 px-4 sm:px-6 border-r border-blue-200/80 dark:border-blue-900/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]">{t("gradesViewAssessmentNameColumn")}</th>
                    <th scope="col" className="py-3 px-4 whitespace-nowrap">{t("gradesViewClassColumn")}</th>
                    <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">{t("gradesViewDateColumn")}</th>
                    <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">{t("gradesViewGradedStudentsColumn")}</th>
                    <th scope="col" className="py-3 px-4 text-center whitespace-nowrap">{t("status")}</th>
                    <th scope="col" className="sticky right-0 z-20 py-3 px-4 text-right bg-blue-100 dark:bg-blue-950 border-l border-blue-200/80 dark:border-blue-900/80 shadow-[-2px_0_5px_-2px_rgba(15,23,42,0.06)]">{t("actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedAssessments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-600 dark:text-slate-400 text-sm">
                        {t("gradesViewNoAssessmentMatch")}
                      </td>
                    </tr>
                  ) : (
                    paginatedAssessments.map((a, idx) => {
                      return (
                        <tr key={a.id} className="group/row relative border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          {/* 1. Nomor Urut (Sticky Left 0) */}
                          <td className="sticky left-0 z-10 w-12 bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 px-4 py-3 text-center font-medium text-slate-500 dark:text-slate-400 tabular-nums text-xs transition-colors">
                            {(assessmentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                          </td>

                          {/* 2. Nama Asesmen (Sticky Left 12, Truncate) */}
                          <td className="sticky left-12 z-10 min-w-[160px] max-w-[240px] bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 py-3 px-4 sm:px-6 border-r border-slate-200/80 dark:border-slate-800/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)] transition-colors">
                            <TruncatedText
                              text={a.nama}
                              maxWidthClass="max-w-[192px]"
                              className="font-semibold text-slate-950 dark:text-slate-50 text-sm"
                            />
                          </td>

                          {/* 3. Kelas (1 Data) */}
                          <td className="py-3 px-4 max-w-[180px]">
                            <TruncatedText
                              text={a.kelasNama}
                              maxWidthClass="max-w-[160px]"
                              className="font-medium text-slate-900 dark:text-slate-100 text-xs sm:text-sm"
                            />
                          </td>

                          {/* 4. Tanggal (1 Data) */}
                          <td className="py-3 px-4 text-right text-xs text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                            {formatDate(a.tanggal)}
                          </td>

                          {/* 5. Siswa Dinilai (1 Data) */}
                          <td className="py-3 px-4 text-right tabular-nums font-medium text-slate-900 dark:text-slate-100 text-xs sm:text-sm whitespace-nowrap">
                            {a.countDinilai}/{a.totalSiswa}
                          </td>

                          {/* 6. Status (1 Data) */}
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <Badge tone={a.draf ? "amber" : "emerald"}>
                              {a.draf ? t("gradesViewBadgeDraft") : t("gradesViewBadgePublished")}
                            </Badge>
                          </td>

                          {/* 7. Aksi (Sticky Right 0) */}
                          <td className="sticky right-0 z-10 py-3 px-4 text-right bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 border-l border-slate-200/80 dark:border-slate-800/80 shadow-[-2px_0_5px_-2px_rgba(15,23,42,0.06)] transition-colors">
                            <div className="flex items-center justify-end gap-1">
                              <TableActionIconLink
                                href={`/teacher/classes/${a.kelasId}`}
                                ariaLabel={t("gradesViewOpenClassAria", { class: a.kelasNama })}
                                tooltip={t("gradesViewOpenClass")}
                              >
                                <Eye className="size-4" aria-hidden="true" />
                              </TableActionIconLink>

                              <TableActionIconLink
                                href={`/teacher/grades/assessment/${a.id}`}
                                ariaLabel={t("gradesViewEnterAssessmentGradeAria", { name: a.nama })}
                                tooltip={t("gradesViewEnterAssessmentGrade")}
                                tone="primary"
                              >
                                <ClipboardCheck className="size-4" aria-hidden="true" />
                              </TableActionIconLink>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (< md) */}
            <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedAssessments.length === 0 ? (
                <div className="py-12 text-center text-slate-600 dark:text-slate-400 text-sm px-4">
                  {t("gradesViewNoAssessmentMatch")}
                </div>
              ) : (
                paginatedAssessments.map((a, idx) => {
                  const pct = a.totalSiswa > 0 ? Math.round((a.countDinilai / a.totalSiswa) * 100) : 0;

                  return (
                    <div
                      key={a.id}
                      className="p-4 space-y-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2 min-w-0">
                          <span className="size-6 shrink-0 grid place-items-center rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums mt-0.5">
                            {(assessmentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                          </span>
                          <div className="min-w-0">
                            <Link
                              href={`/teacher/grades/assessment/${a.id}`}
                              className="font-semibold text-slate-950 dark:text-slate-50 hover:text-blue-600 dark:hover:text-blue-400 text-sm line-clamp-1"
                            >
                              {a.nama}
                            </Link>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {a.kelasNama} · {a.jenjang} {a.tingkat ? `(${a.tingkat})` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0">
                          <Badge tone={a.draf ? "amber" : "emerald"}>
                            {a.draf ? t("gradesViewBadgeDraft") : t("gradesViewBadgePublished")}
                          </Badge>
                        </div>
                      </div>

                      {/* Meta info & Progress Bar */}
                      <div className="rounded-lg border border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-800/30 p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                          <span>{formatDate(a.tanggal)}</span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-slate-900 dark:text-slate-100 tabular-nums">
                              {t("gradesViewGradedProgress", { graded: a.countDinilai, total: a.totalSiswa })}
                            </span>
                            <span className="text-slate-600 dark:text-slate-400 tabular-nums">{pct}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-700">
                            <div
                              className={`h-full rounded ${pct >= 100 ? "bg-emerald-600" : "bg-blue-600"}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/teacher/classes/${a.kelasId}`}
                          className="flex-1 h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-400 dark:hover:border-slate-600 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-2xs transition-colors"
                        >
                          <BookOpen className="size-4" aria-hidden="true" />
                          <span>{t("gradesViewDetail")}</span>
                        </Link>
                        <Link
                          href={`/teacher/grades/assessment/${a.id}`}
                          className="flex-1 h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-400 dark:hover:border-slate-600 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-2xs transition-colors"
                        >
                          <FileEdit className="size-4" aria-hidden="true" />
                          <span>{t("gradesViewEnterGrade")}</span>
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Table Pagination Footer */}
            <TablePagination
              currentPage={assessmentPage}
              totalPages={totalAssessmentPages}
              totalItems={filteredAssessments.length}
              itemsPerPage={ITEMS_PER_PAGE}
              itemLabel={t("gradesViewItemAssessments")}
              onPageChange={setAssessmentPage}
            />
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: REKAP NILAI SISWA (Propify Data Table)                     */}
      {/* ================================================================= */}
      {activeTab === "murid" && (
        <div className="space-y-4">
          {/* Table Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* Search input */}
              <div className="relative w-full sm:w-72">
                <label htmlFor="search-student-grade" className="sr-only">
                  {t("gradesViewSearchStudentLabel")}
                </label>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400 dark:text-slate-500 pointer-events-none" aria-hidden="true" />
                <input
                  id="search-student-grade"
                  type="search"
                  autoComplete="off"
                  placeholder={t("gradesViewSearchStudentPlaceholder")}
                  value={studentSearch}
                  onChange={(e) => {
                    setStudentSearch(e.target.value);
                    setStudentPage(1);
                  }}
                  className="h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-8 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-slate-400 dark:hover:border-slate-600 focus-visible:outline-none focus-visible:border-blue-600 focus-visible:ring-2 focus-visible:ring-blue-600/20 transition-colors shadow-2xs"
                />
                {studentSearch ? (
                  <button
                    type="button"
                    onClick={() => {
                      setStudentSearch("");
                      setStudentPage(1);
                    }}
                    aria-label={t("gradesViewClearStudentSearch")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {/* Class Filter Dropdown */}
              <FilterDropdown
                value={studentClassFilter}
                onChange={(val) => {
                  setStudentClassFilter(val);
                  setStudentPage(1);
                }}
                options={classFilterOptions}
                ariaLabel={t("gradesViewFilterStudentClassAria")}
                size="sm"
              />

              {/* Grade Status Filter Dropdown */}
              <FilterDropdown
                value={studentGradeStatusFilter}
                onChange={(val) => {
                  setStudentGradeStatusFilter(val as "all" | "sudah" | "belum");
                  setStudentPage(1);
                }}
                options={studentGradeStatusOptions}
                ariaLabel={t("gradesViewFilterStudentGradeAria")}
                size="sm"
              />
            </div>
          </div>

          {/* Propify Table & Mobile Cards */}
          <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
            {/* Desktop Table View (>= md) */}
            <div
              tabIndex={0}
              role="region"
              aria-label={t("gradesViewStudentTableAria")}
              className="hidden md:block overflow-x-auto overscroll-x-contain focus:outline-hidden focus:ring-1 focus:ring-brand/30"
            >
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-blue-200 dark:border-blue-900 bg-blue-100 dark:bg-blue-950 text-xs font-semibold text-blue-900 dark:text-blue-100">
                    <th scope="col" className="sticky left-0 z-20 w-12 bg-blue-100 dark:bg-blue-950 px-4 py-3 text-center">{t("classDetailTableNo")}</th>
                    <th scope="col" className="sticky left-12 z-20 min-w-[150px] max-w-[220px] bg-blue-100 dark:bg-blue-950 py-3 px-4 sm:px-6 border-r border-blue-200/80 dark:border-blue-900/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]">{t("gradesViewStudentColumn")}</th>
                    <th scope="col" className="py-3 px-4 whitespace-nowrap">{t("gradesViewClassColumn")}</th>
                    <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">{t("gradesViewGradedTasksColumn")}</th>
                    <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">{t("gradesViewAverageColumn")}</th>
                    <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">{t("gradesViewLastGradedColumn")}</th>
                    <th scope="col" className="sticky right-0 z-20 py-3 px-4 text-right bg-blue-100 dark:bg-blue-950 border-l border-blue-200/80 dark:border-blue-900/80 shadow-[-2px_0_5px_-2px_rgba(15,23,42,0.06)]">{t("actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-600 dark:text-slate-400 text-sm">
                        {t("gradesViewNoStudentMatch")}
                      </td>
                    </tr>
                  ) : (
                    paginatedStudents.map((s, idx) => {
                      return (
                        <tr key={s.id} className="group/row relative border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          {/* 1. Nomor Urut (Sticky Left 0) */}
                          <td className="sticky left-0 z-10 w-12 bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 px-4 py-3 text-center font-medium text-slate-500 dark:text-slate-400 tabular-nums text-xs transition-colors">
                            {(studentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                          </td>

                          {/* 2. Siswa (Sticky Left 12, Truncate) */}
                          <td className="sticky left-12 z-10 min-w-[150px] max-w-[220px] bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 py-3 px-4 sm:px-6 border-r border-slate-200/80 dark:border-slate-800/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)] transition-colors">
                            <TruncatedText
                              text={s.nama}
                              maxWidthClass="max-w-[172px]"
                              className="font-semibold text-slate-950 dark:text-slate-50 text-sm"
                            />
                          </td>

                          {/* 3. Kelas (1 Data) */}
                          <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 text-xs sm:text-sm max-w-[180px]">
                            <TruncatedText
                              text={s.kelasNama}
                              maxWidthClass="max-w-[160px]"
                            />
                          </td>

                          {/* 4. Tugas Dinilai */}
                          <td className="py-3 px-4 text-right tabular-nums text-slate-900 dark:text-slate-100 font-medium whitespace-nowrap">
                            {s.jumlahNilai > 0 ? (
                              <span>{t("gradesViewTaskCount", { count: s.jumlahNilai })}</span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500">{t("gradesViewTaskCount", { count: 0 })}</span>
                            )}
                          </td>

                          {/* 5. Rata-rata Nilai (Clean typography without badge clutter) */}
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {s.rataRata != null ? (
                              <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums text-sm">
                                {s.rataRata}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400 dark:text-slate-500">
                                {t("gradesViewNotGraded")}
                              </span>
                            )}
                          </td>

                          {/* 6. Terakhir Dinilai */}
                          <td className="py-3 px-4 text-right text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {formatDate(s.nilaiTerakhir)}
                          </td>

                          {/* 7. Aksi (Sticky Right 0) */}
                          <td className="sticky right-0 z-10 py-3 px-4 text-right bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 border-l border-slate-200/80 dark:border-slate-800/80 shadow-[-2px_0_5px_-2px_rgba(15,23,42,0.06)] transition-colors">
                            <div className="flex items-center justify-end gap-1">
                              <TableActionIconLink
                                href={`/teacher/grades/${s.id}`}
                                ariaLabel={
                                  s.jumlahNilai === 0
                                    ? t("gradesViewEnterStudentGradeAria", { name: s.nama })
                                    : t("gradesViewManageStudentGradeAria", { name: s.nama })
                                }
                                tooltip={s.jumlahNilai === 0 ? t("gradesViewEnterGrade") : t("gradesViewManageGrade")}
                                tone="primary"
                              >
                                {s.jumlahNilai === 0 ? (
                                  <ClipboardCheck className="size-4" aria-hidden="true" />
                                ) : (
                                  <Pencil className="size-4" aria-hidden="true" />
                                )}
                              </TableActionIconLink>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (< md) */}
            <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedStudents.length === 0 ? (
                <div className="py-12 text-center text-slate-600 dark:text-slate-400 text-sm px-4">
                  {t("gradesViewNoStudentMatch")}
                </div>
              ) : (
                paginatedStudents.map((s, idx) => {
                  const initial = (s.nama?.[0] || "S").toUpperCase();

                  return (
                    <div
                      key={s.id}
                      className="p-4 space-y-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="size-6 shrink-0 grid place-items-center rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                          {(studentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                        </span>
                        <div className="grid size-9 shrink-0 place-items-center rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold">
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-950 dark:text-slate-50 truncate text-sm">
                            {s.nama}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {s.kelasNama} · {s.jenjang}
                          </p>
                        </div>
                      </div>

                      {/* 2-Column Metrics */}
                      <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-800/30 p-3 text-center">
                        <div className="border-r border-slate-200/60 dark:border-slate-800/80 pr-2">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                            Rata-rata Nilai
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums text-sm">
                            {s.rataRata != null ? s.rataRata : "—"}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                            {s.rataRata != null ? t("gradesViewCumulativeAverage") : t("gradesViewNotGraded")}
                          </span>
                        </div>

                        <div className="pl-2">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                            Tugas Dinilai
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums text-sm">
                            {t("gradesViewTaskCount", { count: s.jumlahNilai })}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block tabular-nums">
                            {s.nilaiTerakhir ? formatDate(s.nilaiTerakhir) : "—"}
                          </span>
                        </div>
                      </div>

                      {/* Action Button */}
                      <Link
                        href={`/teacher/grades/${s.id}`}
                        className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-400 dark:hover:border-slate-600 flex items-center justify-center text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-2xs transition-colors"
                      >
                        <span>{s.jumlahNilai === 0 ? t("gradesViewEnterGrade") : t("gradesViewManage")}</span>
                      </Link>
                    </div>
                  );
                })
              )}
            </div>

            {/* Table Pagination Footer */}
            <TablePagination
              currentPage={studentPage}
              totalPages={totalStudentPages}
              totalItems={filteredStudents.length}
              itemsPerPage={ITEMS_PER_PAGE}
              itemLabel={t("gradesViewItemStudents")}
              onPageChange={setStudentPage}
            />
          </div>
        </div>
      )}

      {/* QuickAssessmentModal for Creating New Assessment */}
      <QuickAssessmentModal
        isOpen={isAssessmentModalOpen}
        onClose={() => setIsAssessmentModalOpen(false)}
        classes={classes}
        onSuccess={() => {
          router.refresh();
        }}
      />
    </div>
  );
}
