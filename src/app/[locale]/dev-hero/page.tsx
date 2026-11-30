import { RocketHeroIllustration } from '@/components/parent/rocket-hero-illustration';

// Halaman preview ilustrasi (bukan rute produk): dipakai untuk memeriksa
// komposisi 16:9 dan varian ukuran sebelum dipasang di ParentSidebar.
export const metadata = {
  title: 'Preview ilustrasi',
  robots: { index: false, follow: false },
};

export default function DevHeroPage() {
  return (
    <main className="min-h-dvh bg-slate-100 px-6 py-10 text-slate-900">
      <div className="mx-auto w-full max-w-6xl space-y-10">
        <section className="space-y-3">
          <h1 className="text-lg font-semibold">Komposisi penuh 16:9</h1>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <RocketHeroIllustration className="block h-auto w-full" />
          </div>
        </section>

        <section className="space-y-3">
          <h1 className="text-lg font-semibold">Tema malam</h1>
          <div className="dark overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
            <RocketHeroIllustration className="block h-auto w-full" />
          </div>
        </section>

        <section className="space-y-3">
          <h1 className="text-lg font-semibold">Ukuran sidebar 260px</h1>
          <div className="flex flex-wrap items-start gap-6">
            <div className="w-[260px] rounded-xl border border-slate-200 bg-white p-3">
              <div className="space-y-1.5 pb-4">
                <div className="h-8 rounded-md bg-slate-100" />
                <div className="h-8 rounded-md bg-slate-100" />
                <div className="h-8 rounded-md bg-slate-100" />
                <div className="h-8 rounded-md bg-slate-100" />
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <RocketHeroIllustration className="block h-auto w-full" />
              </div>
            </div>

            <div className="w-[320px] rounded-xl border border-slate-200 bg-white p-3">
              <div className="space-y-1.5 pb-4">
                <div className="h-8 rounded-md bg-slate-100" />
                <div className="h-8 rounded-md bg-slate-100" />
                <div className="h-8 rounded-md bg-slate-100" />
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <RocketHeroIllustration className="block h-auto w-full" />
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
