'use client';

import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { ParentModal } from '@/components/parent/parent-modal';
import { ChildEditForm } from '@/components/parent/child-edit-form';
import type { ChildData } from './types';

interface ChildEditModalProps {
  child: ChildData | null;
  parentPhone: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ChildEditModal({
  child,
  parentPhone,
  isOpen,
  onClose,
}: ChildEditModalProps) {
  const router = useRouter();
  const tr = useTranslations('parent');

  if (!child) return null;

  return (
    <ParentModal
      isOpen={isOpen}
      onClose={onClose}
      title={tr('editProfileTitle', { name: child.nama })}
      subtitle={child.isLocked ? tr('editDescLocked') : tr('editDesc')}
      maxWidthClass="sm:max-w-xl"
    >
      <ChildEditForm
        key={child.id}
        parentPhone={parentPhone}
        isLocked={child.isLocked}
        isModal={true}
        onSuccess={() => {
          onClose();
          router.refresh();
        }}
        onCancel={onClose}
        anak={{
          id: child.id,
          nama: child.nama,
          tanggalLahir: child.tanggalLahir,
          jenjangTerakhir: child.jenjangTerakhir ?? '',
          tingkat: child.tingkat ?? '',
          emailNotifikasi: child.emailNotifikasi ?? '',
          nomorTelepon: child.nomorTelepon ?? '',
        }}
      />
    </ParentModal>
  );
}
