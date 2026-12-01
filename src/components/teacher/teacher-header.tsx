'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { Link, usePathname } from '@/i18n/navigation';
import { LanguageSwitcher } from '@/components/common/language-switcher';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { useTeacherHeaderAction, type HeaderActionType } from './teacher-header-action-context';
import {
  Bell,
  Menu,
  User,
  LogOut,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  Calendar,
  AlertCircle,
  FileCheck,
  Plus,
  Camera,
  ClipboardCheck,
} from 'lucide-react';

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  unread: boolean;
  category?: 'attendance' | 'task' | 'class' | 'correction' | 'system';
  href?: string;
}

export interface TeacherHeaderProps {
  userName: string;
  userEmail?: string | null;
  userImage?: string | null;
  role: string;
  initialNotifications?: NotificationItem[];
  onOpenMobileDrawer: () => void;
  onOpenLogout: () => void;
}

const DEFAULT_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Presensi Belum Lengkap',
    description: 'Terdapat 119 sesi pertemuan belum presensi.',
    time: 'Perlu ditinjau',
    unread: true,
    category: 'attendance',
    href: '/teacher/calendar',
  },
];

export function TeacherHeader({
  userName,
  userEmail,
  userImage,
  role,
  initialNotifications = DEFAULT_NOTIFICATIONS,
  onOpenMobileDrawer,
  onOpenLogout,
}: TeacherHeaderProps) {
  const t = useTranslations("teacher");
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Sync if initialNotifications changes
  const [prevInitNotifs, setPrevInitNotifs] = useState(initialNotifications);
  if (initialNotifications !== prevInitNotifs) {
    setPrevInitNotifs(initialNotifications);
    setNotifications(initialNotifications);
  }

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const { action } = useTeacherHeaderAction();
  const pathname = usePathname();

  const isClassDetail =
    pathname.includes('/teacher/classes/') &&
    !pathname.includes('/reports') &&
    !pathname.includes('/attendance');
  const isStatusPage = pathname.includes('/teacher/status');
  const isAttendancePage =
    pathname.includes('/teacher/attendance') ||
    (pathname.includes('/classes/') && pathname.includes('/attendance'));

  let effectiveType: HeaderActionType | null = null;
  let effectiveLabel = '';

  if (action?.type) {
    effectiveType = action.type;
    effectiveLabel = action.label;
  } else if (isClassDetail) {
    effectiveType = 'create';
    effectiveLabel = t('classDetailNewTask');
  } else if (isStatusPage) {
    effectiveType = 'camera';
    effectiveLabel = t('statusHubShareAction');
  } else if (isAttendancePage) {
    effectiveType = 'attendance';
    effectiveLabel = t('tHeaderFillAttendance');
  }

  const handleActionClick = () => {
    if (action?.onClick) {
      action.onClick();
      return;
    }
    if (effectiveType === 'create') {
      window.dispatchEvent(new CustomEvent('teacher:create-task'));
    } else if (effectiveType === 'camera') {
      window.dispatchEvent(new CustomEvent('teacher:create-status'));
    } else if (effectiveType === 'attendance') {
      window.dispatchEvent(new CustomEvent('teacher:attendance-action'));
    }
  };

  const renderActionButton = () => {
    if (!effectiveType) return null;

    const baseClasses =
      'inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white shadow-xs transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-95';

    let iconElement: React.ReactNode = null;
    let colorClass = '';

    if (effectiveType === 'create') {
      iconElement = <Plus className="size-4" aria-hidden="true" />;
      colorClass = 'bg-blue-600 hover:bg-blue-700 focus-visible:ring-blue-500';
    } else if (effectiveType === 'camera') {
      iconElement = <Camera className="size-4" aria-hidden="true" />;
      colorClass = 'bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500';
    } else if (effectiveType === 'attendance') {
      iconElement = <ClipboardCheck className="size-4" aria-hidden="true" />;
      colorClass = 'bg-blue-600 hover:bg-blue-700 focus-visible:ring-blue-500';
    }

    if (action?.href) {
      return (
        <SimpleTooltip content={effectiveLabel} side="bottom">
          <Link
            href={action.href}
            className={`${baseClasses} ${colorClass}`}
            aria-label={effectiveLabel}
          >
            {iconElement}
          </Link>
        </SimpleTooltip>
      );
    }

    return (
      <SimpleTooltip content={effectiveLabel} side="bottom">
        <button
          type="button"
          onClick={handleActionClick}
          className={`${baseClasses} ${colorClass}`}
          aria-label={effectiveLabel}
        >
          {iconElement}
        </button>
      </SimpleTooltip>
    );
  };

  const initials = userName
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'GU';

  // Tutup dropdown saat klik di luar
  const handleClickOutside = useCallback((event: MouseEvent) => {
    const target = event.target as Node;
    if (notifRef.current && !notifRef.current.contains(target)) {
      setIsNotifOpen(false);
    }
    if (profileRef.current && !profileRef.current.contains(target)) {
      setIsProfileOpen(false);
    }
  }, []);

  // Keyboard navigation: Escape key closes active menus
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsNotifOpen(false);
        setIsProfileOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleClickOutside]);

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })));
  };

  const handleNotificationClick = (id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, unread: false } : item))
    );
    setIsNotifOpen(false);
  };

  const handleToggleNotif = () => {
    setIsNotifOpen((prev) => !prev);
    setIsProfileOpen(false);
  };

  const handleToggleProfile = () => {
    setIsProfileOpen((prev) => !prev);
    setIsNotifOpen(false);
  };

  const getCategoryIcon = (category?: NotificationItem['category']) => {
    switch (category) {
      case 'attendance':
        return <ClipboardList className="size-4 text-amber-600 dark:text-amber-400" />;
      case 'task':
        return <FileCheck className="size-4 text-blue-600 dark:text-blue-400" />;
      case 'correction':
        return <AlertCircle className="size-4 text-rose-600 dark:text-rose-400" />;
      case 'class':
      default:
        return <Calendar className="size-4 text-slate-600 dark:text-slate-400" />;
    }
  };

  return (
    <header
      className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900/95 sm:px-6"
      aria-label={t("tHeaderAria")}
    >
      {/* Sisi Kiri: Mobile Hamburger + Quick Brand */}
      <div className="flex items-center gap-3">
        {/* Tombol Mobile Drawer Trigger */}
        <SimpleTooltip content={t("tHeaderOpenNav")} side="bottom">
          <button
            type="button"
            onClick={onOpenMobileDrawer}
            aria-label={t("tHeaderOpenNav")}
            className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white lg:hidden cursor-pointer"
          >
            <Menu className="size-5" />
          </button>
        </SimpleTooltip>

        {/* Mobile Brand Logo */}
        <div className="flex items-center lg:hidden">
          <Link href="/teacher/dashboard" className="flex items-center" aria-label={t("tHeaderBrandAria")}>
            <Image
              src="/images/Logo.png"
              alt="Siedu"
              width={110}
              height={30}
              className="h-6 w-auto object-contain dark:hidden"
              priority
            />
            <Image
              src="/images/Logo-white.png"
              alt="Siedu"
              width={110}
              height={30}
              className="h-6 w-auto object-contain hidden dark:block"
              priority
            />
          </Link>
        </div>
      </div>

      {/* Sisi Kanan: Action Button Dinamis + Switcher Bahasa + Icon Lonceng Notifikasi + Foto Profil Lingkaran */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Dynamic Page Action Button (Create di Kelas, Kamera di Status, Presensi di Presensi) */}
        {renderActionButton()}

        {/* Tombol Pengubah Bahasa (Dropdown) */}
        <div className="flex items-center">
          <LanguageSwitcher compact placement="bottom" align="right" />
        </div>

        {/* Popover Notifikasi */}
        <div ref={notifRef} className="relative">
          <SimpleTooltip content={t("tHeaderNotifications")} side="bottom">
            <button
              type="button"
              onClick={handleToggleNotif}
              aria-label={
                unreadCount > 0
                  ? t("tHeaderNotificationsAria", { count: unreadCount })
                  : t("tHeaderNotifications")
              }
              aria-expanded={isNotifOpen}
              aria-haspopup="dialog"
              className="relative grid size-9.5 place-items-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            >
              <Bell className="size-4.5" />
              {unreadCount > 0 && (
                <span className="absolute right-2 top-2 size-2 rounded-full bg-blue-600 ring-2 ring-white dark:ring-slate-900" />
              )}
            </button>
          </SimpleTooltip>

          {/* Panel Dropdown Notifikasi */}
          {isNotifOpen && (
            <div
              role="dialog"
              aria-label={t("tHeaderNotifPanel")}
              className="absolute right-0 top-full mt-2 w-80 sm:w-92 rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 animate-in fade-in-0 zoom-in-95 duration-150 z-50"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{t("tHeaderNotifications")}</span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                      {t("tHeaderNewCount", { count: unreadCount })}
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                  >
                    <CheckCheck className="size-3.5" />
                    <span>{t("tHeaderMarkRead")}</span>
                  </button>
                )}
              </div>

              <div className="max-h-84 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                {notifications.length > 0 ? (
                  notifications.map((item) => {
                    const content = (
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-slate-100 dark:bg-slate-800">
                          {getCategoryIcon(item.category)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {item.title}
                            </p>
                            <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">
                              {item.time}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                        {item.href && (
                          <ChevronRight className="size-4 shrink-0 self-center text-slate-400 dark:text-slate-500" />
                        )}
                      </div>
                    );

                    return item.href ? (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={() => handleNotificationClick(item.id)}
                        className={`block p-3.5 transition-colors ${
                          item.unread
                            ? 'bg-blue-50/40 dark:bg-blue-950/20 hover:bg-blue-50/70 dark:hover:bg-blue-950/30'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        {content}
                      </Link>
                    ) : (
                      <div
                        key={item.id}
                        onClick={() => handleNotificationClick(item.id)}
                        className={`p-3.5 transition-colors cursor-pointer ${
                          item.unread
                            ? 'bg-blue-50/40 dark:bg-blue-950/20'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        {content}
                      </div>
                    );
                  })
                ) : (
                  <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    {t("tHeaderNoNotifications")}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Foto Profil Lingkaran Murni & Dropdown Menu Akun */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={handleToggleProfile}
            aria-label={t("tHeaderProfileMenuAria", { name: userName })}
            aria-expanded={isProfileOpen}
            aria-haspopup="menu"
            className="group relative flex size-9.5 shrink-0 items-center justify-center rounded-full ring-2 ring-slate-200/80 hover:ring-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:ring-slate-700 dark:hover:ring-slate-500 transition-all cursor-pointer"
          >
            {userImage ? (
              <Image
                src={userImage}
                alt={userName}
                width={38}
                height={38}
                className="size-9 rounded-full object-cover"
              />
            ) : (
              <div className="grid size-9 place-items-center rounded-full bg-amber-400 text-xs font-black text-amber-950 shadow-2xs transition-transform group-hover:scale-105">
                {initials}
              </div>
            )}
          </button>

          {/* Menu Dropdown Profil */}
          {isProfileOpen && (
            <div
              role="menu"
              aria-label={t("tHeaderUserMenu")}
              className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 text-slate-900 shadow-xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 animate-in fade-in-0 zoom-in-95 duration-150 z-50"
            >
              {/* Header Kartu Profil Singkat */}
              <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {userName}
                </p>
                {userEmail && (
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {userEmail}
                  </p>
                )}
              </div>

              {/* Tautan Menu */}
              <div className="py-1">
                <Link
                  href="/teacher/profile"
                  role="menuitem"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
                >
                  <User className="size-4 text-slate-500 dark:text-slate-400" />
                  <span>{t("tHeaderMyProfile")}</span>
                </Link>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsProfileOpen(false);
                    onOpenLogout();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/30 dark:hover:text-rose-300 transition-colors cursor-pointer"
                >
                  <LogOut className="size-4" />
                  <span>{t("tHeaderLogout")}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default TeacherHeader;
