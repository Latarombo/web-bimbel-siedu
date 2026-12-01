import { getTranslations, getLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ExternalLink,
} from "lucide-react";
import PetaLokasi from "@/components/contact/peta-lokasi";
import { SkemaPembayaran } from "@/components/kelas/skema-pembayaran";
import { hitungStatusKuota, kelasAktifPublik, toKelasKatalog } from "@/lib/kelas";
import { labelHari } from "@/lib/format/label";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { collect } from "@/lib/collect";
import { ModalPilihKelas } from "@/components/kelas/modal-pilih-kelas";
import {
  resolveFasilitasKelas,
  resolveKetentuanPendaftaran,
  resolveLokasiKelas,
  resolveTargetPembelajaran,
} from "@/lib/kelas-konten";

export const dynamic = "force-dynamic";

function durasiMenit(mulai: string | Date, selesai: string | Date): number {
  const [h1, m1] = String(mulai).split(":").map(Number);
  const [h2, m2] = String(selesai).split(":").map(Number);
  if (isNaN(h1) || isNaN(m1) || isNaN(h2) || isNaN(m2)) return 90;
  const d = (h2 * 60 + m2) - (h1 * 60 + m1);
  return d > 0 ? d : 90;
}

export default async function ClassDetail({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getTranslations("public");
  const locale = (await getLocale()) === "en" ? "en" : "id";
  const { id } = await params;
  const kelasId = Number(id);
  const all = await kelasAktifPublik();
  const k = all.find((x) => x.id === kelasId);
  if (!k) return notFound();
  const kc = toKelasKatalog(k, locale);
  const allClasses = all.map((item) => toKelasKatalog(item, locale));
  const {
    terisi: kuotaTerisi,
    maksimum: kuotaMaksimum,
    sisa: sisaKuota,
    pct,
    hampirPenuh,
  } = hitungStatusKuota(kc.kuota);
  const kuotaTone =
    hampirPenuh || sisaKuota <= 0
      ? { bar: "bg-rose-500", text: "text-rose-600 dark:text-rose-400" }
      : pct >= 50
        ? { bar: "bg-amber-500", text: "text-amber-600 dark:text-amber-400" }
        : { bar: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400" };
  const targets = resolveTargetPembelajaran(
    k.targetPembelajaran,
    kc.mapel,
    kc.jenjang,
    tr,
  );
  const fasilitasList = resolveFasilitasKelas(k.fasilitas, tr);
  const ketentuanList = resolveKetentuanPendaftaran(
    k.ketentuan,
    kc.kuotaMinimum,
    tr,
  );
  const lokasi = resolveLokasiKelas(k);

  const session = await auth();
  const isOrtu = session?.user?.role === "orang_tua";
  const ortuId = Number(session?.user?.id);

  let anakList: Array<{
    id: number;
    nama: string;
    jenjangTerakhir: string;
    tingkat?: string | null;
    statusPendaftaran?: {
      sudahDaftarKelasIni: boolean;
      pendaftaranId?: number;
      status?: "menunggu_pembayaran" | "terdaftar" | "tertunggak";
      bentrokKelasLain?: {
        namaKelas: string;
        hari: string;
        jamMulai: string;
        jamSelesai: string;
      };
    };
  }> = [];

  if (isOrtu && ortuId) {
    const anakRecords = await collect(
      db.orm.public.Anak.where((a) => a.orangTuaId.eq(ortuId)).all()
    );
    const anakIds = anakRecords.map((a) => a.id);
    const allActivePendaftaran =
      anakIds.length > 0
        ? await collect(
            db.orm.public.Pendaftaran
              .where((p) => p.anakId.in(anakIds))
              .where((p) => p.status.in(["menunggu_pembayaran", "terdaftar", "tertunggak"]))
              .all()
          )
        : [];

    const otherClassIds = [
      ...new Set(
        allActivePendaftaran
          .filter((p) => p.kelasId !== kelasId)
          .map((p) => p.kelasId)
      ),
    ];

    const otherClasses =
      otherClassIds.length > 0
        ? await collect(
            db.orm.public.Kelas
              .where((ok) => ok.id.in(otherClassIds))
              .include("jadwalItem", (j) => j.select("id", "hari", "jamMulai", "jamSelesai"))
              .all()
          )
        : [];
    const otherClassesMap = new Map(otherClasses.map((item) => [item.id, item]));

    const toMinutes = (t: string | Date) => {
      const [h, m] = String(t).split(":").map(Number);
      return (h || 0) * 60 + (m || 0);
    };

    const isOverlap = (
      m1: string | Date,
      s1: string | Date,
      m2: string | Date,
      s2: string | Date
    ) => {
      return toMinutes(m1) < toMinutes(s2) && toMinutes(m2) < toMinutes(s1);
    };

    anakList = anakRecords.map((a) => {
      const pendaftaranAnak = allActivePendaftaran.filter((p) => p.anakId === a.id);
      const pendaftaranKelasIni = pendaftaranAnak.find((p) => p.kelasId === kelasId);

      let bentrokKelasLain: {
        namaKelas: string;
        hari: string;
        jamMulai: string;
        jamSelesai: string;
      } | undefined = undefined;

      if (!pendaftaranKelasIni) {
        for (const p of pendaftaranAnak) {
          const otherK = otherClassesMap.get(p.kelasId);
          if (otherK?.periodeId === k.periodeId) {
            if (otherK.jadwalItem && k.jadwalItem) {
              for (const j1 of k.jadwalItem) {
                for (const j2 of otherK.jadwalItem) {
                  if (
                    j1.hari === j2.hari &&
                    isOverlap(j1.jamMulai, j1.jamSelesai, j2.jamMulai, j2.jamSelesai)
                  ) {
                    bentrokKelasLain = {
                      namaKelas: otherK.nama,
                      hari: labelHari(j2.hari, locale),
                      jamMulai: String(j2.jamMulai).slice(0, 5),
                      jamSelesai: String(j2.jamSelesai).slice(0, 5),
                    };
                    break;
                  }
                }
                if (bentrokKelasLain) break;
              }
            }
          }
          if (bentrokKelasLain) break;
        }
      }

      return {
        id: a.id,
        nama: a.nama,
        jenjangTerakhir: a.jenjangTerakhir ?? "",
        tingkat: a.tingkat ?? null,
        statusPendaftaran: {
          sudahDaftarKelasIni: Boolean(pendaftaranKelasIni),
          pendaftaranId: pendaftaranKelasIni?.id,
          status: pendaftaranKelasIni?.status as
            | "menunggu_pembayaran"
            | "terdaftar"
            | "tertunggak"
            | undefined,
          bentrokKelasLain,
        },
      };
    });
  }

  const manfaat = [
    tr("text259"),
    tr("text260"),
    tr("schedule", { value: kc.jadwal }),
  ];

  const namaTingkat = kc.tingkat
    ? (kc.tingkat.toLowerCase().startsWith("kelas")
        ? kc.tingkat
        : tr("gradeLabel", { grade: kc.tingkat }))
    : tr("classLevelFallback");
  const judulKelas = `${kc.mapel} - ${kc.jenjang} - ${namaTingkat}`;

  return (
    <div className="min-h-full bg-slate-50 dark:bg-slate-900/40 pb-20">
      {/* Header Kelas: Warna Biru Murni Brand Siedu (Blue-800 -> Blue-700 -> Blue-600) */}
      <section className="relative overflow-hidden bg-brand pt-6 pb-16 sm:pt-8 sm:pb-20 lg:pt-10 lg:pb-24 text-white border-b border-blue-900/20 shadow-xs">
        {/* Vektor kurva gelombang organik berlapis (clean & elegan di tepi sudut) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {/* Gelombang sudut kanan atas */}
          <svg
            className="absolute -right-8 -top-8 w-72 sm:w-96 md:w-[480px] h-auto text-white"
            viewBox="0 0 400 280"
            fill="none"
          >
            <path
              d="M120 0 C200 45, 290 110, 400 240 L400 0 Z"
              fill="currentColor"
              fillOpacity="0.05"
            />
            <path
              d="M190 0 C260 40, 330 95, 400 180 L400 0 Z"
              fill="currentColor"
              fillOpacity="0.07"
            />
            <path
              d="M270 0 C325 30, 365 65, 400 120 L400 0 Z"
              fill="currentColor"
              fillOpacity="0.09"
            />
          </svg>

          {/* Gelombang sudut kiri bawah */}
          <svg
            className="absolute -left-8 -bottom-8 w-64 sm:w-80 md:w-[420px] h-auto text-white"
            viewBox="0 0 360 260"
            fill="none"
          >
            <path
              d="M0 60 C90 105, 180 175, 280 260 L0 260 Z"
              fill="currentColor"
              fillOpacity="0.05"
            />
            <path
              d="M0 120 C75 155, 145 205, 210 260 L0 260 Z"
              fill="currentColor"
              fillOpacity="0.07"
            />
            <path
              d="M0 180 C50 205, 100 230, 140 260 L0 260 Z"
              fill="currentColor"
              fillOpacity="0.08"
            />
          </svg>
        </div>

        <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Bar Atas: Tombol Bulat Putih di Kiri & Judul Kelas di Tengah */}
          <div className="relative flex items-center justify-center min-h-11 sm:min-h-12">
            <Link
              href="/classes"
              className="absolute left-0 grid size-9 sm:size-10 place-items-center rounded-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900/40 shadow-sm transition-transform active:scale-95 z-10 shrink-0"
              aria-label={tr("text258")}
            >
              <ArrowLeft className="size-4 sm:size-5" aria-hidden />
            </Link>

            <div className="text-center px-10 sm:px-14 max-w-2xl mx-auto">
              <h1 className="text-base sm:text-lg lg:text-xl font-bold text-white tracking-tight leading-snug">
                {judulKelas}
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm font-medium text-white/85">
                {kc.periode}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Konten Utama: 2 Kolom Layout, Melayang Masuk ke Hero */}
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 -mt-8 sm:-mt-12 lg:-mt-14 pb-20 lg:pb-16">
        <div className="grid gap-6 lg:gap-8 lg:grid-cols-12">
          {/* Kolom Kiri (Lebar 7): Card Utama Terpadu */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
              {/* Header Card */}
              <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-7 sm:py-5 border-b border-slate-100 dark:border-slate-800/70 bg-white dark:bg-slate-900">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                  {tr("classDetailHeading")}
                </h2>
                <ModalPilihKelas
                  currentClassId={kc.id}
                  currentJenjang={kc.jenjang}
                  currentTingkat={kc.tingkat}
                  currentMapel={kc.mapel}
                  classes={allClasses}
                />
              </div>

              {/* Body Card */}
              <div className="p-5 sm:p-7 space-y-6">
                {/* 0. Tentang / Deskripsi Kelas (tampil jika terisi) */}
                {k.deskripsi?.trim() ? (
                  <div className="rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-900/40 p-4 sm:p-5 space-y-1.5">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      {tr("classAboutHeading")}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-line">
                      {k.deskripsi.trim()}
                    </p>
                  </div>
                ) : null}

                {/* 1. Jadwal & Kuota */}
                <div className="space-y-3">
                  {/* Jadwal Sesi Belajar */}
                  <div className="p-4 sm:p-5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                        {tr("classScheduleTitle")}
                      </h3>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {tr("classSessionsPerWeek", { count: k.jadwalItem?.length ?? 0 })}
                      </span>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                      {k.jadwalItem && k.jadwalItem.length > 0 ? (
                        k.jadwalItem.map((item) => {
                          const menit = durasiMenit(item.jamMulai, item.jamSelesai);
                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between px-3.5 py-3 sm:px-4 text-xs sm:text-sm"
                            >
                              <div className="flex items-center gap-3 sm:gap-6">
                                <span className="w-16 sm:w-20 font-bold text-slate-900 dark:text-slate-100">
                                  {labelHari(item.hari, locale)}
                                </span>
                                <span className="font-semibold text-slate-700 dark:text-slate-300">
                                  {String(item.jamMulai).slice(0, 5)} - {String(item.jamSelesai).slice(0, 5)} WIB
                                </span>
                              </div>
                              <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                                {tr("classSessionMinutes", { minutes: menit })}
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                          {tr("classSchedulePending")}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Kuota & Ketersediaan Kelas */}
                  <div className="p-4 sm:p-5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800/80 space-y-2.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                        {tr("text208")}
                      </h3>
                      <span className="text-xs text-slate-600 dark:text-slate-400">
                        {tr.rich("detailQuotaStudents", {
                          filled: kuotaTerisi,
                          total: kuotaMaksimum,
                          filledTag: (chunks) => (
                            <strong className={`font-bold ${kuotaTone.text}`}>{chunks}</strong>
                          ),
                          totalTag: (chunks) => (
                            <strong className="font-bold text-slate-800 dark:text-slate-200">{chunks}</strong>
                          ),
                        })}
                      </span>
                    </div>

                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700/60"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={tr("text210")}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${kuotaTone.bar}`}
                        style={{ width: `${Math.min(100, Math.max(8, pct))}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 pt-0.5">
                      <span>
                        {sisaKuota > 0
                          ? tr("detailSeatsRemaining", {
                              available: sisaKuota,
                              total: kuotaMaksimum,
                            })
                          : tr("detailSeatsFull", { total: kuotaMaksimum })}
                      </span>
                      <span className={`font-bold ${kuotaTone.text}`}>{pct}%</span>
                    </div>
                  </div>
                </div>

                {/* 2. Target Pembelajaran */}
                <div className="border-t border-slate-100 dark:border-slate-800/70 pt-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      {tr("classObjectivesHeading")}
                    </h3>
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {kc.mapel} · {kc.jenjang}
                    </span>
                  </div>
                  <div className="rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-900/40 p-4 sm:p-5">
                    <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                      {targets.map((t) => (
                        <li key={t} className="flex items-start gap-2.5">
                          <span
                            className="mt-1.5 size-1.5 rounded-full bg-blue-600 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="leading-relaxed">{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* 3. Fasilitas & Pendampingan Belajar */}
                <div className="border-t border-slate-100 dark:border-slate-800/70 pt-5 space-y-3">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    {tr("classFacilitiesHeading")}
                  </h3>
                  <div className="rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-900/40 p-4 sm:p-5">
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                      {fasilitasList.map((item, idx) => (
                        <li key={`${item.judul}-${idx}`} className="flex items-start gap-2.5">
                          <span className="mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full bg-emerald-500" aria-hidden="true">
                            <Check className="size-3 text-white" strokeWidth={3} />
                          </span>
                          <div>
                            <strong className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 block">{item.judul}</strong>
                            {item.deskripsi ? (
                              <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed block mt-0.5">
                                {item.deskripsi}
                              </span>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* 4. Lokasi Belajar */}
                <div className="border-t border-slate-100 dark:border-slate-800/70 pt-5 space-y-3">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    {tr("classLocationTitle")}
                  </h3>
                  <div className="rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800/80 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                      <div>
                        <strong className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 block">{lokasi.nama}</strong>
                        <span className="text-xs text-slate-500 dark:text-slate-400 block leading-relaxed mt-0.5">{lokasi.alamat}</span>
                      </div>
                      <a
                        href={lokasi.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 shrink-0 transition-colors shadow-2xs cursor-pointer"
                      >
                        <ExternalLink className="size-3.5 text-slate-500 dark:text-slate-400" />
                        {tr("classOpenMaps")}
                      </a>
                    </div>

                    {/* Interactive Leaflet Map Preview */}
                    <div className="relative h-[260px] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xs bg-slate-100 dark:bg-slate-800/60">
                      <PetaLokasi
                        lat={lokasi.lat}
                        lng={lokasi.lng}
                        mapsHref={lokasi.mapsUrl}
                        className="h-full w-full z-0 cursor-grab active:cursor-grabbing"
                      />
                    </div>
                  </div>
                </div>

                {/* 5. Ketentuan Kelas & Pembayaran */}
                <div className="border-t border-slate-100 dark:border-slate-800/70 pt-5 space-y-3">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    {tr("classTermsHeading")}
                  </h3>
                  <div className="rounded-xl sm:rounded-2xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200/90 dark:border-amber-500/30 p-4 sm:p-5">
                    <ul className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      {ketentuanList.map((ket, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="font-bold shrink-0 text-amber-600 dark:text-amber-400 leading-5">•</span>
                          <span className="leading-relaxed">
                            <strong className="text-slate-900 dark:text-slate-100 font-semibold">{ket.judul}:</strong>{" "}
                            {ket.deskripsi}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Kolom Kanan (Lebar 5): Skema Pembayaran & Sticky Checkout Box */}
          <div className="lg:col-span-5">
            <SkemaPembayaran
              kelasId={kc.id}
              periode={kc.periode}
              biayaPeriode={kc.biayaPeriode}
              biayaDp={kc.biayaDp}
              tenorMaksimum={kc.tenorMaksimum}
              sisaKuota={sisaKuota}
              kuotaTerisi={kc.kuota.terisi}
              kuotaMaksimum={kc.kuota.maksimum}
              manfaat={manfaat}
              jenjang={kc.jenjang}
              isLoggedIn={Boolean(session?.user)}
              isOrangTua={isOrtu}
              anak={anakList}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
