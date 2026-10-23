import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Pencil, Trash2, Users } from 'lucide-react';
import CardMenu from '@/components/CardMenu';

export default function SavedMeetingGroups({ groups = [], onClose, onChanged, onEdit }) {
  const [busy, setBusy] = useState(false);

  const remove = async (g) => {
    setBusy(true);
    try {
      await base44.entities.MeetingGroup.delete(g.id);
      toast.success('Group removed');
      onChanged();
    } catch {
      toast.error('Failed to remove');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Saved meeting groups</DialogTitle>
        </DialogHeader>
        {groups.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">No saved meeting groups yet.</p>
        ) : (
          <div className="space-y-2 py-2">
            {groups.map((g) => {
              return (
                <div key={g.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2">
                  <Users size={15} className="shrink-0 text-slate-400" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{g.name}</span>
                  <CardMenu items={[
                    { label: 'Edit', icon: <Pencil size={14} />, onClick: () => onEdit(g) },
                    { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => remove(g) },
                  ]} />
                </div>
              );
            })}
          </div>
        )}
        <div className="flex justify-end pt-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}