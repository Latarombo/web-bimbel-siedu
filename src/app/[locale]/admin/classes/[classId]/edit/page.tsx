import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { redirect, getPathname } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { collect } from "@/lib/collect";
import { Badge } from "@/components/ui/badge";
import { PageShell, PageHeader, Panel } from "@/components/admin/ui";
import {
  parseJudulDeskripsiList,
  parseTargetPembelajaran,
} from "@/lib/kelas-konten";
import KelasForm from "@/components/admin/kelas-form";

export const dynamic = "force-dynamic";

export default async function AdminClassesEdit({ params }: { params: Promise<{ classId: string }> }) {
  const locale = await getLocale();
  const t = await getTranslations("admin");
  const labelKelas = (value: string) => t.has(`labelKelas_${value}`) ? t(`labelKelas_${value}`) : value.replaceAll("_", " ");
  const session = await auth();
  if (!session?.user) return redirect({ href: { pathname: "/login", query: { next: getPathname({ href: "/admin/classes", locale }) } }, locale });
  const { classId } = await params;
  const kelasId = Number(classId);
  if (!Number.isInteger(kelasId)) notFound();

  const [kelasSemua, guru, periode, jadwal] = await Promise.all([
    collect(db.orm.public.Kelas.where((k) => k.id.eq(kelasId)).all()),
    collect(db.orm.public.User.where((u) => u.role.eq("guru")).all()),
    collect(db.orm.public.PeriodePendaftaran.all()),
    collect(db.orm.public.JadwalItem.where((j) => j.kelasId.eq(kelasId)).all()),
  ]);
  const kelas = kelasSemua[0];
  if (!kelas) notFound();
  const mapelNama = kelas.nama || kelas.mapel || t("text11");
  const terisi = kelas.kuotaTerisi;

  return (
    <PageShell>
      <PageHeader
        title={t("editName", { name: mapelNama })}
        desc={t("text77")}
        meta={t("seatsFilled", { filled: terisi, total: kelas.kuotaMaksimum })}
      />

      <div className="mt-3 flex items-center gap-2">
        <Badge tone={kelas.status === "aktif" ? "emerald" : "slate"}>{labelKelas(kelas.status)}</Badge>
        <span className="text-xs text-slate-500 dark:text-slate-400">{t("classLevelDetail", { level: kelas.jenjang, id: kelas.id })}</span>
      </div>

      <Panel className="mt-5 p-6 sm:p-8">
        <KelasForm
          kelasId={kelas.id}
          guruOptions={guru.map((g) => ({ id: g.id, nama: g.name })).sort((a, b) => a.nama.localeCompare(b.nama))}
          periodeOptions={periode.map((p) => ({ id: p.id, nama: p.nama, status: p.status }))}
          defaults={{
            nama: kelas.nama,
            mapel: kelas.mapel,
            guruId: kelas.guruId,
            periodeId: kelas.periodeId,
            jenjang: kelas.jenjang,
            tingkat: ((kelas as unknown as { tingkat?: string | null }).tingkat) ?? "",
            deskripsi: kelas.deskripsi ?? "",
            kuotaMaksimum: kelas.kuotaMaksimum,
            kuotaMinimum: kelas.kuotaMinimum,
            biayaPeriode: String(kelas.biayaPeriode),
            biayaDp: kelas.biayaDp ? String(kelas.biayaDp) : "",
            tenorMaksimum: kelas.tenorMaksimum ? String(kelas.tenorMaksimum) : "",
            status: kelas.status,
            lokasiNama: kelas.lokasiNama ?? "",
            lokasiAlamat: kelas.lokasiAlamat ?? "",
            lokasiLat: kelas.lokasiLat !== null && kelas.lokasiLat !== undefined ? String(kelas.lokasiLat) : "",
            lokasiLng: kelas.lokasiLng !== null && kelas.lokasiLng !== undefined ? String(kelas.lokasiLng) : "",
            lokasiMapsUrl: kelas.lokasiMapsUrl ?? "",
            targetPembelajaran: parseTargetPembelajaran(kelas.targetPembelajaran) ?? undefined,
            fasilitas: parseJudulDeskripsiList(kelas.fasilitas) ?? undefined,
            ketentuan: parseJudulDeskripsiList(kelas.ketentuan) ?? undefined,
          }}
          defaultJadwal={jadwal
            .sort((a, b) => a.hari.localeCompare(b.hari) || a.jamMulai.localeCompare(b.jamMulai))
            .map((j) => ({ hari: j.hari, jamMulai: j.jamMulai.slice(0, 5), jamSelesai: j.jamSelesai.slice(0, 5), tempat: j.tempat ?? "" }))}
        />
      </Panel>

      <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
        <Link href="/admin/classes" className="font-semibold text-blue-700 dark:text-blue-400 hover:underline">{t("text75")} </Link>
      </p>
    </PageShell>
  );
}
