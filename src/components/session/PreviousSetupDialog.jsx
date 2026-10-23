import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { LEVEL_LABELS } from '@/hooks/useLookups';
import { Pencil, Trash2, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { printSessionSetup } from '@/components/session/printSession';

const LEVEL_ORDER = ['central', 'state', 'zone', 'unit', 'all'];

export default function PreviousSetupDialog({ open, onClose, onEdit, roles, manpowers }) {
  const qc = useQueryClient();
  const savedQ = useQuery({
    queryKey: ['savedSetups'],
    queryFn: () => base44.entities.SavedSetup.list(),
    enabled: open,
  });
  const assignmentsQ = useQuery({
    queryKey: ['sessionAssignments', 'all'],
    queryFn: () => base44.entities.SessionAssignment.list(),
    enabled: open,
  });

  const saved = savedQ.data || [];
  const assignments = assignmentsQ.data || [];

  // Group saved setups by level, then by session.
  const groups = React.useMemo(() => {
    const byLevel = {};
    saved.forEach((s) => {
      const lvl = s.level || 'all';
      if (!byLevel[lvl]) byLevel[lvl] = {};
      if (!byLevel[lvl][s.session]) byLevel[lvl][s.session] = [];
      byLevel[lvl][s.session].push(s);
    });
    return LEVEL_ORDER.filter((l) => byLevel[l]).map((l) => ({ level: l, sessions: byLevel[l] }));
  }, [saved]);

  const handleDelete = async (item) => {
    try {
      // Remove the saved bookmark and its assignments for that session+level.
      const mine = assignments.filter((a) => a.session === item.session && (item.level === 'all' || a.level === item.level));
      await Promise.all(mine.map((a) => base44.entities.SessionAssignment.delete(a.id)));
      await base44.entities.SavedSetup.delete(item.id);
      qc.invalidateQueries({ queryKey: ['savedSetups'] });
      qc.invalidateQueries({ queryKey: ['sessionAssignments'] });
      toast.success('Setup deleted');
    } catch {
      toast.error('Failed to delete setup');
    }
  };

  const handlePrint = (item) => {
    const levels = item.level === 'all' ? ['all'] : [item.level];
    const mine = assignments.filter((a) => a.session === item.session);
    printSessionSetup({ session: item.session, levels, roles, assignments: mine, manpowers });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Previous Setups</DialogTitle></DialogHeader>
        <div className="py-2">
          {groups.length === 0 ? (
            <p className="text-sm text-muted-foreground">No saved setups yet. Use "Save New Setup" to store one.</p>
          ) : (
            <div className="max-h-[60vh] space-y-4 overflow-auto">
              {groups.map((g) => (
                <div key={g.level}>
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {g.level === 'all' ? 'All Levels' : LEVEL_LABELS[g.level]}
                  </div>
                  {Object.entries(g.sessions).sort((a, b) => b[0].localeCompare(a[0])).map(([session, items]) => (
                    <div key={session} className="mb-2 rounded-lg border border-border p-2">
                      <div className="mb-1 text-sm font-medium text-foreground">{session}</div>
                      {items.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-2 py-1">
                          <div className="min-w-0">
                            <span className="truncate text-sm">{item.title || session}</span>
                          </div>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" data-icon-btn aria-label="Edit setup" onClick={() => { onEdit(item); onClose(); }}><Pencil size={14} /></Button>
                            <Button variant="ghost" size="sm" data-icon-btn aria-label="Print setup" onClick={() => handlePrint(item)}><Printer size={14} /></Button>
                            <Button variant="ghost" size="sm" data-icon-btn aria-label="Delete setup" className="text-rose-600" onClick={() => handleDelete(item)}><Trash2 size={14} /></Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex justify-end"><Button variant="outline" onClick={onClose}>Close</Button></div>
      </DialogContent>
    </Dialog>
  );
}