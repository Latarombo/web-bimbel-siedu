import { getTranslations, getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/prisma/db';
import { collect } from '@/lib/collect';
import { signPaths, storageConfigured } from '@/lib/storage';
import { isStatusMediaPath } from '@/lib/status-media';
import { kelasMemenuhiKuota } from '@/lib/kelas-kuota';
import StatusHubView from '@/components/teacher/status-hub-view';
import type {
  ClassOption,
  ExistingStatus,
  StudentRecipient,
} from '@/lib/status-types';

export const dynamic = 'force-dynamic';

export default async function TeacherStatusPage() {
  const t = await getTranslations('teacher');
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) return redirect({ href: '/login?next=/teacher/status', locale });
  const guruId = Number(session.user.id);

  // 1. Get active classes owned by this teacher (only classes meeting minimum quota)
  const [kelasRaw, pendaftaran, anakList] = await Promise.all([
    collect(db.orm.public.Kelas.where((k) => k.guruId.eq(guruId)).where((k) => k.status.eq('aktif')).all()),
    collect(db.orm.public.Pendaftaran.all()),
    collect(db.orm.public.Anak.all()),
  ]);
  const kelas = kelasRaw.filter(kelasMemenuhiKuota);

  const anakMap = new Map(anakList.map((a) => [a.id, a]));

  const classOptions: ClassOption[] = kelas.map((k) => {
    const activeEnrollments = pendaftaran.filter(
      (p) => p.kelasId === k.id && ['terdaftar', 'tertunggak'].includes(p.status),
    );

    const students: StudentRecipient[] = activeEnrollments.map((p) => {
      const anak = anakMap.get(p.anakId);
      return {
        pendaftaranId: p.id,
        anakId: p.anakId,
        namaAnak: anak?.nama ?? `Siswa #${p.anakId}`,
      };
    });

    return {
      id: k.id,
      nama: `${k.mapel || k.nama} - Kelas #${k.id}`,
      jenjang: k.jenjang,
      students,
    };
  });

  // 2. Fetch past statuses posted by this teacher (abaikan yang telah dihapus guru)
  const statusList = (await collect(
    db.orm.public.StatusPembelajaran.where((s) => s.dibuatOleh.eq(guruId)).all()
  )).filter((s) => s.status !== 'dihapus_guru');

  const kelasMap = new Map(kelas.map((k) => [k.id, k.mapel || k.nama || `Kelas #${k.id}`]));

  // Count recipients per status based on class roster
  const recipientCountMap = new Map<number, number>();
  for (const c of classOptions) {
    recipientCountMap.set(c.id, c.students.length);
  }

  // Count unique viewers per status from audit logs
  const statusIds = statusList.map((s) => s.id);
  const viewAuditLogs = statusIds.length > 0
    ? await collect(
        db.orm.public.AuditPerubahan.where((a) => a.entitas.eq("status_pembelajaran"))
          .where((a) => a.aksi.eq("lihat_status"))
          .where((a) => a.entitasId.in(statusIds))
          .all()
      )
    : [];

  const viewCountMap = new Map<number, Set<number>>();
  for (const log of viewAuditLogs) {
    let set = viewCountMap.get(log.entitasId);
    if (!set) {
      set = new Set<number>();
      viewCountMap.set(log.entitasId, set);
    }
    set.add(log.aktorId);
  }

  // Sort statuses by createdAt descending
  statusList.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  // Tukar path storage menjadi signed URL sekali untuk semua status di halaman.
  const allMediaPaths = statusList.flatMap((s) =>
    Array.isArray(s.mediaUrls) ? s.mediaUrls.map(String) : [],
  );
  const signedMedia = await signPaths(allMediaPaths);

  const pastStatuses: ExistingStatus[] = statusList.map((s) => {
    const parsedMedia = Array.isArray(s.mediaUrls)
      ? s.mediaUrls.map(String).filter(Boolean)
      : [];

    return {
      id: s.id,
      kelasId: s.kelasId,
      kelasNama: kelasMap.get(s.kelasId) ?? `Kelas #${s.kelasId}`,
      kontenTeks: s.kontenTeks,
      mediaUrls: parsedMedia
        .map((value) =>
          isStatusMediaPath(value) ? (signedMedia.get(value) ?? '') : value,
        )
        .filter((value) => value.length > 0),
      status: s.status,
      diterbitkanPada: s.diterbitkanPada,
      kadaluarsaPada: s.kadaluarsaPada,
      penerimaCount: recipientCountMap.get(s.id) ?? 0,
      viewCount: viewCountMap.get(s.id)?.size ?? 0,
    };
  });

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          {t('statusTitle')}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
          {t('statusSubtitle')}
        </p>
      </div>

      <StatusHubView
        classes={classOptions}
        pastStatuses={pastStatuses}
        guruName={session.user.name ?? 'Guru'}
        storageReady={storageConfigured()}
      />
    </div>
  );
}
