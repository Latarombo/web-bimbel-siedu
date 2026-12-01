"use client";

import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { SimpleTooltip } from "@/components/ui/tooltip";
import { rupiah } from "@/lib/format/format";
import { sanitizeIntegerDigits } from "@/lib/format/digits";
import {
  DEFAULT_LOKASI_KELAS,
  getFasilitasKelas,
  extractCoordsFromMapsUrl,
  getKetentuanPendaftaran,
  targetPembelajaran as buildDefaultTargets,
  type KetentuanItem,
} from "@/lib/kelas-konten";
import { saveKelas, type AdminState } from "@/app/actions/admin";

const LokasiPetaPicker = dynamic(
  () => import("@/components/admin/lokasi-peta-picker"),
  {
    ssr: false,
    loading: () => (
      <div className="h-52 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
    ),
  },
);

const initial: AdminState = {};
const HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"] as const;
const MAX_JADWAL_SESI = 7;
const TENOR_PRESETS = [2, 3, 4, 5, 6] as const;
const DP_PERCENT_PRESETS = [20, 25, 30, 50] as const;
const DEFAULT_TENOR = "4";
const MAX_KONTEN_ITEMS = 12;

type PaymentMode = "lunas" | "dp_cicilan";
type Jadwal = { hari: string; jamMulai: string; jamSelesai: string; tempat?: string };
type JadwalRow = {
  uid: number;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  tempat: string;
};
type TargetRow = { uid: number; text: string };
type PairRow = { uid: number; judul: string; deskripsi: string };

