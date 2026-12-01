import Link from "next/link";
import "./globals.css";
import NotFoundIllustration from "@/components/common/not-found-illustration";

/**
 * Root fallback Not Found untuk request di luar jangkauan matcher proxy/next-intl.
 * Karena berada di luar app/[locale], komponen ini harus menyertakan tag <html> dan <body>.
 */
export default function RootNotFound() {
  return (
    <html lang="id">
      <body className="flex min-h-screen flex-col items-center justify-center bg-background p-4 font-sans text-center text-foreground antialiased">
        <div className="mx-auto flex w-full max-w-lg flex-col items-center">
          {/* 404 Illustration */}
          <div className="mb-6 w-full max-w-[360px] sm:max-w-[460px] text-foreground">
            <NotFoundIllustration className="h-auto w-full" />
          </div>

          <h1 className="mb-3 text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Halaman Tidak Ditemukan
          </h1>
          <p className="mb-8 max-w-md text-pretty text-sm leading-relaxed text-body sm:text-base">
            Halaman yang Anda tuju tidak tersedia atau tautan salah.
          </p>
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-brand px-6 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-strong"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </body>
    </html>
  );
}
