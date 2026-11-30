import { getTranslations, getLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { ButtonLink } from "@/components/ui/button";
import { redirect } from "@/i18n/navigation";
import { ClearDraft } from "@/components/pendaftaran/clear-draft";
import { dashboardOrangTua } from "@/lib/orang-tua-dashboard";
import { collect } from "@/lib/collect";
import { ChildrenBentoGrid } from "@/components/parent/children/children-bento-grid";
import type { ChildData } from "@/components/parent/children/types";
import { UserPlus, GraduationCap } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ChildrenPage() {
  const tr = await getTranslations("parent");
  const locale = await getLocale();
  const isEn = locale === "en";
  const session = await auth();
  if (!session?.user) {
    return redirect({ href: "/login?next=/children", locale });
  }
  const ortuId = Number(session.user.id);

  // Ambil data orang tua, anak, dan dashboard secara paralel
  const [parent, anakRows, dashboardList] = await Promise.all([
    db.orm.public.User.where({ id: ortuId }).first(),
    collect(db.orm.public.Anak.where((a) => a.orangTuaId.eq(ortuId)).all()),
    dashboardOrangTua(ortuId, isEn ? "en" : "id"),
  ]);

  const dashMap = new Map(dashboardList.map((d) => [d.id, d]));

  // Hitung jumlah pendaftaran aktif per anak untuk status lock
  const anakIds = anakRows.map((a) => a.id);
  const semuaPendaftaran = anakIds.length
    ? await collect(
        db.orm.public.Pendaftaran.where((p) => p.anakId.in(anakIds)).all(),
      )
    : [];

  const aktifMap = new Map<number, number>();
  for (const a of anakRows) {
    aktifMap.set(a.id, 0);
  }
  for (const p of semuaPendaftaran) {
    if (["menunggu_pembayaran", "terdaftar", "tertunggak"].includes(p.status)) {
      aktifMap.set(p.anakId, (aktifMap.get(p.anakId) ?? 0) + 1);
    }
  }

  // Bentuk array data ChildData untuk Bento Card & Quick View Modal
  const childrenList: ChildData[] = anakRows.map((a) => {
    const dash = dashMap.get(a.id);
    const nAktif = aktifMap.get(a.id) ?? 0;
    return {
      id: a.id,
      nama: a.nama,
      tanggalLahir: a.tanggalLahir,
      jenjangTerakhir: a.jenjangTerakhir,
      tingkat: a.tingkat,
      emailNotifikasi: a.email,
      nomorTelepon: a.nomorTelepon,
      jumlahKelasAktif: nAktif,
      isLocked: nAktif > 0,
      kelasAktif: dash?.kelas ?? null,
      jadwal: dash?.jadwal ?? [],
      presensi: dash?.presensi ?? undefined,
      persenHadir: dash?.persenHadir ?? null,
    };
  });

  return (
    <div className="min-h-full bg-white dark:bg-slate-950 pb-20 transition-colors duration-200">
      <ClearDraft storageKey={["siedu_draft_child_info", "siedu_draft_child_edit_*"]} />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            {tr("text006")}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl">
            {tr("text007")}
          </p>
        </header>

        {childrenList.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-12 text-center shadow-xs max-w-2xl mx-auto space-y-5">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
              <GraduationCap className="size-8" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {tr("text009")}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                {isEn
                  ? "Add your children's profiles first to easily enroll them in Siedu tutoring classes and monitor their daily learning progress."
                  : "Daftarkan profil putra-putri Anda terlebih dahulu untuk memudahkan proses pendaftaran kelas bimbingan belajar dan pemantauan belajar harian."}
              </p>
            </div>
            <div className="pt-2">
              <ButtonLink
                href="/children/new"
                className="bg-brand text-white hover:bg-brand-dark font-bold shadow-xs px-5 py-2.5 inline-flex items-center gap-2 rounded-xl transition-all active:scale-[0.98]"
              >
                <UserPlus className="size-4" aria-hidden="true" />
                {tr("text010")}
              </ButtonLink>
            </div>
          </div>
        ) : (
          <ChildrenBentoGrid
            childrenList={childrenList}
            parentPhone={parent?.nomorTelepon ?? ""}
          />
        )}
      </div>
    </div>
  );
}
