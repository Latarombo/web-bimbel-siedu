import type { CSSProperties } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BookOpen, Calculator, Check } from "lucide-react";
import { rupiah } from "@/lib/format/format";
import { hitungStatusKuota, type JenjangKatalog, type KelasKatalog } from "@/lib/kelas";

/**
 * Kartu katalog /classes
 * Blok atas berwarna dengan judul dan deskripsi.
 * Daftar manfaat bercentang hijau, pemisah putus-putus, dan tombol CTA.
 */
/*
 * Aksen dipilih agar teks badge/tingkat di atas blok pastel mencapai
 * WCAG AA 4.5:1 (semula #db4d84/#2563eb/#128a52/#c07803 = 3.1–4.3:1).
 * Warna blok pastel TIDAK diubah, hanya aksen teksnya digelapkan.
 */
const TEMA: Record<JenjangKatalog, { blok: string; aksen: string }> = {
  TK: { blok: "#fde7f0", aksen: "#b82a63" }, // 5.03:1 di #fde7f0
  SD: { blok: "#e1ecfd", aksen: "#1d4ed8" }, // 5.62:1 di #e1ecfd
  SMP: { blok: "#ddf3e7", aksen: "#0f7a48" }, // 4.63:1 di #ddf3e7
  SMA: { blok: "#fdf0d4", aksen: "#945700" }, // 5.13:1 di #fdf0d4
};

const ORANYE = "#c2410c"; // CTA orange-700: putih 5.18:1 (semula #f26d0f = 3.01:1)

function daftarFitur(k: KelasKatalog, tr: (key: string, values?: Record<string, string | number>) => string): string[] {
  const { sisa, maksimum } = hitungStatusKuota(k.kuota);
  const kursiLabel = tr("cardAvailableSeats", { available: sisa, total: maksimum });

  const skema =
    k.biayaDp !== null
      ? tr("cardDown", {
          amount: rupiah(k.biayaDp),
          installments: k.tenorMaksimum ? tr("cardInstallments", { count: Math.max(0, k.tenorMaksimum - 1) }) : "",
        })
      : tr("cardFullPayment");

  return [
    tr("schedule", { value: k.jadwal }),
    tr("teacher", { value: k.guru }),
    tr("term", { value: k.periode }),
    kursiLabel,
    skema,
  ];
}

export async function KelasCardView({ k }: { k: KelasKatalog }) {
  const tr = await getTranslations("public");
  const t = TEMA[k.jenjang];
  const { penuh, hampirPenuh: hampir } = hitungStatusKuota(k.kuota);

  return (
    <Link
      href={`/classes/${k.id}`}
      className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition-shadow hover:shadow-md"
    >
      {/* Blok atas berwarna */}
      <div
        className="kelas-blok relative overflow-hidden p-5"
        style={{ "--blok": t.blok, "--aksen": t.aksen } as CSSProperties}
      >
        <BookOpen
          aria-hidden
          className="kelas-aksen pointer-events-none absolute -right-3 -top-3 size-24 opacity-25 transition-transform duration-300 group-hover:scale-105"
          strokeWidth={1.75}
        />
        <Calculator
          aria-hidden
          className="kelas-aksen pointer-events-none absolute bottom-1 right-12 size-14 opacity-20 transition-transform duration-300 group-hover:scale-105"
          strokeWidth={1.75}
        />

        {/* Judul mapel + jenjang sebagai teks biasa */}
        <div className="relative">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[19px] font-extrabold leading-tight text-[#16213a] dark:text-slate-100">{k.mapel}</h3>
            <div className="flex shrink-0 flex-col items-end gap-1 text-right">
              <span className="text-xs font-bold text-[#16213a] dark:text-slate-100">{tr("cardLevel", { level: k.jenjang })}</span>
              {penuh ? (
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{tr("text188")}</span>
              ) : hampir ? (
                <span className="kelas-aksen text-xs font-bold">{tr("text189")}</span>
              ) : null}
            </div>
          </div>
          {k.tingkat ? (
            <p className="kelas-aksen mt-1 text-xs font-semibold">{k.tingkat}</p>
          ) : null}
        </div>

        <p className="relative mt-2 text-[13px] leading-snug text-[#5b6472] dark:text-slate-300">
          {k.mapelDeskripsi?.trim() || `${k.guru} - ${k.periode}`}
        </p>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <ul className="space-y-3 pb-5">
          {daftarFitur(k, tr).map((f) => (
            <li key={f} className="flex items-start gap-2.5 text-sm leading-relaxed text-gray-700 dark:text-slate-300">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-emerald-500 text-white shadow-2xs" aria-hidden="true">
                <Check className="size-3.5 text-white" strokeWidth={3} />
              </span>
              <span>{f}</span>
            </li>
          ))}
        </ul>

        <div className="mt-auto border-t border-dashed border-gray-300 dark:border-slate-700 pt-4">
          <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{tr("text190")}</p>
          <p className="mt-0.5 text-xl font-extrabold leading-none text-[#e11d48]">
            {rupiah(k.biayaPeriode)}
            <span className="ml-1 text-xs font-semibold text-gray-500 dark:text-slate-400">{tr("text191")}</span>
          </p>
          <span
            className={`mt-4 flex min-h-12 w-full items-center justify-center rounded-lg py-3 text-sm font-bold transition-[filter] group-hover:brightness-95 ${penuh ? "text-slate-700 dark:text-slate-300" : "text-white"}`}
            style={{ backgroundColor: penuh ? "#e5e7eb" : ORANYE }}
          >
            {penuh ? tr("text192") : tr("text193")}
          </span>
        </div>
      </div>
    </Link>
  );
}

export async function KelasGrid({ items, resetHref }: { items: KelasKatalog[]; resetHref?: string }) {
 const tr = await getTranslations("public");
  if (items.length === 0)
    return (
      <div className="flex flex-col items-center justify-center py-10 px-4 text-center border border-dashed border-border rounded-2xl bg-white/40 dark:bg-slate-900/40">
        <p className="text-sm font-medium text-muted">{tr("text194")}</p>
        {resetHref ? (
          <Link
            href={resetHref}
            className="mt-3.5 inline-flex items-center justify-center rounded-lg border border-border bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-brand hover:border-brand hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors shadow-2xs"
          >
            <span>{tr("resetFilter")}</span>
          </Link>
        ) : null}
      </div>
    );
  return (
    <div className="grid grid-cols-1 items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((k) => (
        <KelasCardView key={k.id} k={k} />
      ))}
    </div>
  );
}
