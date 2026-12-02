import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { collect } from "@/lib/collect";
import { tagihanBerikutinya } from "@/lib/services/pembayaran";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function PayPage({ params }: Props) {
  const locale = await getLocale();
  const session = await auth();

  const { id } = await params;
  const pid = Number(id);
  if (!Number.isInteger(pid)) notFound();

  if (!session?.user || session.user.role !== "orang_tua") {
    return redirect({
      href: { pathname: "/login", query: { next: `/enrollments/${pid}` } },
      locale,
    });
  }

  const [pendaftaran] = await collect(
    db.orm.public.Pendaftaran.where((p) => p.id.eq(pid)).all(),
  );
  if (!pendaftaran || pendaftaran.status.startsWith("dibatalkan")) {
    return redirect({ href: `/enrollments/${pid}`, locale });
  }

  const [anakRows, tagihanAktif] = await Promise.all([
    collect(db.orm.public.Anak.where((a) => a.id.eq(pendaftaran.anakId)).all()),
    tagihanBerikutinya(pid),
  ]);

  const anak = anakRows[0];
  if (!anak || anak.orangTuaId !== Number(session.user.id)) {
    notFound();
  }

  if (pendaftaran.status === "menunggu_pembayaran" || !tagihanAktif) {
    return redirect({ href: `/enrollments/${pid}`, locale });
  }

  return redirect({ href: `/enrollments/${pid}?pay=1`, locale });
}
