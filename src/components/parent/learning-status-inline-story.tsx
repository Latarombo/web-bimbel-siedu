'use client';

import { useState, useMemo, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { WhatsAppStoryRing } from '@/components/common/whatsapp-story-ring';
import { formatWhatsAppTime } from '@/lib/whatsapp-time';
import {
  WhatsAppStoryViewerModal,
  type StorySlide,
} from '@/components/common/whatsapp-story-viewer-modal';

export interface LearningStatusItem {
  id: number;
  kelasId: number;
  kelasNama: string;
  guruNama?: string;
  anakNama?: string;
  kontenTeks: string;
  mediaUrls: string[];
  diterbitkanPada: string;
  isViewed?: boolean;
}

interface Props {
  statuses: LearningStatusItem[];
}

interface StatusCardGroup {
  key: string;
  guruNama: string;
  kelasNama: string;
  avatarText: string;
  items: LearningStatusItem[];
  previewImageUrl?: string;
  previewText?: string;
  startSlideIdx: number;
  firstUnviewedSlideIdx: number;
}

export function LearningStatusInlineStory({ statuses }: Props) {
  const t = useTranslations('parent');
  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);
  const [initialSlideIdx, setInitialSlideIdx] = useState(0);
  const [localViewedIds, setLocalViewedIds] = useState<Set<number>>(
    () => new Set(statuses.filter((s) => s.isViewed).map((s) => s.id)),
  );

  // Sinkronkan status yang sudah dilihat dari server jika prop berubah
  const [prevStatuses, setPrevStatuses] = useState(statuses);
  if (statuses !== prevStatuses) {
    setPrevStatuses(statuses);
    setLocalViewedIds((prev) => {
      const next = new Set(prev);
      for (const s of statuses) {
        if (s.isViewed) next.add(s.id);
      }
      return next;
    });
  }

  const handleSlideViewed = useCallback((statusId: number) => {
    setLocalViewedIds((prev) => {
      if (prev.has(statusId)) return prev;
      const next = new Set(prev);
      next.add(statusId);
      return next;
    });
  }, []);

  // Kelompokkan status per guru/kelas dan susun slide berurutan untuk Story Viewer
  const { groups, viewerSlides } = useMemo(() => {
    const groupedMap = new Map<string, LearningStatusItem[]>();
    for (const item of statuses) {
      const key = `${item.guruNama || ''}::${item.kelasId}`;
      const list = groupedMap.get(key) ?? [];
      list.push(item);
      groupedMap.set(key, list);
    }

    const slides: StorySlide[] = [];
    const builtGroups: StatusCardGroup[] = [];

    for (const [key, items] of groupedMap.entries()) {
      const latest = items[0];
      const guruNama = latest.guruNama || latest.kelasNama;
      const kelasNama = latest.kelasNama;
      const avatarText = guruNama
        .split(' ')
        .filter(Boolean)
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

      const startSlideIdx = slides.length;
      let firstUnviewedSlideIdx = -1;
      let previewImageUrl: string | undefined;
      let previewText: string | undefined;

      for (const item of items) {
        const isUnviewed = !localViewedIds.has(item.id);
        // Token tema teks (`bg:...`) bukan foto: jangan pernah dipakai sebagai <img src>.
        const bgToken = item.mediaUrls?.find(
          (u) => typeof u === 'string' && u.startsWith('bg:'),
        );
        const photoUrls =
          item.mediaUrls?.filter(
            (u) => typeof u === 'string' && !u.startsWith('bg:'),
          ) ?? [];

        if (photoUrls.length === 0) {
          if (isUnviewed && firstUnviewedSlideIdx === -1) {
            firstUnviewedSlideIdx = slides.length;
          }
          if (!previewText && item.kontenTeks) {
            previewText = item.kontenTeks;
          }
          slides.push({
            statusId: item.id,
            authorName: guruNama,
            authorRoleOrClass: kelasNama,
            avatarText,
            timestampFormatted: formatWhatsAppTime(item.diterbitkanPada),
            text: item.kontenTeks,
            isTextOnly: true,
            bgGradient: bgToken
              ? bgToken.slice(3)
              : 'bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950',
          });
        } else {
          if (!previewImageUrl) {
            previewImageUrl = photoUrls[0];
          }
          photoUrls.forEach((photoUrl, pIdx) => {
            if (isUnviewed && firstUnviewedSlideIdx === -1) {
              firstUnviewedSlideIdx = slides.length;
            }
            slides.push({
              statusId: item.id,
              authorName: guruNama,
              authorRoleOrClass: kelasNama,
              avatarText,
              timestampFormatted: formatWhatsAppTime(item.diterbitkanPada),
              text: pIdx === 0 ? item.kontenTeks : undefined,
              imageUrl: photoUrl,
              isTextOnly: false,
            });
          });
        }
      }

      if (!previewImageUrl && !previewText && latest.kontenTeks) {
        previewText = latest.kontenTeks;
      }

      builtGroups.push({
        key,
        guruNama,
        kelasNama,
        avatarText,
        items,
        previewImageUrl,
        previewText,
        startSlideIdx,
        firstUnviewedSlideIdx:
          firstUnviewedSlideIdx >= 0 ? firstUnviewedSlideIdx : startSlideIdx,
      });
    }

    return { groups: builtGroups, viewerSlides: slides };
  }, [statuses, localViewedIds]);

  // Empty state ringkas (teks saja, Light & Dark mode)
  if (statuses.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-2xs transition-colors">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {t('noStoriesTitle')}
        </h4>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
          {t('noStatusFeed')} {t('noStoriesDesc')}
        </p>
      </div>
    );
  }

  return (
    <>
      <div
        data-lenis-prevent
        className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] dark:[scrollbar-color:#334155_transparent] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-200 dark:[&::-webkit-scrollbar-thumb]:bg-slate-800"
      >
        {groups.map((group) => {
          const viewedSegments = group.items.map((item) =>
            localViewedIds.has(item.id),
          );

          return (
            <button
              key={group.key}
              type="button"
              onClick={() => {
                setInitialSlideIdx(group.firstUnviewedSlideIdx);
                setIsFullscreenOpen(true);
              }}
              className="group relative flex h-[176px] w-[116px] sm:h-[196px] sm:w-[132px] shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-900 p-2.5 text-left shadow-xs transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
              aria-label={`${group.guruNama} · ${group.kelasNama}`}
            >
              {/* Background: foto status atau pratinjau teks */}
              {group.previewImageUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={group.previewImageUrl}
                    alt={group.guruNama}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/35" />
                </>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 px-3 pt-6 pb-8">
                  <p className="line-clamp-4 text-center text-[11px] font-medium leading-snug text-white/90">
                    {group.previewText}
                  </p>
                </div>
              )}

              {/* Avatar Guru + Ring Status di Pojok Kiri Atas */}
              <div className="relative z-10">
                <WhatsAppStoryRing
                  count={group.items.length}
                  viewedSegments={viewedSegments}
                  size={44}
                  strokeWidth={2.5}
                  gap={3}
                >
                  <span className="flex size-8.5 items-center justify-center rounded-full border border-white/80 bg-amber-100 dark:bg-amber-500/15 text-xs font-bold text-amber-950 dark:text-amber-200 shadow-xs">
                    {group.avatarText}
                  </span>
                </WhatsAppStoryRing>
              </div>

              {/* Nama Guru & Kelas di Pojok Kiri Bawah */}
              <div className="relative z-10 min-w-0">
                <p className="line-clamp-2 text-xs font-semibold leading-tight text-white drop-shadow-xs">
                  {group.guruNama}
                </p>
                {group.guruNama !== group.kelasNama && (
                  <p className="mt-0.5 truncate text-[10px] text-white/75">
                    {group.kelasNama}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <WhatsAppStoryViewerModal
        isOpen={isFullscreenOpen}
        onClose={() => setIsFullscreenOpen(false)}
        slides={viewerSlides}
        initialSlideIdx={initialSlideIdx}
        onSlideViewed={handleSlideViewed}
        isViewerParent={true}
      />
    </>
  );
}
