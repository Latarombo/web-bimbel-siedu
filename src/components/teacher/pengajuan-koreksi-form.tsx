"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { ajukanKoreksi } from "@/app/actions/teacher";
import { Button } from "@/components/ui/button";
import { CardSelect } from "@/components/ui/card-select";
import { sanitizeDecimalDigits } from "@/lib/format/digits";

export interface LockedEntryItem {
  id: number;
  entitas: "presensi" | "nilai";
  label: string;
  ringkasan: string;
  currentValues: {
    status?: string;
    nilaiKuantitatif?: string | number | null;
    catatan?: string | null;
    catatanKualitatif?: string | null;
  };
}

interface PengajuanKoreksiFormProps {
  lockedEntries: LockedEntryItem[];
  initialKey?: string;
}

export function PengajuanKoreksiForm({ lockedEntries, initialKey }: PengajuanKoreksiFormProps) {
  const t = useTranslations("teacher");
  const matchingInitial = initialKey ? lockedEntries.find((e) => `${e.entitas}-${e.id}` === initialKey) : undefined;
  const [selectedKey, setSelectedKey] = useState<string>(matchingInitial ? initialKey! : "");
  const [proposedStatus, setProposedStatus] = useState<string>(matchingInitial?.currentValues.status ?? "hadir");
  const [proposedGrade, setProposedGrade] = useState<string>(matchingInitial ? String(matchingInitial.currentValues.nilaiKuantitatif ?? "") : "");
  const [proposedNotes, setProposedNotes] = useState<string>(
    matchingInitial
      ? (matchingInitial.entitas === "presensi"
          ? (matchingInitial.currentValues.catatan ?? "")
          : (matchingInitial.currentValues.catatanKualitatif ?? ""))
      : ""
  );
  const [reason, setReason] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSelectEntry = (key: string) => {
    setSelectedKey(key);
    setErrorMsg(null);
    setSuccessMsg(null);
    const entry = lockedEntries.find((e) => `${e.entitas}-${e.id}` === key);
    if (entry) {
      if (entry.entitas === "presensi") {
        setProposedStatus(entry.currentValues.status ?? "hadir");
        setProposedNotes(entry.currentValues.catatan ?? "");
      } else {
        setProposedGrade(String(entry.currentValues.nilaiKuantitatif ?? ""));
        setProposedNotes(entry.currentValues.catatanKualitatif ?? "");
      }
    }
  };


  const selectedEntry = lockedEntries.find((e) => `${e.entitas}-${e.id}` === selectedKey);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedEntry) return;

    if (!reason.trim() || reason.trim().length < 5) {
      setErrorMsg(t("correctionReasonMin"));
      return;
    }

    const dataUsulanObj = selectedEntry.entitas === "presensi"
      ? { status: proposedStatus, catatan: proposedNotes.trim() }
      : { nilaiKuantitatif: proposedGrade.trim(), catatanKualitatif: proposedNotes.trim() };

    const formData = new FormData();
    formData.append("entitas", selectedEntry.entitas);
    formData.append("entitas_id", String(selectedEntry.id));
    formData.append("data_usulan", JSON.stringify(dataUsulanObj));
    formData.append("alasan", reason.trim());

    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await ajukanKoreksi({ ok: false }, formData);
      if (res?.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(t("correctionSuccess"));
        setReason("");
        setSelectedKey("");
      }
    });
  };

  if (lockedEntries.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4 text-center text-sm text-slate-500 dark:text-slate-400">
        {t("noLockedEntries")}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMsg ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          {errorMsg}
        </div>
      ) : null}

      {successMsg ? (
        <div role="alert" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
          {successMsg}
        </div>
      ) : null}

      <div>
        <label htmlFor="select-locked-entry" className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
          {t("selectLockedEntry")} <span className="text-danger font-bold ml-0.5" aria-hidden="true">*</span>
        </label>
        <CardSelect
          id="select-locked-entry"
          value={selectedKey}
          onChange={(val) => handleSelectEntry(val)}
          required
          options={lockedEntries.map((e) => ({
            value: `${e.entitas}-${e.id}`,
            label: `[${e.entitas === "presensi" ? t("attendance") : t("grades")}] ${e.label} · ${e.ringkasan}`,
          }))}
          placeholder={t("selectEntryPlaceholder")}
          modalTitle={t("selectLockedEntry")}
        />
      </div>

      {selectedEntry ? (
        <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">{t("currentData")}: </span>
            {selectedEntry.ringkasan}
          </div>

          {selectedEntry.entitas === "presensi" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  {t("proposedStatus")} <span className="text-danger font-bold ml-0.5" aria-hidden="true">*</span>
                </label>
                <CardSelect
                  value={proposedStatus}
                  onChange={(val) => setProposedStatus(val)}
                  options={[
                    { value: "hadir", label: t("statusHadir") },
                    { value: "izin", label: t("statusIzin") },
                    { value: "sakit", label: t("statusSakit") },
                    { value: "alpa", label: t("statusAlpa") },
                  ]}
                  modalTitle={t("proposedStatus")}
                />
              </div>

              <div>
                <label htmlFor="proposed-notes-status" className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2 cursor-pointer">
                  {t("additionalNotes")}
                </label>
                <input
                  id="proposed-notes-status"
                  type="text"
                  maxLength={255}
                  value={proposedNotes}
                  onChange={(e) => setProposedNotes(e.target.value)}
                  placeholder={t("notesPlaceholder")}
                  className="w-full h-11 px-3 sm:px-4 text-base sm:text-sm text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600 transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="proposed-grade" className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2 cursor-pointer">
                  {t("proposedGrade")} (0-100) <span className="text-danger font-bold ml-0.5" aria-hidden="true">*</span>
                </label>
                <input
                  id="proposed-grade"
                  type="text"
                  inputMode="decimal"
                  maxLength={6}
                  value={proposedGrade}
                  onChange={(e) => setProposedGrade(sanitizeDecimalDigits(e.target.value, 3, 2))}
                  required
                  className="w-full h-11 px-3 sm:px-4 text-base sm:text-sm text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600 transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label htmlFor="proposed-notes-grade" className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2 cursor-pointer">
                  {t("additionalNotes")}
                </label>
                <input
                  id="proposed-notes-grade"
                  type="text"
                  maxLength={1000}
                  value={proposedNotes}
                  onChange={(e) => setProposedNotes(e.target.value)}
                  placeholder={t("notesPlaceholder")}
                  className="w-full h-11 px-3 sm:px-4 text-base sm:text-sm text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600 transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="correction-reason" className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2 cursor-pointer">
              {t("correctionReason")} <span className="text-danger font-bold ml-0.5" aria-hidden="true">*</span>
            </label>
            <textarea
              id="correction-reason"
              rows={2}
              required
              minLength={5}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("correctionStep2Body")}
              className="w-full px-3 sm:px-4 py-2 sm:py-3 text-base sm:text-sm text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600 transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-y bg-white dark:bg-slate-800"
            />
            <p className="mt-1 text-right text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
              {reason.length} / 1000
            </p>
          </div>

          <Button type="submit" disabled={isPending} className="w-full">
            {isPending ? t("submittingCorrection") : t("submitCorrection")}
          </Button>
        </div>
      ) : null}
    </form>
  );
}
