'use client';

import { useState } from 'react';
import { ChildCreateModal } from './child-create-modal';

interface CreateChildTriggerProps {
  parentPhone: string;
  initialOpen?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export function CreateChildTrigger({
  parentPhone,
  initialOpen = false,
  className,
  style,
  children,
}: CreateChildTriggerProps) {
  const [isOpen, setIsOpen] = useState(initialOpen);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={className}
        style={style}
      >
        {children}
      </button>

      <ChildCreateModal
        parentPhone={parentPhone}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}
