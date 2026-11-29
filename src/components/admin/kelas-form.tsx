"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";
import { Field, Input, Select } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { SimpleTooltip } from "@/components/ui/tooltip";
import { rupiah } from "@/lib/format/format";
import { sanitizeIntegerDigits } from "@/lib/format/digits";
import { saveKelas, type AdminState } from "@/app/actions/admin";

const initial: AdminState = {};
const HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"] as const;
const MAX_JADWAL_SESI = 7;
const TENOR_PRESETS = [2, 3, 4, 5, 6] as const;
const DP_PERCENT_PRESETS = [20, 25, 30, 50] as const;
const DEFAULT_TENOR = "4";

type PaymentMode = "lunas" | "dp_cicilan";
type Jadwal = { hari: string; jamMulai: string; jamSelesai: string; tempat?: string };
type JadwalRow = {
  uid: number;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  tempat: string;
};

function makeInitialRows(defaultJadwal: Jadwal[]): JadwalRow[] {
  if (defaultJadwal.length === 0) {
    return [{ uid: 0, hari: "", jamMulai: "", jamSelesai: "", tempat: "" }];
  }
  return defaultJadwal.slice(0, MAX_JADWAL_SESI).map((j, idx) => ({
    uid: idx,
    hari: j.hari,
    jamMulai: j.jamMulai,
    jamSelesai: j.jamSelesai,
    tempat: j.tempat ?? "",
  }));
}

function computeAutoDp(feeRaw: string, tenorRaw: string): string {
  const fee = Number(feeRaw);
  const tenor = Number(tenorRaw);
  if (!Number.isFinite(fee) || fee <= 1 || !Number.isInteger(tenor) || tenor < 2) {
    return "";
  }
  if (fee <= 2000) {
    return String(Math.max(1, Math.floor(fee / tenor)));
  }
  const ideal = Math.round(fee / tenor / 1000) * 1000;
  const clamped = Math.min(Math.max(1000, ideal), fee - 1000);
  return clamped > 0 && clamped < fee ? String(clamped) : "";
}

function computePercentDp(feeRaw: string, pct: number): string {
  const fee = Number(feeRaw);
  if (!Number.isFinite(fee) || fee <= 1) return "";
  if (fee <= 2000) {
    return String(Math.max(1, Math.min(fee - 1, Math.round((fee * pct) / 100))));
  }
  const ideal = Math.round(((fee * pct) / 100) / 1000) * 1000;
  return String(Math.min(Math.max(1000, ideal), fee - 1000));
}

