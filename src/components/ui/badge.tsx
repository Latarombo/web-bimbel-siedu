/* Badge — DESIGN.md Status Badge: pill, caption 12px, variant per semantik. */
export function Badge({
    children,
    tone = 'slate',
}: {
    children: React.ReactNode;
    tone?: 'slate' | 'brand' | 'amber' | 'emerald' | 'red';
}) {
    const map = {
        slate: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        brand: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/80',
        amber: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/80',
        emerald: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/80',
        red: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/80',
    } as const;
    /* max-w-full + break-words: badge dengan teks panjang tidak melebar keluar
     sel/kartu di layar sempit (pill tetap utuh untuk teks pendek). */
    return (
        <span
            className={`inline-flex max-w-full items-center break-words rounded-full border px-3 py-1 text-xs font-medium ${map[tone]}`}
        >
            {children}
        </span>
    );
}
