'use client';

import { useState } from 'react';
import { ParentSidebar, type ParentNavSection } from './parent-sidebar';
import { ParentHeader, type ParentNotificationItem } from './parent-header';
import LogoutDialog from '@/components/common/logout-dialog';

interface ParentShellProps {
  role: string;
  userName: string;
  userEmail: string | null;
  accountRole: string;
  initialCollapsed?: boolean;
  navSections: ParentNavSection[];
  notifications?: ParentNotificationItem[];
  children: React.ReactNode;
}

export function ParentShell({
  role,
  userName,
  userEmail,
  accountRole,
  initialCollapsed = false,
  navSections,
  notifications = [],
  children,
}: ParentShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(initialCollapsed);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);

  const [prevInitialCollapsed, setPrevInitialCollapsed] = useState(initialCollapsed);
  if (initialCollapsed !== prevInitialCollapsed) {
    setPrevInitialCollapsed(initialCollapsed);
    setIsCollapsed(initialCollapsed);
  }

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        document.cookie = `siedu_parent_sidebar_collapsed=${next}; path=/; max-age=31536000; SameSite=Lax`;
        localStorage.setItem('siedu_parent_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex flex-col text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <ParentSidebar
        navSections={navSections}
        isCollapsed={isCollapsed}
        onToggleCollapse={handleToggleCollapse}
        isDrawerOpen={isDrawerOpen}
        onCloseDrawer={() => setIsDrawerOpen(false)}
      />

      <div
        className={`flex min-h-dvh flex-col transition-[padding-left] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
          isCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[260px]'
        }`}
      >
        <ParentHeader
          userName={userName}
          userEmail={userEmail}
          role={role}
          initialNotifications={notifications}
          onOpenMobileDrawer={() => setIsDrawerOpen(true)}
          onOpenLogout={() => setIsLogoutOpen(true)}
        />

        <main id="main" className="flex-1">
          {children}
        </main>
      </div>

      <LogoutDialog
        open={isLogoutOpen}
        onOpenChange={setIsLogoutOpen}
        userName={userName}
        userEmail={userEmail}
        role={role}
        accountRole={accountRole}
      />
    </div>
  );
}

export default ParentShell;
