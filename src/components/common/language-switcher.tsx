'use client';

import { useState, useEffect, useCallback } from 'react';
import { useLocale } from 'next-intl';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing, type Locale } from '@/i18n/routing';
import { Languages, ChevronDown, Check } from 'lucide-react';
import { SimpleTooltip } from '@/components/ui/tooltip';

/**
 * Dropdown ganti bahasa ala next-intl resmi: Link dengan prop `locale`
 * (navigation API) memindahkan user ke path yang sama dalam locale lain —
 * soft navigation, tanpa reload penuh, tanpa menulis cookie manual
 * (NEXT_LOCALE disinkronkan proxy).
 */
export function LanguageSwitcher({
    placement = 'top',
    compact = false,
    variant = 'default',
    align = 'left',
}: {
    placement?: 'top' | 'bottom';
    compact?: boolean;
    variant?: 'default' | 'auth' | 'toggle' | 'icon';
    align?: 'left' | 'right';
}) {
    const [open, setOpen] = useState(false);
    const [suffix, setSuffix] = useState('');
    const locale = useLocale();
    const [activeLocale, setActiveLocale] = useState(locale);
    const pathname = usePathname();
    const router = useRouter();
    const t = useTranslations('chrome.switcher');
    const others = routing.locales.filter((l) => l !== locale);
    const all: Locale[] = [locale as Locale, ...others];

    const refreshSuffix = useCallback(() => {
        if (typeof window !== 'undefined') {
            const current = window.location.search + window.location.hash;
            setSuffix(current);
            return current;
        }
        return '';
    }, []);

    const [prevLocale, setPrevLocale] = useState(locale);
    if (locale !== prevLocale) {
        setPrevLocale(locale);
        setActiveLocale(locale);
    }

    useEffect(() => {
        queueMicrotask(() => {
            refreshSuffix();
        });
        window.addEventListener('popstate', refreshSuffix);
        window.addEventListener('hashchange', refreshSuffix);
        return () => {
            window.removeEventListener('popstate', refreshSuffix);
            window.removeEventListener('hashchange', refreshSuffix);
        };
    }, [refreshSuffix]);

    const handleLocaleChange = (targetLocale: Locale) => {
        if (activeLocale === targetLocale) return;
        const latestSuffix =
            typeof window !== 'undefined'
                ? window.location.search + window.location.hash
                : suffix;
        setActiveLocale(targetLocale);
        router.replace(pathname + latestSuffix, {
            locale: targetLocale,
            scroll: false,
        });
    };

    // Segmented iOS / macOS Glass Pill (Clean, symmetrical, white floating thumb with micro-shadow)
    if (variant === 'auth' || variant === 'toggle') {
        return (
            <div
                role="group"
                aria-label="Pilih bahasa / Select language"
                onMouseEnter={refreshSuffix}
                onTouchStart={refreshSuffix}
                className="relative inline-flex h-7.5 w-[76px] items-center rounded-lg bg-slate-100/90 dark:bg-slate-800/90 p-0.5 select-none border border-slate-200/60 dark:border-slate-700/60"
            >
                {/* iOS-style Floating White Thumb */}
                <div
                    aria-hidden="true"
                    className={`absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-md bg-white dark:bg-slate-700 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/5 dark:ring-white/10 transition-transform duration-200 ease-out pointer-events-none ${
                        activeLocale === 'id'
                            ? 'translate-x-0'
                            : 'translate-x-full'
                    }`}
                />

                {/* Tombol ID */}
                <button
                    type="button"
                    aria-pressed={activeLocale === 'id'}
                    onClick={() => handleLocaleChange('id')}
                    className={`relative z-10 flex h-full flex-1 items-center justify-center text-[11px] tracking-wide transition-colors duration-150 cursor-pointer ${
                        activeLocale === 'id'
                            ? 'font-bold text-slate-900 dark:text-white'
                            : 'font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                >
                    ID
                </button>

                {/* Tombol EN */}
                <button
                    type="button"
                    aria-pressed={activeLocale === 'en'}
                    onClick={() => handleLocaleChange('en')}
                    className={`relative z-10 flex h-full flex-1 items-center justify-center text-[11px] tracking-wide transition-colors duration-150 cursor-pointer ${
                        activeLocale === 'en'
                            ? 'font-bold text-slate-900 dark:text-white'
                            : 'font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                >
                    EN
                </button>
            </div>
        );
    }

    // Escape key listener untuk menutup dropdown
    useEffect(() => {
        if (!open) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open]);

    const isIconButton = variant === 'icon';

    const menuClasses = `absolute ${
        placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
    } ${
        align === 'right' ? 'right-0' : 'left-0'
    } z-30 min-w-44 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-xl ring-1 ring-slate-900/5 dark:ring-white/10 animate-in fade-in-0 zoom-in-95 duration-150`;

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
            {isIconButton ? (
                <SimpleTooltip content={t('label')} side="bottom">
                    <button
                        type="button"
                        aria-haspopup="listbox"
                        aria-expanded={open}
                        aria-label={t('label')}
                        onClick={() => {
                            setSuffix(window.location.search + window.location.hash);
                            setOpen((v) => !v);
                        }}
                        className="relative z-20 grid size-9 place-items-center rounded-full border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
                    >
                        <Languages className="size-4 shrink-0 stroke-[1.8]" />
                    </button>
                </SimpleTooltip>
            ) : (
                <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={open}
                    aria-label={t('label')}
                    onClick={() => {
                        setSuffix(window.location.search + window.location.hash);
                        setOpen((v) => !v);
                    }}
                    className="relative z-20 flex items-center space-x-1.5 rounded-xl px-2.5 py-1 text-slate-700 hover:bg-slate-100/70 hover:text-slate-900 transition-colors duration-200 cursor-pointer"
                >
                    <Languages className="w-4 h-4 shrink-0 stroke-[1.8] text-slate-500" />
                    <span className="text-sm font-medium">
                        {compact ? locale.toUpperCase() : t(locale)}
                    </span>
                    <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 text-slate-400 ${
                            open ? 'rotate-180 text-blue-600' : ''
                        }`}
                    />
                </button>
            )}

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
                                onClick={() => {
                                    setOpen(false);
                                    handleLocaleChange(l);
                                }}
                                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs transition-colors cursor-pointer ${
                                    l === locale
                                        ? 'bg-blue-50/90 dark:bg-blue-950/60 font-semibold text-blue-600 dark:text-blue-400'
                                        : 'font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                <div className="flex items-center gap-2">
                                    <Languages
                                        className={`size-3.5 ${l === locale ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`}
                                    />
                                    <span>{t(l)}</span>
                                </div>
                                {l === locale && (
                                    <Check className="size-3.5 text-blue-600 dark:text-blue-400 stroke-[2.5]" />
                                )}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
