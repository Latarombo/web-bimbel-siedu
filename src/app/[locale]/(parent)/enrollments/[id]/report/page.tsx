import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { redirect, Link } from "@/i18n/navigation";
import { getRaporDetail } from "@/lib/rapor";
import { ParentReportView } from "@/components/parent/reports/parent-report-view";
import { ArrowLeft, Clock } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ParentReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const tr = await getTranslations("parent");
  const locale = await getLocale();

  if (!session?.user) {
    return redirect({ href: "/login", locale });
  }

  const { id } = await params;
  const pendaftaranId = Number(id);
  if (!Number.isInteger(pendaftaranId) || pendaftaranId <= 0) {
    notFound();
  }

  const ortuId = Number(session.user.id);
  const rapor = await getRaporDetail(pendaftaranId, { forParentId: ortuId });

  if (!rapor) {
    notFound();
  }

  // Jika kelas belum dimulai (menunggu kuota minimum) atau rapor belum diterbitkan resmi oleh guru
  if (rapor.kelasBelumMulai || !rapor.isDiterbitkan) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <div className="size-12 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Clock className="size-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              {tr("reportNotPublished")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
              {rapor.kelasBelumMulai
                ? tr("waitingMinQuota", {
                    filled: rapor.kuotaTerisi,
                    minimum: rapor.kuotaMinimum,
                  })
                : tr("reportNotPublishedDesc", { subject: rapor.namaMapel })}
            </p>
          </div>
          <div className="pt-2">
            <Link
              href={`/enrollments/${pendaftaranId}`}
              className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
            >
              <ArrowLeft className="size-3.5" />
              <span>{tr("backToEnrollmentAria")}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <ParentReportView rapor={rapor} locale={locale} />;
}
