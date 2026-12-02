import { getTranslations, getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { collect } from "@/lib/collect";
import { Card, CardPad } from "@/components/ui/card";
import { ParentChildFilter } from "@/components/parent/parent-child-filter";
import { kelasMemenuhiKuota } from "@/lib/kelas-kuota";

export const dynamic = "force-dynamic";

export default async function ParentAssessmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ anakId?: string }>;
}) {
  const tr = await getTranslations("parent");
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) {
    return redirect({ href: "/login?next=/assessments", locale });
  }
  const ortuId = Number(session.user.id);
  const { anakId: anakIdParam } = await searchParams;
  const parsedAnakId = anakIdParam ? Number(anakIdParam) : null;
  const anakTerpilihId =
    parsedAnakId && Number.isInteger(parsedAnakId) && parsedAnakId > 0
      ? parsedAnakId
      : null;

  const [anak, pendaftaran] = await Promise.all([
    collect(db.orm.public.Anak.where((a) => a.orangTuaId.eq(ortuId)).all()),
    collect(
      db.orm.public.Pendaftaran.include("kelas", (b) =>
        b.select(
          "id",
          "nama",
          "mapel",
          "kuotaTerisi",
          "kuotaMinimum",
          "status",
        ),
      ).all(),
    ),
  ]);

  const anakIds = new Set(anak.map((a) => a.id));
  const namaAnak = new Map(anak.map((a) => [a.id, a.nama]));

  const pendaftaranAktifSemua = pendaftaran.filter(
    (p) =>
      anakIds.has(p.anakId) &&
      ["menunggu_pembayaran", "terdaftar", "tertunggak"].includes(p.status),
  );
  const milikSaya = anakTerpilihId
    ? pendaftaranAktifSemua.filter((p) => p.anakId === anakTerpilihId)
    : pendaftaranAktifSemua;

  const pendaftaranIds = milikSaya.map((p) => p.id);
  const milikSayaIds = new Set(pendaftaranIds);
  const pendaftaranMap = new Map(milikSaya.map((p) => [p.id, p]));

  const [penilaianTerbit, semuaHasilPenilaian] = pendaftaranIds.length
    ? await Promise.all([
        collect(db.orm.public.Penilaian.where((p) => p.draf.eq(false)).all()),
        collect(
          db.orm.public.HasilPenilaian.where((h) =>
            h.pendaftaranId.in(pendaftaranIds),
          ).all(),
        ),
      ])
    : [[], []];

  const penilaianById = new Map(penilaianTerbit.map((p) => [p.id, p]));

  const hasilFiltered = semuaHasilPenilaian.filter((h) => {
    if (!milikSayaIds.has(h.pendaftaranId) || !penilaianById.has(h.penilaianId)) {
      return false;
    }
    const pend = pendaftaranMap.get(h.pendaftaranId);
    return Boolean(pend && kelasMemenuhiKuota(pend.kelas));
  });

  const sesiIds = [
    ...new Set(
      hasilFiltered
        .map((h) => penilaianById.get(h.penilaianId)?.sesiPertemuanId)
        .filter((id): id is number => typeof id === "number"),
    ),
  ];

  const sesiPertemuanList =
    sesiIds.length > 0
      ? await collect(
          db.orm.public.SesiPertemuan.where((s) => s.id.in(sesiIds)).all(),
        )
      : [];
  const sesiById = new Map(sesiPertemuanList.map((s) => [s.id, s]));

  const hasilMilikSaya = hasilFiltered
    .map((h) => {
      const pen = penilaianById.get(h.penilaianId)!;
      const pend = pendaftaranMap.get(h.pendaftaranId)!;
      const sesi = pen.sesiPertemuanId
        ? sesiById.get(pen.sesiPertemuanId)
        : null;
      return {
        h,
        pen,
        sesi,
        anakNama: namaAnak.get(pend.anakId) ?? tr("text162"),
        mapelNama:
          pend.kelas.mapel ?? tr("classFallback", { id: pend.kelasId }),
      };
    })
    .sort((a, b) => b.pen.tanggal.localeCompare(a.pen.tanggal));

  const dinilaiList = hasilMilikSaya.filter(
    ({ h }) => h.statusHasil === "dinilai" && h.nilai != null,
  );
  const rataNilai =
    dinilaiList.length > 0
      ? Math.round(
          (dinilaiList.reduce((acc, { h }) => acc + Number(h.nilai), 0) /
            dinilaiList.length) *
            10,
        ) / 10
      : null;

  const dateLocale = locale === "en" ? "en-GB" : "id-ID";

  return (
    <div className="min-h-full bg-white dark:bg-slate-950 pb-16 transition-colors duration-200">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-6">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {tr("assessmentsHeroTitle")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              {tr("assessmentsHeroDesc")}
            </p>
          </div>

          <dl className="flex flex-wrap items-center gap-6 shrink-0">
            <div>
              <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {tr("assessmentsStatTotal")}
              </dt>
              <dd className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {hasilMilikSaya.length}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {tr("assessmentsStatGraded")}
              </dt>
              <dd className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {dinilaiList.length}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {tr("assessmentsStatAverage")}
              </dt>
              <dd className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {rataNilai !== null ? rataNilai : "—"}
              </dd>
            </div>
          </dl>
        </header>

        {anak.length > 1 ? (
          <div className="flex items-center justify-end">
            <ParentChildFilter
              anakList={anak}
              selectedAnakId={anakTerpilihId}
              basePath="/assessments"
              align="end"
            />
          </div>
        ) : null}

        {hasilMilikSaya.length === 0 ? (
          <Card className="mt-4 border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
            <CardPad className="py-14 text-center">
              <p className="text-base font-bold text-slate-800 dark:text-slate-200">
                {tr("classAssessmentsTitle")}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs sm:text-sm text-muted leading-relaxed">
                {tr("saNoAssessments")}
              </p>
            </CardPad>
          </Card>
        ) : (
          <ul className="grid gap-3.5">
            {hasilMilikSaya.map(({ h, pen, anakNama, mapelNama, sesi }) => {
              const statusLabel =
                h.statusHasil === "dinilai"
                  ? String(h.nilai)
                  : h.statusHasil === "tidak_ikut"
                    ? tr("notParticipated")
                    : tr("notGraded");

              return (
                <li key={h.id}>
                  <Card className="hover:shadow-xs transition-shadow">
                    <CardPad className="py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                            {pen.nama}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-blue-700 dark:text-blue-300">
                              {mapelNama}
                            </span>
                            <span>•</span>
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {anakNama}
                            </span>
                            <span>•</span>
                            <span className="tabular-nums">
                              {new Date(
                                `${pen.tanggal}T00:00:00+07:00`,
                              ).toLocaleDateString(dateLocale, {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                                timeZone: "Asia/Jakarta",
                              })}
                            </span>
                            {sesi ? (
                              <>
                                <span>•</span>
                                <span className="font-medium text-slate-600 dark:text-slate-400">
                                  {tr("sessionWord")}:{" "}
                                  {new Date(
                                    `${sesi.tanggalPertemuan}T00:00:00+07:00`,
                                  ).toLocaleDateString(dateLocale, {
                                    day: "numeric",
                                    month: "short",
                                    timeZone: "Asia/Jakarta",
                                  })}
                                </span>
                              </>
                            ) : null}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <span
                            className={`inline-flex rounded-xl px-3 py-1 text-xs font-bold tabular-nums ${
                              h.statusHasil === "dinilai"
                                ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                                : h.statusHasil === "tidak_ikut"
                                  ? "bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30"
                                  : "bg-slate-100 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                      </div>
                      {h.catatan ? (
                        <div className="mt-3 rounded-xl border border-slate-200/70 dark:border-slate-800/70 bg-slate-50 dark:bg-slate-900/40 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300">
                          <span className="font-semibold text-slate-600 dark:text-slate-400 mr-1.5">
                            {tr("teacherNote")}
                          </span>
                          <span className="leading-relaxed">{h.catatan}</span>
                        </div>
                      ) : null}
                    </CardPad>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
