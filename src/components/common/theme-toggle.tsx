'use client';

import { useSyncExternalStore } from 'react';
import { useLocale } from 'next-intl';
import { Moon, Sun } from 'lucide-react';

/**
 * Tombol tema tunggal (ikon) untuk halaman publik.
 * Sumber kebenaran tema sama dengan portal: kelas `dark` di <html> plus
 * cookie `siedu_theme` agar server sudah merender tema yang benar.
 */
const subscribe = (callback: () => void) => {
  if (typeof window === 'undefined') return () => {};
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
};

const getSnapshot = (): 'light' | 'dark' => {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
};

const getServerSnapshot = (): 'light' | 'dark' => 'light';

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className = '' }: ThemeToggleProps) {
  const locale = useLocale();
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isDark = theme === 'dark';

  const label = isDark
    ? locale === 'en'
      ? 'Switch to light mode'
      : 'Ganti ke mode terang'
    : locale === 'en'
      ? 'Switch to dark mode'
      : 'Ganti ke mode gelap';

  const toggle = () => {
    const next = isDark ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    try {
      document.cookie = `siedu_theme=${next}; path=/; max-age=31536000; SameSite=Lax`;
      localStorage.setItem('siedu_theme', next);
    } catch {
      // cookie/localStorage diblokir, kelas tetap berubah untuk sesi ini
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={`grid size-9 shrink-0 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white focus-visible:outline-none cursor-pointer ${className}`}
    >
      {isDark ? <Moon className="size-4.5 text-blue-400" aria-hidden="true" /> : <Sun className="size-4.5 text-amber-500" aria-hidden="true" />}
    </button>
  );
}

export default ThemeToggle;