export default function KelasForm({
  kelasId,
  guruOptions,
  periodeOptions,
  defaults,
  defaultJadwal = [],
  onSuccess,
}: {
  kelasId?: number;
  guruOptions: { id: number; nama: string }[];
  periodeOptions: { id: number; nama: string; status: string }[];
  defaults?: {
    nama: string;
    mapel: string;
    guruId: number;
    periodeId: number;
    jenjang: string;
    tingkat?: string;
    ruangan?: string;
    kuotaMaksimum: number;
    kuotaMinimum: number;
    biayaPeriode: string;
    biayaDp: string;
    tenorMaksimum: string;
    status: string;
  };
  defaultJadwal?: Jadwal[];
  onSuccess?: () => void;
}) {
  const t = useTranslations("adminForms");
  const locale = useLocale() === "en" ? "en" : "id";
  const nextUid = useRef(Math.max(1, defaultJadwal.length));
  const [rows, setRows] = useState<JadwalRow[]>(() => makeInitialRows(defaultJadwal));

  const hasInitialDp = Boolean(defaults?.biayaDp && defaults?.tenorMaksimum);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(
    hasInitialDp ? "dp_cicilan" : "lunas",
  );
  const toIntString = (val?: string) => {
    if (!val) return "";
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? String(Math.trunc(n)) : val;
  };
  const [biayaPeriode, setBiayaPeriode] = useState(() => toIntString(defaults?.biayaPeriode));
  const [biayaDp, setBiayaDp] = useState(() => toIntString(defaults?.biayaDp));
  const [tenorMaksimum, setTenorMaksimum] = useState(
    defaults?.tenorMaksimum || DEFAULT_TENOR,
  );
  const [dpEditedManually, setDpEditedManually] = useState(hasInitialDp);

  const [isPendingTransition, startTransition] = useTransition();
  const [state, formAction, pending] = useActionState(
    async (prev: AdminState, formData: FormData) => {
      const res = await saveKelas(prev, formData);
      if (res.ok && !res.error && onSuccess) onSuccess();
      return res;
    },
    initial,
  );
  const isSubmitting = pending || isPendingTransition;
  const err = (k: string) => state.fieldErrors?.[k];

  function handlePaymentModeChange(nextMode: PaymentMode) {
    setPaymentMode(nextMode);
    if (nextMode === "dp_cicilan") {
      const resolvedTenor =
        Number.isInteger(Number(tenorMaksimum)) && Number(tenorMaksimum) >= 2
          ? tenorMaksimum
          : DEFAULT_TENOR;
      if (resolvedTenor !== tenorMaksimum) {
        setTenorMaksimum(resolvedTenor);
      }
      if (!dpEditedManually || !biayaDp) {
        const auto = computeAutoDp(biayaPeriode, resolvedTenor);
        if (auto) setBiayaDp(auto);
      }
    }
  }

  function handleFeeChange(nextFee: string) {
    setBiayaPeriode(nextFee);
    if (paymentMode === "dp_cicilan" && !dpEditedManually) {
      setBiayaDp(computeAutoDp(nextFee, tenorMaksimum));
    }
  }

  function handleTenorChange(nextTenor: string) {
    setTenorMaksimum(nextTenor);
    if (paymentMode === "dp_cicilan" && !dpEditedManually) {
      const auto = computeAutoDp(biayaPeriode, nextTenor);
      if (auto) setBiayaDp(auto);
    }
  }

  function handleApplyDpPercent(pct: number) {
    const val = computePercentDp(biayaPeriode, pct);
    if (!val) return;
    setDpEditedManually(true);
    setBiayaDp(val);
  }

  function handleRecalcDp() {
    setDpEditedManually(false);
    const auto = computeAutoDp(biayaPeriode, tenorMaksimum);
    if (auto) setBiayaDp(auto);
  }

  function updateRow(uid: number, patch: Partial<Omit<JadwalRow, "uid">>) {
    setRows((prev) => prev.map((r) => (r.uid === uid ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setRows((prev) => {
      if (prev.length >= MAX_JADWAL_SESI) return prev;
      const uid = nextUid.current;
      nextUid.current += 1;
      const usedDays = new Set(prev.map((r) => r.hari).filter(Boolean));
      const nextHari = HARI.find((h) => !usedDays.has(h)) ?? "";
      const template = prev[0];
      return [
        ...prev,
        {
          uid,
          hari: nextHari,
          jamMulai: template?.jamMulai ?? "",
          jamSelesai: template?.jamSelesai ?? "",
          tempat: template?.tempat ?? "",
        },
      ];
    });
  }

  function fillFullWeek() {
    setRows((prev) => {
      const byDay = new Map<string, JadwalRow>();
      for (const r of prev) {
        if (r.hari && !byDay.has(r.hari)) byDay.set(r.hari, r);
      }
      const template = prev[0];
      return HARI.map((hari) => {
        const existing = byDay.get(hari);
        if (existing) return existing;
        const uid = nextUid.current;
        nextUid.current += 1;
        return {
          uid,
          hari,
          jamMulai: template?.jamMulai ?? "",
          jamSelesai: template?.jamSelesai ?? "",
          tempat: template?.tempat ?? "",
        };
      });
    });
  }

  function removeRow(uid: number) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.uid !== uid) : prev));
  }

  const feeNum = Number(biayaPeriode);
  const dpNum = Number(biayaDp);
  const tenorNum = Number(tenorMaksimum);
  const canSimulate =
    paymentMode === "dp_cicilan" &&
    Number.isFinite(feeNum) &&
    feeNum > 0 &&
    Number.isFinite(dpNum) &&
    dpNum > 0 &&
    dpNum < feeNum &&
    Number.isInteger(tenorNum) &&
    tenorNum >= 2;
  const installmentCount = canSimulate ? tenorNum - 1 : 0;
  const installmentAmount = canSimulate
    ? Math.floor((feeNum - dpNum) / installmentCount)
    : 0;
  const installmentRemainder = canSimulate
    ? feeNum - dpNum - installmentAmount * installmentCount
    : 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => {
          formAction(formData);
        });
      }}
      className="space-y-5"
      noValidate
    >
      {kelasId ? <input type="hidden" name="kelas_id" value={kelasId} /> : null}

      {/* Bagian 1: Identitas & Pengajar */}
      <fieldset className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t("kelas.sectionIdentity")}
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama Kelas" required error={err("nama")}>
            <Input
              name="nama"
              required
              maxLength={120}
              placeholder="cth. Matematika SD Kelas 6A"
              defaultValue={defaults?.nama ?? ""}
            />
          </Field>
          <Field label="Mata Pelajaran" required error={err("mapel")}>
            <Input
              name="mapel"
              required
              maxLength={100}
              placeholder="cth. Matematika"
              defaultValue={defaults?.mapel ?? ""}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("kelas.teacher")} required error={err("guru_id")}>
            <Combobox
              name="guru_id"
              required
              defaultValue={defaults?.guruId ? String(defaults.guruId) : ""}
              placeholder={t("common.choose")}
              searchPlaceholder={t("common.search")}
              emptyText={t("common.notFound")}
              options={guruOptions.map((g) => ({
                value: String(g.id),
                label: g.nama,
              }))}
            />
          </Field>
          <Field label={t("kelas.period")} required error={err("periode_id")}>
            <Combobox
              name="periode_id"
              required
              defaultValue={defaults?.periodeId ? String(defaults.periodeId) : ""}
              placeholder={t("common.choose")}
              searchPlaceholder={t("common.search")}
              emptyText={t("common.notFound")}
              options={periodeOptions.map((p) => ({
                value: String(p.id),
                label: `${p.nama}${p.status === "dibuka" ? "" : ` (${t.has(`periodStatus.${p.status}`) ? t(`periodStatus.${p.status}`) : p.status})`}`,
              }))}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t("kelas.level")} required error={err("jenjang")}>
            <Select name="jenjang" required defaultValue={defaults?.jenjang ?? "SD"}>
              {["TK", "SD", "SMP", "SMA"].map((j) => (
                <option key={j} value={j}>
                  {t(`levels.${j}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("kelas.grade")} error={err("tingkat")}>
            <Input
              name="tingkat"
              maxLength={30}
              placeholder="cth. Kelas 6"
              defaultValue={defaults?.tingkat ?? ""}
            />
          </Field>
          <Field label={t("kelas.room")} error={err("ruangan")}>
            <Input
              name="ruangan"
              maxLength={50}
              placeholder="cth. Ruang Galileo (Lt. 2)"
              defaultValue={defaults?.ruangan ?? ""}
            />
          </Field>
        </div>
      </fieldset>

      {/* Bagian 2: Kuota & Status */}
      <fieldset className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
        <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t("kelas.sectionQuota")}
        </legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t("kelas.maxQuota")} required error={err("kuota_maksimum")}>
            <Input
              type="text"
              name="kuota_maksimum"
              maxLength={3}
              inputMode="numeric"
              className="tabular-nums"
              required
              defaultValue={defaults?.kuotaMaksimum ? String(defaults.kuotaMaksimum) : ""}
              onInput={(e) => {
                e.currentTarget.value = sanitizeIntegerDigits(e.currentTarget.value, 3);
              }}
            />
          </Field>
          <Field label={t("kelas.minQuota")} required error={err("kuota_minimum")}>
            <Input
              type="text"
              name="kuota_minimum"
              maxLength={3}
              inputMode="numeric"
              className="tabular-nums"
              required
              defaultValue={defaults?.kuotaMinimum ? String(defaults.kuotaMinimum) : ""}
              onInput={(e) => {
                e.currentTarget.value = sanitizeIntegerDigits(e.currentTarget.value, 3);
              }}
            />
          </Field>
          <Field label={t("common.status")} required error={err("status")}>
            <Select name="status" required defaultValue={defaults?.status ?? "aktif"}>
              <option value="aktif">{t("classStatus.aktif")}</option>
              <option value="dibatalkan">{t("classStatus.dibatalkan")}</option>
            </Select>
          </Field>
        </div>
      </fieldset>

      {/* Bagian 3: Biaya & Skema Pembayaran */}
      <fieldset className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t("kelas.sectionPayment")}
        </legend>

        <Field
          label={t("kelas.fee")}
          required
          hint={
            Number.isFinite(feeNum) && feeNum > 0
              ? rupiah(feeNum, locale)
              : undefined
          }
          error={err("biaya_periode")}
        >
          <Input
            type="text"
            name="biaya_periode"
            maxLength={9}
            inputMode="numeric"
            placeholder="cth. 1200000"
            className="tabular-nums"
            required
            value={biayaPeriode}
            onChange={(e) => handleFeeChange(sanitizeIntegerDigits(e.target.value, 9))}
          />
        </Field>

        <fieldset>
          <legend className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">
            {t("kelas.paymentModeLabel")}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={`relative flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors focus-within:ring-2 focus-within:ring-blue-600/30 ${
                paymentMode === "lunas"
                  ? "border-blue-600 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30"
                  : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
              }`}
            >
              <input
                type="radio"
                name="payment_mode"
                value="lunas"
                checked={paymentMode === "lunas"}
                onChange={() => handlePaymentModeChange("lunas")}
                className="mt-1 size-4 shrink-0 accent-blue-600 cursor-pointer"
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t("kelas.modeLunasTitle")}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t("kelas.modeLunasDesc")}
                </span>
              </span>
            </label>

            <label
              className={`relative flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors focus-within:ring-2 focus-within:ring-blue-600/30 ${
                paymentMode === "dp_cicilan"
                  ? "border-blue-600 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30"
                  : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
              }`}
            >
              <input
                type="radio"
                name="payment_mode"
                value="dp_cicilan"
                checked={paymentMode === "dp_cicilan"}
                onChange={() => handlePaymentModeChange("dp_cicilan")}
                className="mt-1 size-4 shrink-0 accent-blue-600 cursor-pointer"
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t("kelas.modeDpTitle")}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t("kelas.modeDpDesc")}
                </span>
              </span>
            </label>
          </div>
        </fieldset>

        {paymentMode === "dp_cicilan" ? (
          <div className="space-y-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Field label={t("kelas.tenor")} required error={err("tenor_maksimum")}>
                  <Input
                    type="text"
                    name="tenor_maksimum"
                    maxLength={2}
                    inputMode="numeric"
                    className="tabular-nums"
                    required
                    value={tenorMaksimum}
                    onChange={(e) => handleTenorChange(sanitizeIntegerDigits(e.target.value, 2))}
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-1.5" aria-label={t("kelas.tenorPresetLabel")}>
                  {TENOR_PRESETS.map((preset) => {
                    const active = tenorMaksimum === String(preset);
                    return (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleTenorChange(String(preset))}
                        className={`min-h-8 rounded-md border px-2.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          active
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        {t("kelas.tenorUnit", { count: preset })}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Field
                  label={t("kelas.deposit")}
                  required
                  hint={
                    Number.isFinite(dpNum) && dpNum > 0
                      ? `${rupiah(dpNum, locale)} · ${t("kelas.dpAutoHint")}`
                      : t("kelas.dpAutoHint")
                  }
                  error={err("biaya_dp")}
                >
                  <Input
                    type="text"
                    name="biaya_dp"
                    maxLength={9}
                    inputMode="numeric"
                    placeholder="cth. 300000"
                    className="tabular-nums"
                    required
                    value={biayaDp}
                    onChange={(e) => {
                      setDpEditedManually(true);
                      setBiayaDp(sanitizeIntegerDigits(e.target.value, 9));
                    }}
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-1.5" aria-label={t("kelas.dpPresetLabel")}>
                  {DP_PERCENT_PRESETS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      disabled={!Number.isFinite(feeNum) || feeNum <= 1}
                      onClick={() => handleApplyDpPercent(pct)}
                      className="min-h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      {pct}%
                    </button>
                  ))}
                  {dpEditedManually ? (
                    <button
                      type="button"
                      disabled={!Number.isFinite(feeNum) || feeNum <= 1}
                      onClick={handleRecalcDp}
                      className="min-h-8 rounded-md px-2 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline disabled:opacity-40 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      {t("kelas.recalcDp")}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t("kelas.simTitle")}
              </p>
              {canSimulate ? (
                <dl className="mt-2 space-y-1.5 text-xs tabular-nums">
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <dt>{t("kelas.simFull")}</dt>
                    <dd className="font-semibold text-slate-900 dark:text-slate-100">
                      {rupiah(feeNum, locale)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <dt>{t("kelas.simDp")}</dt>
                    <dd className="font-semibold text-slate-900 dark:text-slate-100">
                      {rupiah(dpNum, locale)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <dt>{t("kelas.simInstallment")}</dt>
                    <dd className="font-semibold text-blue-700 dark:text-blue-400">
                      {t("kelas.simInstallmentDetail", {
                        count: installmentCount,
                        amount: rupiah(installmentAmount, locale),
                      })}
                      {installmentRemainder > 0
                        ? ` (+${rupiah(installmentRemainder, locale)} akhir)`
                        : ""}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-1.5 font-semibold text-slate-900 dark:text-slate-100">
                    <dt>{t("kelas.simTotal")}</dt>
                    <dd>{rupiah(feeNum, locale)}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {t("kelas.simHint")}
                </p>
              )}
            </div>
          </div>
        ) : null}
      </fieldset>

      {/* Bagian 4: Jadwal Sesi Mingguan */}
      <fieldset className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
        <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t("kelas.schedule")}
        </legend>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Atur sesi per hari sesuai kebutuhan hingga 7 hari dalam seminggu.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {rows.length < MAX_JADWAL_SESI ? (
              <>
                <button
                  type="button"
                  onClick={fillFullWeek}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Isi 7 Hari
                </button>
                <button
                  type="button"
                  onClick={addRow}
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  + Tambah Sesi
                </button>
              </>
            ) : null}
          </div>
        </div>
        <div className="space-y-3">
          {rows.map((row, i) => (
            <div
              key={row.uid}
              className="grid gap-3 items-end sm:grid-cols-[8.5rem_1fr_1fr_1fr_auto]"
            >
              <Field label={t("kelas.day", { number: i + 1 })}>
                <Select
                  name={`jadwal_hari_${i}`}
                  value={row.hari}
                  onChange={(e) => updateRow(row.uid, { hari: e.target.value })}
                >
                  <option value="">{t("common.empty")}</option>
                  {HARI.map((h) => (
                    <option key={h} value={h}>
                      {t(`days.${h}`)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("kelas.start")}>
                <Input
                  type="time"
                  name={`jadwal_mulai_${i}`}
                  value={row.jamMulai}
                  onChange={(e) => updateRow(row.uid, { jamMulai: e.target.value })}
                />
              </Field>
              <Field label={t("kelas.end")}>
                <Input
                  type="time"
                  name={`jadwal_selesai_${i}`}
                  value={row.jamSelesai}
                  onChange={(e) => updateRow(row.uid, { jamSelesai: e.target.value })}
                />
              </Field>
              <Field label="Tempat / Alamat">
                <Input
                  name={`jadwal_tempat_${i}`}
                  maxLength={150}
                  placeholder="cth. Ruang 2A"
                  value={row.tempat}
                  onChange={(e) => updateRow(row.uid, { tempat: e.target.value })}
                />
              </Field>
              {rows.length > 1 ? (
                <SimpleTooltip content={`Hapus sesi jadwal ${i + 1}`}>
                  <button
                    type="button"
                    onClick={() => removeRow(row.uid)}
                    aria-label={`Hapus sesi jadwal ${i + 1}`}
                    className="mb-0.5 grid size-9 place-items-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </SimpleTooltip>
              ) : (
                <span className="hidden sm:block w-9" aria-hidden="true" />
              )}
            </div>
          ))}
        </div>
      </fieldset>

      {state.error ? (
        <p
          className="rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-sm text-rose-700 dark:text-rose-300"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}
      {state.ok && !state.error ? (
        <p
          className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300"
          role="status"
        >
          {t("common.saved")}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs text-slate-500 dark:text-slate-400">{t("kelas.rules")}</p>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t("common.saving") : t("kelas.save")}
        </Button>
      </div>
    </form>
  );
}
