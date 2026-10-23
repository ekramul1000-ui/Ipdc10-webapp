import React from 'react';
import SimpleCatalog from '@/components/SimpleCatalog';
import { FolderTree } from 'lucide-react';

export default function Sectors() {
  return (
    <SimpleCatalog
      entity="Sector"
      title="Sectors"
      subtitle="Manage organizational sectors"
      icon={FolderTree}
      accentClass="bg-emerald-100 text-emerald-700"
    />
  );
}