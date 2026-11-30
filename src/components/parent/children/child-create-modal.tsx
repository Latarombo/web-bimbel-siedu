'use client';

import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { ParentModal } from '@/components/parent/parent-modal';
import ChildInfoForm from '@/components/pendaftaran/child-info-form';

interface ChildCreateModalProps {
  parentPhone: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ChildCreateModal({
  parentPhone,
  isOpen,
  onClose,
}: ChildCreateModalProps) {
  const router = useRouter();
  const tr = useTranslations('parent');

  return (
    <ParentModal
      isOpen={isOpen}
      onClose={onClose}
      title={tr('bentoAddChildTitle')}
      subtitle={tr('addChildSubtitle')}
      maxWidthClass="sm:max-w-xl"
    >
      <ChildInfoForm
        parentPhone={parentPhone}
        submitLabel={tr('saveChildProfile')}
        showSkip={false}
        isModal={true}
        backLabel={tr('cancel')}
        onCancel={onClose}
        onSuccess={() => {
          onClose();
          router.refresh();
        }}
      />
    </ParentModal>
  );
}
