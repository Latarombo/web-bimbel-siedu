import { getTranslations, getLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { StatusBadge, type StatusPendaftaran } from "@/components/common/status-badge";
import {
  Clock,
  Share2,
  ShieldCheck,
  CheckCircle2,
  CreditCard,
  ArrowLeft,
  BookOpen,
  User,
  Calendar,
  Lock,
  MessageCircle,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { rupiah, fmtTanggal } from "@/lib/format/format";
import { labelHari } from "@/lib/format/label";
import { ringkasanRuanganJadwal } from "@/lib/format/ruangan";
import { resolveLokasiKelas } from "@/lib/kelas-konten";
import { sisaWaktu24Jam } from "@/lib/format/hari";
import { ClassTicket } from "@/components/parent/class-ticket";
import { createBillingReminderWaLink } from "@/lib/whatsapp";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

const COLLECT = async <T,>(src: AsyncIterable<T>) => {
  const out: T[] = [];
  for await (const r of src) out.push(r);
  return out;
};

export default async function EnrollmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ error?: string }>;
}) {
  const tr = await getTranslations("parent");
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) {
    return redirect({ href: "/login?next=/home", locale });
  }
  const { id } = await params;
  const pid = Number(id);
  if (!Number.isInteger(pid)) notFound();

  const ortuId = Number(session.user.id);

  // Pendaftaran harus milik anak milik orang tua ini.
  const [p] = await COLLECT(
    db.orm.public.Pendaftaran.where((x) => x.id.eq(pid)).all(),
  );
  if (!p) notFound();

  const [anak, kelas, tagihan, jadwal, ortuUsers] = await Promise.all([
    COLLECT(db.orm.public.Anak.where((a) => a.id.eq(p.anakId)).all()),
    COLLECT(db.orm.public.Kelas.where((k) => k.id.eq(p.kelasId)).all()),
    COLLECT(
      db.orm.public.Pembayaran.where((b) => b.pendaftaranId.eq(pid))
        .orderBy((b) => b.cicilanKe.asc())
        .all(),
    ),
    COLLECT(
      db.orm.public.JadwalItem.where((j) => j.kelasId.eq(p.kelasId)).all(),
    ),
    COLLECT(db.orm.public.User.where((u) => u.id.eq(ortuId)).all()),
  ]);
  const a = anak[0];
  const k = kelas[0];
  const ortuUser = ortuUsers[0];

  // Pastikan pendaftaran benar milik orang tua yang login.
  if (!a || a.orangTuaId !== ortuId) notFound();

  const [guru, periode] = k
    ? await Promise.all([
        COLLECT(db.orm.public.User.where((u) => u.id.eq(k.guruId)).all()),
        COLLECT(db.orm.public.PeriodePendaftaran.where((per) => per.id.eq(k.periodeId)).all()),
      ])
    : [[], []];
  const mapelNama = k?.mapel ?? tr("classFallback", { id: p.kelasId });
  const guruNama = guru[0]?.name ?? tr("teacherFallback");
  const periodeNama = periode[0]?.nama ?? "";

  const sp = searchParams ? await searchParams : undefined;
  const isPaymentFailed = sp?.error === "payment_failed";

  const status = p.status as StatusPendaftaran;
  const aktif = ["menunggu_pembayaran", "terdaftar", "tertunggak"].includes(status);
  const nextBill = tagihan.find((b) => b.status === "pending" || b.status === "gagal");
  const riwayat = tagihan.filter((b) => b.status !== "pending" && b.status !== "gagal");

  // Perhitungan sisa waktu batas bayar 24 jam (server-side)
  const { isExpired, sisaJam, sisaMenit } = sisaWaktu24Jam(p.createdAt);

  const sisaWaktuTeks = isExpired
    ? tr("timeExpired")
    : sisaJam > 0
      ? tr("timeRemaining", { hours: sisaJam, minutes: sisaMenit })
      : tr("timeRemainingMinutesOnly", { minutes: sisaMenit });

  const tagihanAwalNominal = nextBill ? Number(nextBill.jumlah) : 0;
  const tagihanAwalLabel =
    nextBill?.tipe === "dp"
      ? tr("text045")
      : nextBill?.tipe === "lunas"
        ? tr("text046")
        : tr("paymentSummaryAmount");

  const tanggal = (v: string | Date | null | undefined) =>
    v ? fmtTanggal(typeof v === "string" ? v : v.toISOString(), locale) : "-";

  const labelTagihan = (b: { tipe: string; cicilanKe: number | null }) =>
    b.tipe === "cicilan"
      ? tr("enrollInstallment", { number: b.cicilanKe ?? 0 })
      : b.tipe === "dp"
        ? tr("text045")
        : tr("text046");

  const alasanBatal =
    status === "dibatalkan"
      ? tr("enrollCancelled")
      : `${tr("text028")} ${status.replaceAll("_", " ")}.`;

  const targetTingkat = k?.tingkat ?? null;
  const namaTingkat = targetTingkat
    ? (targetTingkat.toLowerCase().startsWith("kelas")
        ? targetTingkat
        : tr("classLevelPrefix", { level: targetTingkat }))
    : "";
  const judulLengkap = `${mapelNama} ${namaTingkat ? `(${namaTingkat})` : ""} - ${k?.jenjang ?? ""}`;

  const waBillingLink = nextBill
    ? createBillingReminderWaLink({
        phone: ortuUser?.nomorTelepon,
        parentName: ortuUser?.name ?? undefined,
        studentName: a.nama,
        className: judulLengkap,
        amount: tagihanAwalNominal,
        dueDate: nextBill.jatuhTempo,
        paymentUrl: `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://siedu.my.id"}/${locale}/enrollments/${p.id}`,
        t: tr,
      })
    : "";

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 pb-20 pt-6 sm:pt-8 transition-colors duration-200">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Navigation Bar / Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/80 pb-4">
          <Link
            href="/home"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            <ArrowLeft className="size-4" />
            <span>{tr("backToDashboard")}</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{tr("paymentSecureBadge")}</span>
            </span>
            <StatusBadge status={status} />
          </div>
        </div>

        {/* ============================================================== */}
        {/* KONDISI 1: STATUS MENUNGGU PEMBAYARAN (CHECKOUT ALA RUANGGURU)   */}
        {/* ============================================================== */}
        {status === "menunggu_pembayaran" && nextBill ? (
          <div className="mt-6 space-y-6">
            {isPaymentFailed && (
              <div className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/90 dark:bg-blue-500/10 p-4 text-xs text-blue-900 dark:text-blue-300 flex items-center gap-3">
                <AlertTriangle className="size-5 text-blue-600 dark:text-blue-400 shrink-0" />
                <p>
                  {tr("paymentSessionClosed")}
                </p>
              </div>
            )}
            {/* Banner Countdown Urgensi (Solid Amber) */}
            <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 sm:p-5 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs">
                    <Clock className="size-5" />
                  </span>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-amber-950 dark:text-amber-200">
                      {tr("paymentDeadlineTitle")}
                    </h2>
                    <p className="text-xs text-amber-900/80 dark:text-amber-300/80 mt-0.5">
                      {tr("paymentDeadlineDesc")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto rounded-xl bg-white/90 dark:bg-slate-900/90 border border-amber-300/80 dark:border-amber-500/40 px-3.5 py-2 shadow-xs">
                  <span className="size-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
                  <span className="font-mono text-sm sm:text-base font-black text-rose-700 dark:text-rose-300 tabular-nums">
                    {sisaWaktuTeks}
                  </span>
                </div>
              </div>
            </div>

            {/* Layout 2 Kolom Kasir */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8 items-start">
              {/* Kolom Kiri: Detail Paket & Saluran Pembayaran (7 Kolom) */}
              <div className="space-y-6 lg:col-span-7">
                {/* 1. Detail Paket Belajar Siswa */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs">
                  <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800/70">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      <BookOpen className="size-4" />
                    </span>
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {tr("learningProgram")}
                      </span>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
                        {mapelNama}
                      </h3>
                    </div>
                  </div>

                  <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/70">
                      <dt className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                        <User className="size-3.5 text-slate-400 dark:text-slate-500" />
                        <span>{tr("paymentSummaryStudent")}</span>
                      </dt>
                      <dd className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                        {a.nama}
                      </dd>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/70">
                      <dt className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                        <Sparkles className="size-3.5 text-amber-500" />
                        <span>{tr("paymentSummaryClass")}</span>
                      </dt>
                      <dd className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                        {k?.jenjang} {namaTingkat ? `• ${namaTingkat}` : ""}
                      </dd>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/70">
                      <dt className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                        <Calendar className="size-3.5 text-slate-400 dark:text-slate-500" />
                        <span>{tr("tutorLabel")}</span>
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {guruNama}
                      </dd>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/70">
                      <dt className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="size-3.5 text-emerald-500" />
                        <span>{tr("semesterPeriodLabel")}</span>
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {periodeNama || tr("activeSemester")}
                      </dd>
                    </div>
                  </dl>

                  {/* Sesi Belajar Mingguan */}
                  {jadwal.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/70">
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-2">
                        {tr("weeklyScheduleTitle", { count: jadwal.length })}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {jadwal.map((j, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-100 dark:border-blue-500/20 bg-blue-50/70 dark:bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-900 dark:text-blue-300"
                          >
                            <span className="size-1.5 rounded-full bg-blue-600" />
                            {labelHari(j.hari, locale)} {String(j.jamMulai).slice(0, 5)} - {String(j.jamSelesai).slice(0, 5)} WIB
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Metode Pembayaran Resmi Tersedia (Midtrans Showcase) */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs">
                  <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800/70">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <CreditCard className="size-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {tr("officialPaymentMethods")}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {tr("midtransSupportNote")}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3">
                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40 p-3.5">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-2">
                        {tr("vaBankLabel")}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {["BCA", "Mandiri", "BRI", "BNI", "Permata", "CIMB Niaga"].map((bank) => (
                          <span
                            key={bank}
                            className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-bold text-slate-700 dark:text-slate-300 shadow-2xs"
                          >
                            {bank}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40 p-3.5">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-2">
                        {tr("ewalletQrisLabel")}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {["QRIS", "GoPay", "ShopeePay"].map((ew) => (
                          <span
                            key={ew}
                            className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 shadow-2xs"
                          >
                            {ew}
                          </span>
                        ))}
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                      💡 <strong>{tr("paymentNoteLabel")}:</strong> {tr("paymentMethodHint")}
                    </p>
                  </div>
                </div>

                {/* 3. Kartu Bantuan Customer Service */}
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <MessageCircle className="size-5" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {tr("needPaymentHelp")}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {tr("paymentHelpDesc")}
                      </p>
                    </div>
                  </div>
                  <a
                    href={`https://wa.me/${SITE.whatsapp.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/15 transition-colors"
                  >
                    {tr("chatWhatsapp")}
                  </a>
                </div>
              </div>

              {/* Kolom Kanan: Ringkasan Tagihan & Tombol Bayar (5 Kolom Sticky) */}
              <div className="lg:col-span-5 lg:sticky lg:top-8 space-y-4">
                <div className="rounded-2xl border-2 border-blue-200/80 dark:border-blue-500/30 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-100 dark:border-slate-800/70">
                    {tr("quickPayTitle")}
                  </h3>

                  <dl className="mt-4 space-y-2.5 text-xs">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>{tr("learningPackageFee")}</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {k ? rupiah(Number(k.biayaPeriode)) : "-"}
                      </span>
                    </div>

                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>{tr("paymentScheme")}</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {p.metodeBayar === "dp_cicilan" ? tr("schemeDpInstallment") : tr("schemeFull")}
                      </span>
                    </div>

                    {p.metodeBayar === "dp_cicilan" && p.tenorBulan && (
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>{tr("tenorDuration")}</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {tr("tenorMonthsDetail", { months: p.tenorBulan, count: p.tenorBulan - 1 })}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>{tr("currentBillLabel")}</span>
                      <span className="font-semibold text-blue-700 dark:text-blue-300">
                        {tagihanAwalLabel}
                      </span>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800/70 flex items-baseline justify-between">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{tr("totalBill")}</span>
                      <span className="text-2xl font-black text-blue-600 dark:text-blue-400 tabular-nums">
                        {rupiah(tagihanAwalNominal)}
                      </span>
                    </div>
                  </dl>

                  {/* Tombol Utama Bayar Sekarang */}
                  <div className="mt-6 space-y-2.5">
                    <ButtonLink
                      href={`/enrollments/${pid}/pay`}
                      size="lg"
                      className="w-full min-h-12 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm sm:text-base shadow-md rounded-xl transition-all active:scale-[0.99] cursor-pointer"
                    >
                      {tr("payNowAmount", { amount: rupiah(tagihanAwalNominal) })}
                    </ButtonLink>

                    {/* Tombol Kirim Tagihan ke WhatsApp */}
                    {waBillingLink ? (
                      <a
                        href={waBillingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-amber-300/80 dark:border-amber-500/40 bg-amber-50/80 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/15 text-amber-900 dark:text-amber-300 px-4 py-2 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Share2 className="size-4" />
                        <span>{tr("sendBillWhatsapp")}</span>
                      </a>
                    ) : null}
                  </div>

                  {/* Trust Footer */}
                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/70 flex items-center justify-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
                    <Lock className="size-3.5 text-slate-400 dark:text-slate-500" />
                    <span>{tr("secureTransaction256")}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* ============================================================== */}
        {/* KONDISI 2: STATUS SUDAH TERDAFTAR (DIGITAL ADMISSION PASS)      */}
        {/* ============================================================== */}
        {status === "terdaftar" && k && (
          <div className="mt-6 space-y-6">
            {/* Banner Sukses Pendaftaran (Solid Emerald) */}
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-5 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-xs">
                    <CheckCircle2 className="size-6" />
                  </span>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-emerald-950 dark:text-emerald-200">
                      {tr("enrollSuccessTitle")}
                    </h2>
                    <p className="text-xs sm:text-sm text-emerald-900/85 dark:text-emerald-300/85 mt-0.5">
                      {tr("enrollSuccessDesc", { name: a.nama })}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Tiket Masuk Kelas Digital Resmi */}
            {(() => {
              const lokasi = resolveLokasiKelas(k);
              return (
                <ClassTicket
                  enrollmentId={p.id}
                  childName={a.nama}
                  subjectName={mapelNama}
                  grade={k.jenjang}
                  teacherName={guruNama}
                  ruangan={ringkasanRuanganJadwal(jadwal, locale)}
                  branchName={lokasi.nama}
                  branchAddress={lokasi.alamatLines}
                  mapsUrl={lokasi.mapsUrl}
                  jadwal={jadwal.map((j) => ({
                    hari: j.hari,
                    mulai: j.jamMulai,
                    selesai: j.jamSelesai,
                    ruangan: j.tempat ?? null,
                  }))}
                />
              );
            })()}

            {/* Banner Akses Rapor Belajar Semester */}
            <div className="mt-6 rounded-2xl border border-blue-200/90 dark:border-blue-500/30 bg-blue-50/80 dark:bg-blue-500/10 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                  {tr("academicReportLabel")}
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {tr("academicReportTitle")}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 max-w-xl">
                  {tr("academicReportDesc")}
                </p>
              </div>
              <Link
                href={`/enrollments/${p.id}/report`}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer"
              >
                <span>{tr("openSemesterReport")}</span>
              </Link>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* KONDISI 3: STATUS TERTUNGGAK (ALERT DENGAN TOMBOL BAYAR INSTAN) */}
        {/* ============================================================== */}
        {status === "tertunggak" && (
          <div className="mt-6 rounded-2xl border-2 border-rose-200 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-500/10 p-5 sm:p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
                  <AlertTriangle className="size-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-rose-950 dark:text-rose-200">
                    {tr("overdueBillTitle")}
                  </h3>
                  <p className="text-xs sm:text-sm text-rose-900/85 dark:text-rose-300/85 mt-0.5 max-w-xl">
                    {tr("overdueBillDesc")}
                  </p>
                </div>
              </div>

              {nextBill && (
                <div className="shrink-0 w-full sm:w-auto">
                  <ButtonLink
                    href={`/enrollments/${pid}/pay`}
                    className="min-h-11 px-5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs"
                  >
                    {tr("payOverdueAmount", { amount: rupiah(Number(nextBill.jumlah)) })}
                  </ButtonLink>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* KONDISI 4: STATUS DIBATALKAN                                   */}
        {/* ============================================================== */}
        {status.startsWith("dibatalkan") && (
          <div className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs text-center max-w-lg mx-auto">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 mb-3">
              <Clock className="size-6" />
            </span>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {tr("enrollmentInactive")}
            </h3>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {alasanBatal}
            </p>
            <div className="mt-5">
              <ButtonLink href="/classes" variant="default" className="min-h-10 px-5 text-xs font-bold">
                {tr("exploreOtherClasses")}
              </ButtonLink>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAGIHAN BERIKUTNYA (CICILAN LANJUTAN SAAT TERDAFTAR)           */}
        {/* ============================================================== */}
        {nextBill && aktif && status !== "menunggu_pembayaran" && (
          <section className="mt-8">
            <div className="flex items-center justify-between gap-2 pb-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {tr("upcomingBills")}
              </h3>
              <Badge tone="brand">{tr("activeInstallment")}</Badge>
            </div>

            <div className="rounded-2xl border border-blue-200/80 dark:border-blue-500/30 bg-white dark:bg-slate-900 p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <span className="text-xs font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider">
                    {labelTagihan(nextBill)}
                  </span>
                  <p className="text-xl font-black text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {rupiah(Number(nextBill.jumlah))}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {tr("billDueOn")} <strong>{nextBill.jatuhTempo ? tanggal(nextBill.jatuhTempo) : tr("dueAccordingSchedule")}</strong>
                  </p>
                </div>

                <div className="shrink-0 w-full sm:w-auto">
                  <ButtonLink
                    href={`/enrollments/${p.id}/pay`}
                    size="lg"
                    className="min-h-11 px-5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs"
                  >
                    {tr("payInstallmentAmount", { amount: rupiah(Number(nextBill.jumlah)) })}
                  </ButtonLink>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================== */}
        {/* RIWAYAT TRANSAKSI & KUITANSI RESMI                             */}
        {/* ============================================================== */}
        {riwayat.length > 0 && (
          <section className="mt-8">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 pb-2">
              {tr("paymentReceiptHistory")}
            </h3>
            <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {riwayat.map((b) => (
                  <li
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-4 sm:px-6 hover:bg-slate-50/50 dark:hover:bg-slate-900/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {labelTagihan(b)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {b.dibayarPada
                          ? tr("paidOnLabel", { date: tanggal(b.dibayarPada) })
                          : b.jatuhTempo
                            ? `${tr("billDueOn")} ${tanggal(b.jatuhTempo)}`
                            : tr("paymentRecorded")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-black text-slate-900 dark:text-slate-100 tabular-nums">
                        {rupiah(Number(b.jumlah))}
                      </span>
                      <Badge tone={b.status === "berhasil" ? "emerald" : "red"}>
                        {b.status === "berhasil" ? tr("text148") : tr("text150")}
                      </Badge>
                      {b.status === "berhasil" && (
                        <Link
                          href={`/enrollments/${p.id}/receipt/${b.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-blue-300 dark:hover:border-blue-500/40 hover:text-blue-600 dark:hover:text-blue-400 shadow-2xs transition-colors"
                        >
                          <span>{tr("receiptLinkLabel")}</span>
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