function JudulDeskripsiBuilder({
  legend,
  subtitle,
  hiddenName,
  items,
  onAdd,
  onUpdate,
  onRemove,
  onReset,
  judulPlaceholder,
  deskripsiPlaceholder,
  error,
}: {
  legend: string;
  subtitle: string;
  hiddenName: string;
  items: PairRow[];
  onAdd: () => void;
  onUpdate: (uid: number, patch: Partial<Omit<PairRow, "uid">>) => void;
  onRemove: (uid: number) => void;
  onReset: () => void;
  judulPlaceholder: string;
  deskripsiPlaceholder: string;
  error?: string;
}) {
  const t = useTranslations("adminForms");
  const serialized = JSON.stringify(
    items
      .map((item) => ({
        judul: item.judul.trim(),
        deskripsi: item.deskripsi.trim(),
      }))
      .filter((item) => item.judul.length > 0),
  );

  return (
    <fieldset className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
      <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {legend}
      </legend>
      <input type="hidden" name={hiddenName} value={serialized} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {subtitle}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {t("common.resetDefault")}
          </button>
          {items.length < MAX_KONTEN_ITEMS ? (
            <button
              type="button"
              onClick={onAdd}
              className="rounded-lg bg-slate-900 dark:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
            >
              {t("common.addItem")}
            </button>
          ) : null}
        </div>
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => (
          <div
            key={item.uid}
            className="grid gap-2.5 items-start sm:grid-cols-[1fr_1.5fr_auto] rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3"
          >
            <Field label={t("common.itemTitle", { number: idx + 1 })}>
              <Input
                maxLength={100}
                placeholder={judulPlaceholder}
                value={item.judul}
                onChange={(e) => onUpdate(item.uid, { judul: e.target.value })}
              />
            </Field>
            <Field label={t("common.itemDescription", { number: idx + 1 })}>
              <Input
                maxLength={350}
                placeholder={deskripsiPlaceholder}
                value={item.deskripsi}
                onChange={(e) => onUpdate(item.uid, { deskripsi: e.target.value })}
              />
            </Field>
            {items.length > 1 ? (
              <SimpleTooltip content={t("common.removeItem", { number: idx + 1 })}>
                <button
                  type="button"
                  onClick={() => onRemove(item.uid)}
                  aria-label={t("common.removeItem", { number: idx + 1 })}
                  className="sm:mt-7 grid size-9 place-items-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:border-red-300 dark:hover:border-red-500/40 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors cursor-pointer"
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

      {error ? (
        <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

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
    deskripsi?: string;
    kuotaMaksimum: number;
    kuotaMinimum: number;
    biayaPeriode: string;
    biayaDp: string;
    tenorMaksimum: string;
    status: string;
    lokasiNama?: string;
    lokasiAlamat?: string;
    lokasiLat?: string;
    lokasiLng?: string;
    lokasiMapsUrl?: string;
    targetPembelajaran?: string[];
    fasilitas?: KetentuanItem[];
    ketentuan?: KetentuanItem[];
  };
  defaultJadwal?: Jadwal[];
  onSuccess?: () => void;
}) {
  const t = useTranslations("adminForms");
  const tPublic = useTranslations("public");
  const locale = useLocale() === "en" ? "en" : "id";
  const nextUid = useRef(Math.max(1, defaultJadwal.length));
  const kontenUid = useRef(100);
  const allocUid = () => {
    const id = kontenUid.current;
    kontenUid.current += 1;
    return id;
  };
  const [rows, setRows] = useState<JadwalRow[]>(() => makeInitialRows(defaultJadwal));

  const [mapelValue, setMapelValue] = useState(defaults?.mapel ?? "");
  const [jenjangValue, setJenjangValue] = useState(defaults?.jenjang ?? "SD");
  const [kuotaMinValue, setKuotaMinValue] = useState(
    defaults?.kuotaMinimum ? String(defaults.kuotaMinimum) : "",
  );

  const [lokasiNama, setLokasiNama] = useState(
    defaults?.lokasiNama || DEFAULT_LOKASI_KELAS.nama,
  );
  const [lokasiAlamat, setLokasiAlamat] = useState(
    defaults?.lokasiAlamat || DEFAULT_LOKASI_KELAS.alamat,
  );
  const [lokasiLat, setLokasiLat] = useState(
    defaults?.lokasiLat || String(DEFAULT_LOKASI_KELAS.lat),
  );
  const [lokasiLng, setLokasiLng] = useState(
    defaults?.lokasiLng || String(DEFAULT_LOKASI_KELAS.lng),
  );
  const [lokasiMapsUrl, setLokasiMapsUrl] = useState(defaults?.lokasiMapsUrl ?? "");
  const [showManualCoords, setShowManualCoords] = useState(false);
  const [mapQuery, setMapQuery] = useState("");
  const [mapSearching, setMapSearching] = useState(false);
  const [mapSearchError, setMapSearchError] = useState<string | null>(null);
  const [mapResults, setMapResults] = useState<
    { displayName: string; lat: number; lng: number }[]
  >([]);

  const hasSavedTargets = Boolean(defaults?.targetPembelajaran?.length);
  const [targetEdited, setTargetEdited] = useState(hasSavedTargets);
  const [targetRows, setTargetRows] = useState<TargetRow[]>(() => {
    const initialList = hasSavedTargets
      ? defaults!.targetPembelajaran!
      : buildDefaultTargets(
          defaults?.mapel || "",
          defaults?.jenjang || "SD",
          tPublic,
        );
    return initialList.map((text, idx) => ({ uid: idx + 1, text }));
  });

  const hasSavedFasilitas = Boolean(defaults?.fasilitas?.length);
  const [fasilitasRows, setFasilitasRows] = useState<PairRow[]>(() => {
    const initialList = hasSavedFasilitas
      ? defaults!.fasilitas!
      : getFasilitasKelas(tPublic).map(({ judul, deskripsi }) => ({
        judul,
        deskripsi,
      }));
    return initialList.map((item, idx) => ({ uid: idx + 1, ...item }));
  });

  const hasSavedKetentuan = Boolean(defaults?.ketentuan?.length);
  const [ketentuanEdited, setKetentuanEdited] = useState(hasSavedKetentuan);
  const [ketentuanRows, setKetentuanRows] = useState<PairRow[]>(() => {
    const minQ = defaults?.kuotaMinimum && defaults.kuotaMinimum > 0 ? defaults.kuotaMinimum : 5;
    const initialList = hasSavedKetentuan
      ? defaults!.ketentuan!
      : getKetentuanPendaftaran(minQ, tPublic);
    return initialList.map((item, idx) => ({ uid: idx + 1, ...item }));
  });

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

  function handleMapelOrJenjangChange(nextMapel: string, nextJenjang: string) {
    if (!targetEdited) {
      const defaultsList = buildDefaultTargets(nextMapel, nextJenjang, tPublic);
      setTargetRows(defaultsList.map((text) => ({ uid: allocUid(), text })));
    }
  }

  function handleResetTargets() {
    setTargetEdited(false);
    const defaultsList = buildDefaultTargets(mapelValue, jenjangValue, tPublic);
    setTargetRows(defaultsList.map((text) => ({ uid: allocUid(), text })));
  }

  function handleResetFasilitas() {
    setFasilitasRows(
      getFasilitasKelas(tPublic).map(({ judul, deskripsi }) => ({
        uid: allocUid(),
        judul,
        deskripsi,
      })),
    );
  }

  function handleResetKetentuan() {
    setKetentuanEdited(false);
    const minQ = Number(kuotaMinValue) > 0 ? Number(kuotaMinValue) : 5;
    setKetentuanRows(
      getKetentuanPendaftaran(minQ, tPublic).map((item) => ({
        uid: allocUid(),
        ...item,
      })),
    );
  }

  function handleResetLokasi() {
    setLokasiNama(DEFAULT_LOKASI_KELAS.nama);
    setLokasiAlamat(DEFAULT_LOKASI_KELAS.alamat);
    setLokasiLat(String(DEFAULT_LOKASI_KELAS.lat));
    setLokasiLng(String(DEFAULT_LOKASI_KELAS.lng));
    setLokasiMapsUrl("");
    setMapResults([]);
    setMapSearchError(null);
  }

  function handleMapsUrlChange(nextUrl: string) {
    setLokasiMapsUrl(nextUrl);
    const extracted = extractCoordsFromMapsUrl(nextUrl);
    if (extracted) {
      setLokasiLat(String(extracted.lat));
      setLokasiLng(String(extracted.lng));
      setMapSearchError(null);
    }
  }

  async function handleSearchMap(rawQuery?: string) {
    const q = (rawQuery ?? mapQuery).trim();
    if (!q) return;
    setMapSearching(true);
    setMapSearchError(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id&q=${encodeURIComponent(q)}`,
      );
      if (!res.ok) throw new Error("Search failed");
      const data = (await res.json()) as Array<{
        display_name?: string;
        lat?: string;
        lon?: string;
      }>;
      const items = data
        .map((item) => ({
          displayName: item.display_name ?? q,
          lat: Number(item.lat),
          lng: Number(item.lon),
        }))
        .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
      if (items.length === 0) {
        setMapResults([]);
        setMapSearchError(t("kelas.mapErrorNotFound"));
      } else {
        setMapResults(items);
        setLokasiLat(String(Math.round(items[0].lat * 1_000_000) / 1_000_000));
        setLokasiLng(String(Math.round(items[0].lng * 1_000_000) / 1_000_000));
      }
    } catch {
      setMapSearchError(t("kelas.mapErrorUnavailable"));
    } finally {
      setMapSearching(false);
    }
  }

  const parsedMapLat = Number(lokasiLat);
  const parsedMapLng = Number(lokasiLng);
  const safeMapLat =
    Number.isFinite(parsedMapLat) && parsedMapLat >= -90 && parsedMapLat <= 90
      ? parsedMapLat
      : DEFAULT_LOKASI_KELAS.lat;
  const safeMapLng =
    Number.isFinite(parsedMapLng) && parsedMapLng >= -180 && parsedMapLng <= 180
      ? parsedMapLng
      : DEFAULT_LOKASI_KELAS.lng;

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
          <Field label={t("kelas.name")} required error={err("nama")}>
            <Input
              name="nama"
              required
              maxLength={120}
              placeholder={t("kelas.namePlaceholder")}
              defaultValue={defaults?.nama ?? ""}
            />
          </Field>
          <Field label={t("kelas.subject")} required error={err("mapel")}>
            <Input
              name="mapel"
              required
              maxLength={100}
              placeholder={t("mapel.example")}
              value={mapelValue}
              onChange={(e) => {
                const next = e.target.value;
                setMapelValue(next);
                handleMapelOrJenjangChange(next, jenjangValue);
              }}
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("kelas.level")} required error={err("jenjang")}>
            <Select
              name="jenjang"
              required
              value={jenjangValue}
              onChange={(e) => {
                const next = e.target.value;
                setJenjangValue(next);
                handleMapelOrJenjangChange(mapelValue, next);
              }}
            >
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
              placeholder={t("kelas.gradePlaceholder")}
              defaultValue={defaults?.tingkat ?? ""}
            />
          </Field>
        </div>
        <Field
          label={t("kelas.description")}
          hint={t("kelas.descriptionHint")}
          error={err("deskripsi")}
        >
          <Textarea
            name="deskripsi"
            rows={3}
            maxLength={1000}
            showCount
            placeholder={t("kelas.descriptionPlaceholder")}
            defaultValue={defaults?.deskripsi ?? ""}
          />
        </Field>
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
              value={kuotaMinValue}
              onChange={(e) => {
                const clean = sanitizeIntegerDigits(e.target.value, 3);
                setKuotaMinValue(clean);
                if (!ketentuanEdited) {
                  const minQ = Number(clean) > 0 ? Number(clean) : 5;
                  setKetentuanRows(
                    getKetentuanPendaftaran(minQ, tPublic).map((item) => ({
                      uid: allocUid(),
                      ...item,
                    })),
                  );
                }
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
            placeholder={t("kelas.feePlaceholder")}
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
                    placeholder={t("kelas.depositPlaceholder")}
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
                        ? t("kelas.simRemainder", {
                            amount: rupiah(installmentRemainder, locale),
                          })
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
            {t("kelas.scheduleHint")}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {rows.length < MAX_JADWAL_SESI ? (
              <>
                <button
                  type="button"
                  onClick={fillFullWeek}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {t("kelas.fillWeek")}
                </button>
                <button
                  type="button"
                  onClick={addRow}
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  {t("kelas.addSession")}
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
              <Field label={t("kelas.room")} error={err(`jadwal_tempat_${i}`)}>
                <Input
                  name={`jadwal_tempat_${i}`}
                  maxLength={150}
                  placeholder={t("kelas.roomPlaceholder")}
                  value={row.tempat}
                  onChange={(e) => updateRow(row.uid, { tempat: e.target.value })}
                />
              </Field>
              {rows.length > 1 ? (
                <SimpleTooltip content={t("kelas.removeSession", { number: i + 1 })}>
                  <button
                    type="button"
                    onClick={() => removeRow(row.uid)}
                    aria-label={t("kelas.removeSession", { number: i + 1 })}
                    className="mb-0.5 grid size-9 place-items-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:border-red-300 dark:hover:border-red-500/40 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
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

      {/* Bagian 5: Lokasi Belajar */}
      <fieldset className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t("kelas.sectionLocation")}
        </legend>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {t("kelas.locationHint")}
          </span>
          <button
            type="button"
            onClick={handleResetLokasi}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {t("common.resetDefault")}
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("kelas.locationName")} error={err("lokasi_nama")}>
            <Input
              name="lokasi_nama"
              maxLength={120}
              placeholder={t("kelas.locationNamePlaceholder")}
              value={lokasiNama}
              onChange={(e) => setLokasiNama(e.target.value)}
            />
          </Field>
          <Field
            label={t("kelas.mapsLink")}
            hint={t("kelas.mapsLinkHint")}
            error={err("lokasi_maps_url")}
          >
            <Input
              type="url"
              name="lokasi_maps_url"
              maxLength={500}
              placeholder="https://maps.google.com/..."
              value={lokasiMapsUrl}
              onChange={(e) => handleMapsUrlChange(e.target.value)}
            />
          </Field>
        </div>
        <Field label={t("kelas.address")} error={err("lokasi_alamat")}>
          <Textarea
            name="lokasi_alamat"
            rows={2}
            maxLength={500}
            placeholder={t("kelas.addressPlaceholder")}
            value={lokasiAlamat}
            onChange={(e) => setLokasiAlamat(e.target.value)}
          />
        </Field>
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {t("kelas.mapPoint")}
            </span>
            {lokasiAlamat.trim() ? (
              <button
                type="button"
                onClick={() => {
                  setMapQuery(lokasiAlamat.trim());
                  void handleSearchMap(lokasiAlamat.trim());
                }}
                disabled={mapSearching}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline disabled:opacity-50 cursor-pointer"
              >
                {t("kelas.searchByAddress")}
              </button>
            ) : null}
          </div>
          <div className="flex gap-2">
            <Input
              placeholder={t("kelas.mapSearchPlaceholder")}
              aria-label={t("kelas.mapSearchAria")}
              value={mapQuery}
              onChange={(e) => setMapQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleSearchMap();
                }
              }}
            />
            <button
              type="button"
              onClick={() => void handleSearchMap()}
              disabled={mapSearching || !mapQuery.trim()}
              className="shrink-0 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {mapSearching ? t("kelas.mapSearching") : t("kelas.mapSearch")}
            </button>
          </div>
          {mapSearchError ? (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              {mapSearchError}
            </p>
          ) : null}
          {mapResults.length > 1 ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 divide-y divide-slate-200/70 dark:divide-slate-700/70">
              {mapResults.map((res, idx) => (
                <button
                  key={`${res.lat}-${res.lng}-${idx}`}
                  type="button"
                  onClick={() => {
                    setLokasiLat(String(Math.round(res.lat * 1_000_000) / 1_000_000));
                    setLokasiLng(String(Math.round(res.lng * 1_000_000) / 1_000_000));
                    setMapResults([]);
                  }}
                  className="block w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {res.displayName}
                </button>
              ))}
            </div>
          ) : null}
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("kelas.mapHint")}
          </p>
          <LokasiPetaPicker
            lat={safeMapLat}
            lng={safeMapLng}
            onPick={(la, ln) => {
              setLokasiLat(String(la));
              setLokasiLng(String(ln));
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
            <span className="tabular-nums text-slate-500 dark:text-slate-400">
              {t("kelas.selectedPoint", {
                lat: safeMapLat.toFixed(6),
                lng: safeMapLng.toFixed(6),
              })}
            </span>
            <button
              type="button"
              onClick={() => setShowManualCoords((v) => !v)}
              className="font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline-offset-2 hover:underline cursor-pointer"
            >
              {showManualCoords || err("lokasi_lat") || err("lokasi_lng")
                ? t("kelas.hideManualCoords")
                : t("kelas.showManualCoords")}
            </button>
          </div>
          {showManualCoords || err("lokasi_lat") || err("lokasi_lng") ? (
            <div className="grid gap-4 sm:grid-cols-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3">
              <Field label="Latitude" error={err("lokasi_lat")}>
                <Input
                  name="lokasi_lat"
                  inputMode="decimal"
                  className="tabular-nums"
                  value={lokasiLat}
                  onChange={(e) => setLokasiLat(e.target.value)}
                />
              </Field>
              <Field label="Longitude" error={err("lokasi_lng")}>
                <Input
                  name="lokasi_lng"
                  inputMode="decimal"
                  className="tabular-nums"
                  value={lokasiLng}
                  onChange={(e) => setLokasiLng(e.target.value)}
                />
              </Field>
            </div>
          ) : (
            <>
              <input type="hidden" name="lokasi_lat" value={lokasiLat} />
              <input type="hidden" name="lokasi_lng" value={lokasiLng} />
            </>
          )}
        </div>
      </fieldset>

      {/* Bagian 6: Target Pembelajaran */}
      <fieldset className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
        <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t("kelas.sectionTargets")}
        </legend>
        <input
          type="hidden"
          name="target_pembelajaran_json"
          value={JSON.stringify(
            targetRows.map((r) => r.text.trim()).filter(Boolean),
          )}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {t("kelas.targetsHint")}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetTargets}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {t("common.resetDefault")}
            </button>
            {targetRows.length < MAX_KONTEN_ITEMS ? (
              <button
                type="button"
                onClick={() => {
                  setTargetEdited(true);
                  setTargetRows((prev) => [...prev, { uid: allocUid(), text: "" }]);
                }}
                className="rounded-lg bg-slate-900 dark:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
              >
                {t("kelas.addTarget")}
              </button>
            ) : null}
          </div>
        </div>
        <div className="space-y-2.5">
          {targetRows.map((row, idx) => (
            <div key={row.uid} className="flex items-start gap-2">
              <div className="flex-1">
                <Input
                  maxLength={350}
                  placeholder={t("kelas.targetPlaceholder", { number: idx + 1 })}
                  aria-label={t("kelas.targetPlaceholder", { number: idx + 1 })}
                  value={row.text}
                  onChange={(e) => {
                    setTargetEdited(true);
                    const nextText = e.target.value;
                    setTargetRows((prev) =>
                      prev.map((r) =>
                        r.uid === row.uid ? { ...r, text: nextText } : r,
                      ),
                    );
                  }}
                />
              </div>
              {targetRows.length > 1 ? (
                <SimpleTooltip content={t("kelas.removeTarget", { number: idx + 1 })}>
                  <button
                    type="button"
                    onClick={() => {
                      setTargetEdited(true);
                      setTargetRows((prev) =>
                        prev.filter((r) => r.uid !== row.uid),
                      );
                    }}
                    aria-label={t("kelas.removeTarget", { number: idx + 1 })}
                    className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:border-red-300 dark:hover:border-red-500/40 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </SimpleTooltip>
              ) : null}
            </div>
          ))}
        </div>
        {err("target_pembelajaran_json") ? (
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
            {err("target_pembelajaran_json")}
          </p>
        ) : null}
      </fieldset>

      {/* Bagian 7: Fasilitas & Pendampingan Belajar */}
      <JudulDeskripsiBuilder
        legend={t("kelas.sectionFacilities")}
        subtitle={t("kelas.facilitiesHint")}
        hiddenName="fasilitas_json"
        items={fasilitasRows}
        judulPlaceholder={t("kelas.facilityPlaceholder")}
        deskripsiPlaceholder={t("kelas.facilityDescPlaceholder")}
        onAdd={() =>
          setFasilitasRows((prev) => [
            ...prev,
            { uid: allocUid(), judul: "", deskripsi: "" },
          ])
        }
        onUpdate={(uid, patch) =>
          setFasilitasRows((prev) =>
            prev.map((item) => (item.uid === uid ? { ...item, ...patch } : item)),
          )
        }
        onRemove={(uid) =>
          setFasilitasRows((prev) => prev.filter((item) => item.uid !== uid))
        }
        onReset={handleResetFasilitas}
        error={err("fasilitas_json")}
      />

      {/* Bagian 8: Ketentuan Pendaftaran & Pembayaran */}
      <JudulDeskripsiBuilder
        legend={t("kelas.sectionTerms")}
        subtitle={t("kelas.termsHint")}
        hiddenName="ketentuan_json"
        items={ketentuanRows}
        judulPlaceholder={t("kelas.termPlaceholder")}
        deskripsiPlaceholder={t("kelas.termDescPlaceholder")}
        onAdd={() => {
          setKetentuanEdited(true);
          setKetentuanRows((prev) => [
            ...prev,
            { uid: allocUid(), judul: "", deskripsi: "" },
          ]);
        }}
        onUpdate={(uid, patch) => {
          setKetentuanEdited(true);
          setKetentuanRows((prev) =>
            prev.map((item) => (item.uid === uid ? { ...item, ...patch } : item)),
          );
        }}
        onRemove={(uid) => {
          setKetentuanEdited(true);
          setKetentuanRows((prev) => prev.filter((item) => item.uid !== uid));
        }}
        onReset={handleResetKetentuan}
        error={err("ketentuan_json")}
      />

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

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500 dark:text-slate-400 sm:flex-1">{t("kelas.rules")}</p>
        <div className="flex justify-end shrink-0">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? t("common.saving") : t("kelas.save")}
          </Button>
        </div>
      </div>
    </form>
  );
}
