import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link, redirect, getPathname } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { collect } from "@/lib/collect";
import { rupiah } from "@/lib/format/format";
import { formatPhoneDisplay } from "@/lib/format/phone";
import { ringkasanRuanganJadwal } from "@/lib/format/ruangan";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, type StatusPendaftaran } from "@/components/common/status-badge";
import { PageShell, PageHeader, Panel, PanelHead } from "@/components/admin/ui";
import { ManualPaymentDialog } from "@/components/admin/manual-payment-dialog";
import {
  CancelEnrollmentButton,
  CancelPaymentButton,
} from "@/components/admin/cancel-reason-modal";

export const dynamic = "force-dynamic";

export default async function AdminEnrollmentDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const pendaftaranId = Number(id);
  if (!pendaftaranId || Number.isNaN(pendaftaranId)) notFound();

  const locale = await getLocale();
  const t = await getTranslations("admin");
  const tf = await getTranslations("adminForms");
  const session = await auth();
  if (!session?.user) {
    return redirect({
      href: { pathname: "/login", query: { next: getPathname({ href: `/admin/enrollments/${pendaftaranId}`, locale }) } },
      locale,
    });
  }
  if (session.user.role !== "admin") {
    return redirect({ href: session.user.role === "guru" ? "/teacher/dashboard" : "/home", locale });
  }

  const [pendaftaran] = await collect(
    db.orm.public.Pendaftaran.where({ id: pendaftaranId }).all()
  );
  if (!pendaftaran) notFound();

  const [anak, kelas, pembayaran] = await Promise.all([
    collect(db.orm.public.Anak.where({ id: pendaftaran.anakId }).all()).then((res) => res[0]),
    collect(db.orm.public.Kelas.where({ id: pendaftaran.kelasId }).all()).then((res) => res[0]),
    collect(db.orm.public.Pembayaran.where({ pendaftaranId }).all()),
  ]);
  // Periode pendaftaran diturunkan dari kelas.
  const periode = kelas
    ? await collect(
        db.orm.public.PeriodePendaftaran.where({ id: kelas.periodeId }).all(),
      ).then((res) => res[0])
    : undefined;

  if (!anak || !kelas) notFound();

  const [wali, guru, jadwal] = await Promise.all([
    collect(db.orm.public.User.where({ id: anak.orangTuaId }).all()).then((res) => res[0]),
    collect(db.orm.public.User.where({ id: kelas.guruId }).all()).then((res) => res[0]),
    collect(db.orm.public.JadwalItem.where({ kelasId: kelas.id }).all()),
  ]);

  const fmtTanggal = (iso?: string | null) => {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString(locale === "en" ? "en-GB" : "id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    });
  };

  const fmtWaktu = (iso?: string | null) => {
    if (!iso) return "—";
    return new Date(iso).toLocaleString(locale === "en" ? "en-GB" : "id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    });
  };

  const totalBiaya = Number(kelas.biayaPeriode);
  const pembayaranBerhasil = pembayaran.filter((b) => b.status === "berhasil");
  const totalDibayar = pembayaranBerhasil.reduce((acc, b) => acc + Number(b.jumlah), 0);
  const sisaTagihan = Math.max(0, totalBiaya - totalDibayar);

  const urutPembayaran = pembayaran.toSorted((a, b) => {
    const aOrder = a.cicilanKe ?? (a.tipe === "dp" ? 0 : 99);
    const bOrder = b.cicilanKe ?? (b.tipe === "dp" ? 0 : 99);
    return aOrder - bOrder;
  });

  const labelMetode = (value: string) =>
    t.has(`labelMetode_${value}`) ? t(`labelMetode_${value}`) : value.replaceAll("_", " ");
  const labelStatus = (value: string) =>
    value === "berhasil"
      ? t("text19")
      : value === "pending"
        ? t("text20")
        : value === "gagal"
          ? t("text21")
          : value;

  return (
    <PageShell wide>
      <PageHeader
        title={t("enrollmentDetailTitle", { id: pendaftaran.id })}
        desc={t("enrollmentDetailDesc", {
          anak: anak.nama,
          kelas: kelas.nama || kelas.mapel,
          level: kelas.jenjang,
        })}
        backHref="/admin/enrollments"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge status={pendaftaran.status as StatusPendaftaran} />
          {pendaftaran.status !== "dibatalkan" ? (
            <CancelEnrollmentButton
              pendaftaranId={pendaftaran.id}
              anakNama={anak.nama}
              kelasNama={kelas.nama || kelas.mapel}
            />
          ) : null}
        </div>
      </PageHeader>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Kolom Kiri: Profil Siswa & Orang Tua */}
        <div className="space-y-6">
          <Panel className="p-5">
            <PanelHead title={t("studentProfileTitle")} sub={t("studentProfileSub")} />
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{tf("common.fullName")}</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100">{anak.nama}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("birthDate")}</dt>
                <dd className="tabular-nums text-slate-800 dark:text-slate-200">{fmtTanggal(anak.tanggalLahir)}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("levelAtEnrollment")}</dt>
                <dd className="font-medium text-slate-800 dark:text-slate-200 uppercase">{pendaftaran.jenjangSaatDaftar}</dd>
              </div>
              {anak.tingkat ? (
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("schoolGrade")}</dt>
                  <dd className="text-slate-800 dark:text-slate-200">{anak.tingkat}</dd>
                </div>
              ) : null}
            </dl>
          </Panel>

          <Panel className="p-5">
            <PanelHead title={t("guardianTitle")} sub={t("guardianSub")} />
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("parentGuardian")}</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100">{wali?.name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("accountEmail")}</dt>
                <dd className="text-slate-800 dark:text-slate-200">{wali?.email ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("phoneWhatsapp")}</dt>
                <dd className="tabular-nums text-slate-800 dark:text-slate-200">{formatPhoneDisplay(wali?.nomorTelepon)}</dd>
              </div>
              {wali?.alamat ? (
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("homeAddress")}</dt>
                  <dd className="text-slate-800 dark:text-slate-200">{wali.alamat}</dd>
                </div>
              ) : null}
            </dl>
          </Panel>
        </div>

        {/* Kolom Tengah & Kanan: Rincian Kelas & Tagihan Pembayaran */}
        <div className="space-y-6 lg:col-span-2">
          <Panel className="p-5">
            <PanelHead title={t("classScheduleTitle")} sub={t("classScheduleSub")} />
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{tf("kelas.subject")}</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100">
                  <Link href={`/admin/classes/${kelas.id}`} className="text-blue-700 dark:text-blue-400 hover:underline">
                    {kelas.nama || kelas.mapel}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{tf("kelas.teacher")}</dt>
                <dd className="text-slate-800 dark:text-slate-200">{guru?.name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("academicPeriod")}</dt>
                <dd className="text-slate-800 dark:text-slate-200">{periode?.nama ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{tf("kelas.room")}</dt>
                <dd className="text-slate-800 dark:text-slate-200">{ringkasanRuanganJadwal(jadwal, locale) ?? t("onlineMainRoom")}</dd>
              </div>
            </div>

            {jadwal.length > 0 ? (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">{t("sessionSchedule")}</dt>
                <div className="flex flex-wrap gap-2">
                  {jadwal.map((j) => (
                    <span
                      key={j.id}
                      className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      {j.hari}, {j.jamMulai} - {j.jamSelesai}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </Panel>

          {/* Rincian Tagihan & Termin Pembayaran */}
          <Panel className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <PanelHead title={t("paymentDetailTitle")} sub={t("paymentDetailSub")} />
              <div className="text-right">
                <span className="text-xs text-slate-500 dark:text-slate-400">{t("totalClassFee")}</span>
                <p className="font-display text-lg font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                  {rupiah(totalBiaya)}
                </p>
              </div>
            </div>

            {/* Metrik Ringkas Tagihan */}
            <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-100 dark:border-slate-800 py-3 text-center">
              <div>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{t("colPaymentMethod")}</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm capitalize">
                  {labelMetode(pendaftaran.metodeBayar)}
                  {pendaftaran.tenorBulan ? ` (${pendaftaran.tenorBulan}x)` : ""}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{t("paidAmount")}</span>
                <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 text-sm">
                  {rupiah(totalDibayar)}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{t("remainingAmount")}</span>
                <span className={`font-semibold tabular-nums text-sm ${sisaTagihan > 0 ? "text-amber-700 dark:text-amber-400" : "text-slate-600 dark:text-slate-400"}`}>
                  {rupiah(sisaTagihan)}
                </span>
              </div>
            </div>

            {/* Tabel Termin */}
            <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-blue-200 dark:border-blue-900 bg-blue-100 dark:bg-blue-950 text-xs font-semibold text-blue-900 dark:text-blue-100">
                    <th className="px-3 py-2.5">{t("colTerm")}</th>
                    <th className="px-3 py-2.5 text-right">{t("colAmount")}</th>
                    <th className="px-3 py-2.5 text-center">{t("text32")}</th>
                    <th className="px-3 py-2.5">{t("colDueDate")}</th>
                    <th className="px-3 py-2.5">{t("colPaidOn")}</th>
                    <th className="px-3 py-2.5">{t("colReference")}</th>
                    <th className="px-3 py-2.5 text-right">{t("text61")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {urutPembayaran.map((p) => {
                    const labelTermin =
                      p.tipe === "dp"
                        ? t("paymentTypeDp")
                        : p.tipe === "cicilan"
                          ? t("paymentTypeInstallment", { number: p.cicilanKe ?? 0 })
                          : t("paymentTypeLunas");
                    const isSuccess = p.status === "berhasil";
                    const isPending = p.status === "pending";

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-3 font-medium text-slate-900 dark:text-slate-100">{labelTermin}</td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {rupiah(Number(p.jumlah))}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <Badge tone={isSuccess ? "emerald" : isPending ? "amber" : "red"}>
                            {labelStatus(p.status)}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 tabular-nums text-slate-600 dark:text-slate-400">
                          {fmtTanggal(p.jatuhTempo)}
                        </td>
                        <td className="px-3 py-3 tabular-nums text-slate-600 dark:text-slate-400">
                          {p.dibayarPada ? fmtWaktu(p.dibayarPada) : "—"}
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {p.referensiGateway || "—"}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {isPending ? (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {pendaftaran.status !== "dibatalkan" ? (
                                <ManualPaymentDialog
                                  pembayaranId={p.id}
                                  nominal={Number(p.jumlah)}
                                  cicilanKe={p.cicilanKe}
                                  tipe={p.tipe}
                                />
                              ) : null}
                              <CancelPaymentButton
                                pembayaranId={p.id}
                                labelTermin={labelTermin}
                                nominal={Number(p.jumlah)}
                                status="pending"
                              />
                            </div>
                          ) : isSuccess ? (
                            <CancelPaymentButton
                              pembayaranId={p.id}
                              labelTermin={labelTermin}
                              nominal={Number(p.jumlah)}
                              status="berhasil"
                            />
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </PageShell>
  );
}
