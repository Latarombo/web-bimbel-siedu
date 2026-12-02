import { getTranslations, getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Link, redirect, getPathname } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { collect } from "@/lib/collect";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { type StatusPendaftaran } from "@/components/common/status-badge";
import { rupiah, fmtTanggal } from "@/lib/format/format";
import { labelHari } from "@/lib/format/label";
import { ringkasanRuanganJadwal } from "@/lib/format/ruangan";
import { resolveLokasiKelas } from "@/lib/kelas-konten";
import {
  midtransConfigured,
  midtransClientKey,
  snapScriptUrl,
} from "@/lib/midtrans";
import { SnapCashier } from "@/components/parent/snap-cashier";
import { ClassTicket } from "@/components/parent/class-ticket";
import { createBillingReminderWaLink } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

function getFallbackIso() {
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
}

export default async function EnrollmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ error?: string; pay?: string }>;
}) {
  const tr = await getTranslations("parent");
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user || session.user.role !== "orang_tua") {
    return redirect({ href: "/login?next=/home", locale });
  }

  const { id } = await params;
  const pid = Number(id);
  if (!Number.isInteger(pid)) notFound();

  const ortuId = Number(session.user.id);

  // Pendaftaran harus milik anak milik orang tua ini.
  const [p] = await collect(
    db.orm.public.Pendaftaran.where((x) => x.id.eq(pid)).all(),
  );
  if (!p) notFound();

  const [anak, kelas, tagihan, jadwal, ortuUsers] = await Promise.all([
    collect(db.orm.public.Anak.where((a) => a.id.eq(p.anakId)).all()),
    collect(db.orm.public.Kelas.where((k) => k.id.eq(p.kelasId)).all()),
    collect(
      db.orm.public.Pembayaran.where((b) => b.pendaftaranId.eq(pid))
        .orderBy((b) => b.cicilanKe.asc())
        .all(),
    ),
    collect(
      db.orm.public.JadwalItem.where((j) => j.kelasId.eq(p.kelasId)).all(),
    ),
    collect(db.orm.public.User.where((u) => u.id.eq(ortuId)).all()),
  ]);
  const a = anak[0];
  const k = kelas[0];
  const ortuUser = ortuUsers[0];

  // Pastikan pendaftaran benar milik orang tua yang login.
  if (!a || a.orangTuaId !== ortuId) notFound();

  const [guru, periode] = k
    ? await Promise.all([
        collect(db.orm.public.User.where((u) => u.id.eq(k.guruId)).all()),
        collect(
          db.orm.public.PeriodePendaftaran.where((per) =>
            per.id.eq(k.periodeId),
          ).all(),
        ),
      ])
    : [[], []];

  const mapelNama =
    k?.mapel ?? k?.nama ?? tr("classFallback", { id: p.kelasId });
  const guruNama = guru[0]?.name ?? tr("teacherFallback");
  const periodeNama = periode[0]?.nama ?? "";

  const sp = searchParams ? await searchParams : undefined;
  const isPaymentFailed = sp?.error === "payment_failed";
  const wantsPay = sp?.pay === "1";

  const status = p.status as StatusPendaftaran;
  const aktif = ["menunggu_pembayaran", "terdaftar", "tertunggak"].includes(
    status,
  );

  // Urutkan tagihan terbuka sesuai urutan jatuh tempo + cicilanKe (sama dengan tagihanBerikutinya)
  const openBills = tagihan
    .filter((b) => b.status === "pending" || b.status === "gagal")
    .sort((x, y) => {
      const jtCmp = (x.jatuhTempo ?? "9999-12-31").localeCompare(
        y.jatuhTempo ?? "9999-12-31",
      );
      if (jtCmp !== 0) return jtCmp;
      return (x.cicilanKe ?? 0) - (y.cicilanKe ?? 0);
    });
  const nextBill = openBills[0] ?? null;
  const riwayat = tagihan.filter(
    (b) => b.status !== "pending" && b.status !== "gagal",
  );

  const isCashierMode =
    !status.startsWith("dibatalkan") &&
    Boolean(nextBill) &&
    Boolean(k) &&
    (status === "menunggu_pembayaran" || wantsPay);

  const targetTingkat = k?.tingkat ?? null;
  const namaTingkat = targetTingkat
    ? targetTingkat.toLowerCase().startsWith("kelas")
      ? targetTingkat
      : tr("classLevelPrefix", { level: targetTingkat })
    : "";
  const labelKelas = `${namaTingkat ? `${namaTingkat} · ` : ""}${k?.jenjang ?? ""}`.trim();
  const judulLengkap = `${mapelNama} ${namaTingkat ? `(${namaTingkat})` : ""} - ${k?.jenjang ?? ""}`;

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

  const waBillingLink = nextBill
    ? createBillingReminderWaLink({
        phone: ortuUser?.nomorTelepon,
        parentName: ortuUser?.name ?? undefined,
        studentName: a.nama,
        className: judulLengkap,
        amount: Number(nextBill.jumlah),
        dueDate: nextBill.jatuhTempo,
        paymentUrl: `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://siedu.my.id"}/${locale}/enrollments/${p.id}`,
        t: tr,
      })
    : "";

  // =========================================================================
  // TAMPILAN 1: KASIR PEMBAYARAN (Unified /enrollments/[id] Checkout)
  // =========================================================================
  if (isCashierMode && nextBill && k) {
    const isAwal = nextBill.tipe === "dp" || nextBill.tipe === "lunas";
    const batasWaktuIso = isAwal
      ? new Date(
          new Date(p.createdAt).getTime() + 24 * 60 * 60 * 1000,
        ).toISOString()
      : nextBill.jatuhTempo
        ? `${nextBill.jatuhTempo}T23:59:59+07:00`
        : getFallbackIso();

    const totalBiayaKelas = Number(k.biayaPeriode);
    const totalDibayar = tagihan
      .filter((b) => b.status === "berhasil")
      .reduce((sum, b) => sum + Number(b.jumlah), 0);
    const nominalSaatIni = Number(nextBill.jumlah);
    const sisaSetelahBayar = Math.max(
      0,
      totalBiayaKelas - (totalDibayar + nominalSaatIni),
    );

    const headerList = await headers();
    const host = headerList.get("x-forwarded-host") || headerList.get("host");
    const proto = headerList.get("x-forwarded-proto") || "http";
    const origin =
      process.env.AUTH_URL ||
      (host ? `${proto}://${host}` : "http://localhost:3000");
    const finishUrl = `${origin}${getPathname({ locale, href: `/enrollments/${pid}/payment-result` })}?pembayaran=${nextBill.id}`;

    const labelTahap =
      nextBill.tipe === "dp"
        ? tr("stageDp")
        : nextBill.tipe === "cicilan"
          ? tr("billTypeInstallment", { n: nextBill.cicilanKe ?? 1 })
          : tr("stageFull");

    const backHref =
      wantsPay && status !== "menunggu_pembayaran"
        ? `/enrollments/${pid}`
        : "/home";
    const backLabel =
      wantsPay && status !== "menunggu_pembayaran"
        ? tr("backToEnrollmentAria")
        : tr("backToDashboard");

    return (
      <div className="min-h-screen bg-white dark:bg-slate-950 pb-16 pt-6 sm:pt-10 transition-colors duration-200">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          {/* Navigasi Kembali & Header Halaman */}
          <header className="mb-8 border-b border-slate-200/80 dark:border-slate-800 pb-6">
            <Link
              href={backHref}
              className="inline-flex min-h-11 sm:min-h-9 items-center text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors hover:text-blue-600 dark:hover:text-blue-400"
            >
              ← {backLabel}
            </Link>

            <div className="mt-3">
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50 sm:text-3xl text-balance">
                {tr("cashierTitle")}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-2xl text-pretty">
                {tr("cashierDesc")}
              </p>
            </div>
          </header>

          {isPaymentFailed ? (
            <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle
                className="size-4 text-amber-600 dark:text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <p>{tr("paymentSessionClosed")}</p>
            </div>
          ) : null}

          {/* Layout 2 Kolom Seimbang (Desktop) / Stack (Mobile) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8 lg:items-start">
            {/* Kolom Kiri: Lembar Ringkasan Pendaftaran & Faktur Terpadu */}
            <div className="lg:col-span-7">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200/80 dark:divide-slate-800">
                {/* Bagian 1: Detail Pendaftaran */}
                <section className="p-5 sm:p-6">
                  <h2 className="font-display text-base font-semibold text-slate-950 dark:text-slate-50">
                    {tr("enrollmentDetailTitle")}
                  </h2>

                  <dl className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                    <div className="flex items-baseline justify-between gap-4 py-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">
                        {tr("paymentSummaryStudent")}
                      </dt>
                      <dd className="font-semibold text-slate-950 dark:text-slate-50 text-right">
                        {a.nama}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 py-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">
                        {tr("subjectLabel")}
                      </dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                        {mapelNama}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 py-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">
                        {tr("paymentSummaryClass")}
                      </dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                        {labelKelas || "-"}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 py-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">
                        {tr("tutorLabel")}
                      </dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                        {guruNama}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 py-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">
                        {tr("semesterPeriodLabel")}
                      </dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                        {periodeNama || tr("activeSemester")}
                      </dd>
                    </div>
                    {jadwal.length > 0 ? (
                      <div className="flex items-baseline justify-between gap-4 py-2.5">
                        <dt className="text-slate-500 dark:text-slate-400">
                          {tr("ticketScheduleLabel")}
                        </dt>
                        <dd className="font-medium text-slate-900 dark:text-slate-100 text-right tabular-nums">
                          {jadwal
                            .map(
                              (j) =>
                                `${labelHari(j.hari, locale)} ${String(j.jamMulai).slice(0, 5)}–${String(j.jamSelesai).slice(0, 5)}`,
                            )
                            .join(" · ")}
                        </dd>
                      </div>
                    ) : null}
                    {k.kuotaTerisi < k.kuotaMinimum ? (
                      <div className="flex items-baseline justify-between gap-4 py-2.5">
                        <dt className="text-slate-500 dark:text-slate-400">
                          {tr("text021")}
                        </dt>
                        <dd className="font-medium text-amber-700 dark:text-amber-300 text-right tabular-nums">
                          {tr("waitingMinQuota", {
                            filled: k.kuotaTerisi,
                            minimum: k.kuotaMinimum,
                          })}
                        </dd>
                      </div>
                    ) : null}
                    <div className="flex items-baseline justify-between gap-4 py-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">
                        {tr("paymentScheme")}
                      </dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                        {p.metodeBayar === "dp_cicilan"
                          ? tr("schemeDpMonthly")
                          : tr("billTypeFull")}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 pt-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">
                        {tr("paymentStage")}
                      </dt>
                      <dd className="font-semibold text-blue-600 dark:text-blue-400 text-right">
                        {labelTahap}
                      </dd>
                    </div>
                  </dl>
                </section>

                {/* Bagian 2: Rincian Faktur */}
                <section className="p-5 sm:p-6">
                  <h2 className="font-display text-base font-semibold text-slate-950 dark:text-slate-50">
                    {tr("invoiceTitle")}
                  </h2>

                  <dl className="mt-4 space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-400">
                      <dt>{tr("totalClassFee")}</dt>
                      <dd className="font-medium tabular-nums text-slate-900 dark:text-slate-100">
                        {rupiah(totalBiayaKelas)}
                      </dd>
                    </div>

                    {totalDibayar > 0 ? (
                      <div className="flex items-center justify-between gap-4 text-emerald-700 dark:text-emerald-300">
                        <dt>{tr("previouslyPaid")}</dt>
                        <dd className="font-medium tabular-nums">
                          - {rupiah(totalDibayar)}
                        </dd>
                      </div>
                    ) : null}

                    <div className="flex items-baseline justify-between gap-4 border-t border-slate-100 dark:border-slate-800/80 pt-3.5 text-slate-950 dark:text-slate-50">
                      <dt className="font-semibold">
                        {tr("currentBillAmount")}
                      </dt>
                      <dd className="text-base font-bold tabular-nums text-blue-600 dark:text-blue-400">
                        {rupiah(nominalSaatIni)}
                      </dd>
                    </div>

                    {sisaSetelahBayar > 0 ? (
                      <div className="flex items-center justify-between gap-4 border-t border-dashed border-slate-200 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400">
                        <dt>{tr("remainingNextBill")}</dt>
                        <dd className="tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                          {rupiah(sisaSetelahBayar)}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </section>
              </div>
            </div>

            {/* Kolom Kanan: Panel Pembayaran Sticky */}
            <div className="lg:col-span-5 lg:sticky lg:top-8 space-y-3">
              <SnapCashier
                pendaftaranId={pid}
                pembayaranId={nextBill.id}
                nominal={nominalSaatIni}
                tipe={nextBill.tipe}
                cicilanKe={nextBill.cicilanKe}
                jatuhTempo={nextBill.jatuhTempo}
                batasWaktuTimeoutIso={batasWaktuIso}
                clientKey={midtransClientKey()}
                snapScriptUrl={snapScriptUrl()}
                midtransReady={midtransConfigured()}
                finishUrl={finishUrl}
              />

              {waBillingLink ? (
                <a
                  href={waBillingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full min-h-11 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {tr("sendBillWhatsapp")}
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TAMPILAN 2: DETAIL PENDAFTARAN (TERDAFTAR / TERTUNGGAK / DIBATALKAN)
  // =========================================================================
  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 pb-20 pt-6 sm:pt-10 transition-colors duration-200">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* Header Halaman Bersih (Tanpa Pill/Badge di Samping H1) */}
        <header className="mb-8 border-b border-slate-200/80 dark:border-slate-800 pb-6">
          <Link
            href="/home"
            className="inline-flex min-h-11 sm:min-h-9 items-center text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors hover:text-blue-600 dark:hover:text-blue-400"
          >
            ← {tr("backToDashboard")}
          </Link>

          <div className="mt-3">
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50 sm:text-3xl text-balance">
              {mapelNama}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {a.nama}
              {labelKelas ? ` · ${labelKelas}` : ""}
              {periodeNama ? ` · ${periodeNama}` : ""}
            </p>
            {k && k.kuotaTerisi < k.kuotaMinimum ? (
              <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300 tabular-nums">
                {tr("waitingMinQuota", {
                  filled: k.kuotaTerisi,
                  minimum: k.kuotaMinimum,
                })}
              </p>
            ) : null}
          </div>
        </header>

        {/* Banner Sukses & Tiket Kelas Digital */}
        {status === "terdaftar" && k ? (
          <div className="space-y-6">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-4 sm:p-5">
              <CheckCircle2
                className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-emerald-950 dark:text-emerald-200">
                  {tr("enrollSuccessTitle")}
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-emerald-900/85 dark:text-emerald-300/85">
                  {tr("enrollSuccessDesc", { name: a.nama })}
                </p>
              </div>
            </div>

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
          </div>
        ) : null}

        {/* Status Tertunggak */}
        {status === "tertunggak" ? (
          <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="mt-0.5 size-5 shrink-0 text-rose-600 dark:text-rose-400"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-base font-semibold text-rose-950 dark:text-rose-200">
                    {tr("overdueBillTitle")}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-rose-900/85 dark:text-rose-300/85 max-w-xl">
                    {tr("overdueBillDesc")}
                  </p>
                </div>
              </div>

              {nextBill ? (
                <div className="shrink-0 w-full sm:w-auto">
                  <ButtonLink
                    href={`/enrollments/${pid}?pay=1`}
                    className="w-full sm:w-auto min-h-11 px-5 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-lg"
                  >
                    {tr("payOverdueAmount", {
                      amount: rupiah(Number(nextBill.jumlah)),
                    })}
                  </ButtonLink>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Status Dibatalkan */}
        {status.startsWith("dibatalkan") ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 max-w-lg">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {tr("enrollmentInactive")}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {alasanBatal}
            </p>
            <div className="mt-5">
              <ButtonLink
                href="/classes"
                variant="default"
                className="min-h-11 px-5 text-xs font-semibold"
              >
                {tr("exploreOtherClasses")}
              </ButtonLink>
            </div>
          </div>
        ) : null}

        {/* Tagihan Berikutnya (Cicilan Lanjutan Saat Terdaftar) */}
        {nextBill && aktif && status !== "menunggu_pembayaran" ? (
          <section className="mt-8">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 pb-3">
              {tr("upcomingBills")}
            </h2>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    {labelTagihan(nextBill)}
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {rupiah(Number(nextBill.jumlah))}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {tr("billDueOn")}{" "}
                    <strong className="font-semibold text-slate-700 dark:text-slate-300">
                      {nextBill.jatuhTempo
                        ? tanggal(nextBill.jatuhTempo)
                        : tr("dueAccordingSchedule")}
                    </strong>
                  </p>
                </div>

                <div className="shrink-0 w-full sm:w-auto">
                  <ButtonLink
                    href={`/enrollments/${p.id}?pay=1`}
                    size="lg"
                    className="w-full sm:w-auto min-h-11 px-5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg"
                  >
                    {tr("payInstallmentAmount", {
                      amount: rupiah(Number(nextBill.jumlah)),
                    })}
                  </ButtonLink>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {/* Riwayat Transaksi & Kuitansi Resmi */}
        {riwayat.length > 0 ? (
          <section className="mt-8">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 pb-3">
              {tr("paymentReceiptHistory")}
            </h2>
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {riwayat.map((b) => (
                  <li
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-4 sm:px-6"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {labelTagihan(b)}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {b.dibayarPada
                          ? tr("paidOnLabel", { date: tanggal(b.dibayarPada) })
                          : b.jatuhTempo
                            ? `${tr("billDueOn")} ${tanggal(b.jatuhTempo)}`
                            : tr("paymentRecorded")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {rupiah(Number(b.jumlah))}
                      </span>
                      <Badge tone={b.status === "berhasil" ? "emerald" : "red"}>
                        {b.status === "berhasil" ? tr("text148") : tr("text150")}
                      </Badge>
                      {b.status === "berhasil" ? (
                        <Link
                          href={`/enrollments/${p.id}/receipt/${b.id}`}
                          className="inline-flex min-h-11 sm:min-h-8 items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors hover:border-blue-300 dark:hover:border-blue-500/40 hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          {tr("receiptLinkLabel")}
                        </Link>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
