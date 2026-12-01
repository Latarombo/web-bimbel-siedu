import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";

interface WaitingQuotaNoticeProps {
  backHref: string;
  backLabel: string;
  title: string;
  description: string;
  maxWidthClass?: string;
}

export function WaitingQuotaNotice({
  backHref,
  backLabel,
  title,
  description,
  maxWidthClass = "max-w-7xl",
}: WaitingQuotaNoticeProps) {
  return (
    <div className={`${maxWidthClass} mx-auto px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-6`}>
      <Link
        href={backHref}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        <span>{backLabel}</span>
      </Link>

      <div
        role="status"
        className="rounded-lg border border-dashed border-amber-300 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 p-8 sm:p-12 text-center"
      >
        <h1 className="text-base font-bold text-slate-950 dark:text-slate-50">{title}</h1>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          {description}
        </p>
      </div>
    </div>
  );
}
