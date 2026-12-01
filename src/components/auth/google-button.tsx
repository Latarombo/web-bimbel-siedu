'use client';
import { useTranslations, useLocale } from 'next-intl';

import { useState } from 'react';
import { getPathname } from '@/i18n/navigation';
import { signIn } from 'next-auth/react';

// Glyph Google — identik dengan desain tombol di LoginForm (verbatim).
function GoogleGlyph() {
    return (
        <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
            <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
            />
            <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
            />
            <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
            />
            <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
            />
        </svg>
    );
}

// Tombol Google bersama login & register. Tanpa kredensial OAuth (dev / belum
// diisi .env) tombol tampil disabled + tooltip — roadmap placeholder, sesuai
// keputusan desain user. Klik → alur redirect Google via next-auth client.
// User baru → ditangkap pages.newUser (step 2 wizard); user lama → landing.
export default function GoogleButton({
    label,
    enabled,
    title,
}: {
    label: string;
    enabled: boolean;
    title?: string;
}) {
    const t = useTranslations('auth');
    const locale = useLocale();
    const [redirecting, setRedirecting] = useState(false);

    if (!enabled) {
        return (
            <button
                type="button"
                disabled
                title={title ?? t('soon')}
                className="w-full border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-sm font-semibold py-3 rounded-lg flex items-center justify-center space-x-3 cursor-not-allowed opacity-60"
            >
                <GoogleGlyph />
                <span>{label}</span>
            </button>
        );
    }

    return (
        <button
            type="button"
            disabled={redirecting}
            onClick={() => {
                setRedirecting(true);
                // Provider tidak terdaftar (mis. env hilang setelah build) →
                // next-auth client mengalihkan ke halaman signin bawaan (fallback aman).
                void signIn('google', {
                    redirectTo: getPathname({ href: '/', locale }),
                }).catch(() => setRedirecting(false));
            }}
            className="w-full border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/40 text-slate-700 dark:text-slate-300 text-sm font-semibold py-3 rounded-lg flex items-center justify-center space-x-3 transition-colors cursor-pointer disabled:opacity-60"
        >
            <GoogleGlyph />
            <span>{redirecting ? t('redirecting') : label}</span>
        </button>
    );
}
