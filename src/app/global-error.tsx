'use client';

import { useEffect } from "react";
import Link from "next/link";

/**
 * Global Error Boundary untuk menangani crash pada root layout.
 * Komponen ini menggantikan root layout sehingga wajib menyertakan tag <html> dan <body>.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[Siedu Global Error]:", error);
  }, [error]);

  return (
    <html lang="id">
      <body className="flex min-h-screen flex-col items-center justify-center bg-white dark:bg-slate-900 p-4 font-sans text-center text-slate-900 dark:text-slate-100 antialiased">
        <div className="mx-auto flex max-w-md flex-col items-center">
          <span className="mb-3 inline-flex items-center rounded-full bg-rose-50 dark:bg-rose-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
            500 Fatal Error
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Terjadi Kesalahan Sistem
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Aplikasi mengalami kendala kritis saat memuat kerangka utama. Silakan coba muat ulang halaman.
          </p>

          {error.digest ? (
            <div className="mt-4 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 px-3 py-1 text-xs font-mono text-slate-500 dark:text-slate-400">
              ID Pelaporan: #{error.digest}
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-700 cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/40"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
