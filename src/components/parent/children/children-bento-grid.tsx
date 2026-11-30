'use client';

import { useState } from 'react';
import { ChildData } from './types';
import { ChildBentoCard } from './child-bento-card';
import { AddChildBentoTile } from './add-child-bento-tile';
import { ChildQuickViewModal } from './child-quick-view-modal';
import { ChildEditModal } from './child-edit-modal';
import { ChildCreateModal } from './child-create-modal';

interface ChildrenBentoGridProps {
  childrenList: ChildData[];
  parentPhone: string;
  initialOpenCreate?: boolean;
}

export function ChildrenBentoGrid({
  childrenList,
  parentPhone,
  initialOpenCreate = false,
}: ChildrenBentoGridProps) {
  const [selectedChild, setSelectedChild] = useState<ChildData | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingChild, setEditingChild] = useState<ChildData | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(initialOpenCreate);

  const handleSelectChild = (child: ChildData) => {
    setSelectedChild(child);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {/* Tile Tambah Profil Anak di Awal (Atas) Barisan Grid */}
        <AddChildBentoTile onAdd={() => setIsCreateOpen(true)} />

        {childrenList.map((child) => (
          <ChildBentoCard
            key={child.id}
            child={child}
            onSelect={handleSelectChild}
            onEdit={setEditingChild}
          />
        ))}
      </div>

      {/* Modal Quick View Detail Anak */}
      <ChildQuickViewModal
        child={selectedChild}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onEdit={setEditingChild}
      />

      {/* Modal Edit Profil Anak (Native <dialog> bergaya AdminModal) */}
      <ChildEditModal
        child={editingChild}
        parentPhone={parentPhone}
        isOpen={editingChild !== null}
        onClose={() => setEditingChild(null)}
      />

      {/* Modal Tambah Profil Anak (Native <dialog> bergaya AdminModal) */}
      <ChildCreateModal
        parentPhone={parentPhone}
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
      />
    </>
  );
}
