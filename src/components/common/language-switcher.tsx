'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing, type Locale } from '@/i18n/routing';
import { Languages, ChevronDown, Check } from 'lucide-react';

/**
 * Dropdown ganti bahasa ala next-intl resmi: router.replace dengan opsi
 * `locale` memindahkan user ke path yang sama dalam locale lain — soft
 * navigation, tanpa reload penuh. Query + hash yang sedang aktif ikut dibawa.
 */
export function LanguageSwitcher({
    placement = 'top',
    compact = false,
    align = 'left',
    variant = 'default',
}: {
    placement?: 'top' | 'bottom';
    compact?: boolean;
    align?: 'left' | 'right';
    /** 'auth' = pemicu pill putih untuk header biru (login/register). */
    variant?: 'default' | 'auth';
}) {
    const [open, setOpen] = useState(false);
    const locale = useLocale();
    const pathname = usePathname();
    const router = useRouter();
    const t = useTranslations('chrome.switcher');
    const others = routing.locales.filter((l) => l !== locale);
    const all: Locale[] = [locale as Locale, ...others];

    // Escape key listener untuk menutup dropdown
    useEffect(() => {
        if (!open) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open]);

    const handleLocaleChange = (targetLocale: Locale) => {
        setOpen(false);
        if (targetLocale === locale) return;
        const suffix = window.location.search + window.location.hash;
        router.replace(pathname + suffix, {
            locale: targetLocale,
            scroll: false,
        });
    };

    const isAuth = variant === 'auth';

    const triggerCls = isAuth
        ? 'relative z-20 flex h-9 items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 px-3.5 text-xs font-medium text-gray-800 dark:text-slate-200 shadow-md transition-colors hover:bg-gray-100 dark:hover:bg-slate-800/60 sm:h-10 sm:text-sm'
        : compact
          ? 'relative z-20 flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
          : 'relative z-20 flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white';

    const iconCls = isAuth ? 'text-gray-600' : 'text-slate-500 dark:text-slate-400';

    const chevronCls = `w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
        open
            ? 'rotate-180 text-blue-600 dark:text-blue-400'
            : isAuth
              ? 'text-gray-500 dark:text-slate-400'
              : 'text-slate-400 dark:text-slate-500'
    }`;

    const menuClasses = `absolute ${
        placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
    } ${
        align === 'right' ? 'right-0' : 'left-0'
    } z-30 w-max max-w-[min(18rem,calc(100vw_-_2rem))] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-xl ring-1 ring-slate-900/5 dark:ring-white/10 animate-in fade-in-0 zoom-in-95 duration-150`;

    return (
        <div className="relative inline-block text-left">
            {open && (
                <button
                    type="button"
                    aria-hidden="true"
                    tabIndex={-1}
                    className="fixed inset-0 z-10 cursor-default"
                    onClick={() => setOpen(false)}
                />
            )}

            <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label={t('label')}
                onClick={() => setOpen((v) => !v)}
                className={triggerCls}
            >
                <Languages className={`w-4 h-4 shrink-0 stroke-[1.8] ${iconCls}`} />
                <span>{compact ? locale.toUpperCase() : t(locale)}</span>
                <ChevronDown className={chevronCls} />
            </button>

            {open && (
                <ul
                    role="listbox"
                    aria-label={t('listAria')}
                    className={menuClasses}
                >
                    {all.map((l) => (
                        <li key={l} role="none">
                            <button
                                type="button"
                                role="option"
                                aria-selected={l === locale}
                                onClick={() => handleLocaleChange(l)}
                                className={`flex w-full items-center justify-between gap-4 whitespace-nowrap rounded-lg px-3 py-2 text-xs transition-colors cursor-pointer ${
                                    l === locale
                                        ? 'bg-blue-50/90 dark:bg-blue-950/60 font-semibold text-blue-600 dark:text-blue-400'
                                        : 'font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                <div className="flex items-center gap-2 whitespace-nowrap">
                                    <Languages
                                        className={`size-3.5 shrink-0 ${l === locale ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`}
                                    />
                                    <span>{t(l)}</span>
                                </div>
                                {l === locale && (
                                    <Check className="size-3.5 shrink-0 text-blue-600 dark:text-blue-400 stroke-[2.5]" />
                                )}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
