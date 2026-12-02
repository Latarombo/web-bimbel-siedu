import { getTranslations, getLocale } from "next-intl/server";
import { cookies } from "next/headers";
import { redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { EmailVerificationBanner } from "@/components/parent/email-verification-banner";
import { AKUN_INFO_PATH, orangTuaBelumLengkap } from "@/lib/orang-tua-lengkap";
import { dashboardOrangTua } from "@/lib/orang-tua-dashboard";
import { ParentShell } from "@/components/parent/parent-shell";
import type { ParentNavSection } from "@/components/parent/parent-sidebar";
import type { ParentNotificationItem } from "@/components/parent/parent-header";

const HARI_URUT = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export default async function ParentLayout({ children }: { children: React.ReactNode }) {
  const tr = await getTranslations("parent");
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) {
    return redirect({ href: "/login?next=/home", locale });
  }
  const userRow = await db.orm.public.User.where({
    id: Number(session.user.id),
  }).first();
  // Tembok dalam: proxy cuma cek login utk rute parent; role dicek di sini lagi.
  if (session.user.role !== "orang_tua") {
    return redirect({
      href: session.user.role === "guru" ? "/teacher/dashboard" : "/admin/dashboard",
      locale,
    });
  }
  const ortuId = Number(session.user.id);
  // Akun berhenti di tengah wizard (mis. ortu kabur dari /register/account-info
  // ke /home) → kembalikan ke step 2 sebelum dashboard mana pun bisa dibuka.
  // ?lengkap=1 supaya halaman step 2 bisa menjelaskan kenapa user ditendang.
  if (await orangTuaBelumLengkap(ortuId)) {
    return redirect({ href: `${AKUN_INFO_PATH}?lengkap=1`, locale });
  }

  const [cookieStore, anakList] = await Promise.all([
    cookies(),
    dashboardOrangTua(ortuId, locale === "en" ? "en" : "id"),
  ]);
  const initialCollapsed = cookieStore.get("siedu_parent_sidebar_collapsed")?.value === "true";

  // Bangun notifikasi nyata dari data tagihan dan jadwal hari ini
  const nowWIB = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const hariIni = HARI_URUT[nowWIB.getDay()];

  const nTunggakan = anakList.filter((a) => a.tertunggak).length;
  const nMenungguBayar = anakList.filter(
    (a) =>
      a.menungguPembayaran ||
      (a.tagihan?.berikutnya != null &&
        (a.tagihan.berikutnya.status === "pending" || a.tagihan.berikutnya.status === "gagal")),
  ).length;
  const nJadwalHariIni = anakList.reduce(
    (sum, a) => sum + a.jadwal.filter((j) => j.hari === hariIni).length,
    0,
  );

  const notifications: ParentNotificationItem[] = [];
  if (nTunggakan > 0) {
    notifications.push({
      id: "parent-overdue",
      title: tr("notifOverdueTitle"),
      description: tr("notifOverdueDesc", { count: nTunggakan }),
      time: tr("notifTimeAction"),
      unread: true,
      category: "payment",
      href: "/payments",
    });
  }
  if (nMenungguBayar > 0) {
    notifications.push({
      id: "parent-pending-payment",
      title: tr("notifPendingTitle"),
      description: tr("notifPendingDesc", { count: nMenungguBayar }),
      time: tr("notifTimeAction"),
      unread: true,
      category: "payment",
      href: "/payments",
    });
  }
  if (nJadwalHariIni > 0) {
    notifications.push({
      id: "parent-today-schedule",
      title: tr("notifTodayScheduleTitle"),
      description: tr("notifTodayScheduleDesc", { count: nJadwalHariIni }),
      time: tr("notifTimeToday"),
      unread: true,
      category: "schedule",
      href: "/schedule-attendance",
    });
  }

  const navSections: ParentNavSection[] = [
    {
      label: tr("navGroupMain"),
      items: [
        { name: tr("text144"), href: "/home", icon: "grid" },
        { name: tr("navChildren"), href: "/children", icon: "users" },
      ],
    },
    {
      label: tr("navGroupLearning"),
      items: [
        { name: tr("text147"), href: "/schedule-attendance", icon: "calendar" },
        { name: tr("navAssessments"), href: "/assessments", icon: "award" },
        { name: tr("text146"), href: "/payments", icon: "creditCard" },
        { name: tr("text145"), href: "/classes", icon: "book" },
      ],
    },
  ];

  return (
    <ParentShell
      role={tr("text079")}
      userName={session.user.name ?? tr("text079")}
      userEmail={session.user.email ?? null}
      accountRole={session.user.role}
      initialCollapsed={initialCollapsed}
      navSections={navSections}
      notifications={notifications}
    >
      <EmailVerificationBanner show={!userRow?.emailVerifiedAt} />
      {children}
    </ParentShell>
  );
}
