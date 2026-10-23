import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { seedDefaultManpowerStatuses } from '@/lib/seedDefaults';
import { useLookups, nameById } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Tags, Plus, Pencil, Trash2, ChevronRight } from 'lucide-react';
import CardMenu from '@/components/CardMenu';

export default function ManpowerTypes() {
  const navigate = useNavigate();
  const { states } = useLookups();
  const [types, setTypes] = useState(null);
  const [manpower, setManpower] = useState([]);
  const [modal, setModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const refresh = async () => {
    const [t, m] = await Promise.all([base44.entities.ManpowerType.list(), base44.entities.Manpower.list()]);
    setTypes(t); setManpower(m);
  };
  useEffect(() => { refresh(); }, []);

  // Ensure the four default statuses exist (stored in the database so they persist across hosting).
  useEffect(() => {
    seedDefaultManpowerStatuses().then((n) => { if (n) refresh(); }).catch(() => {});
  }, []);

  if (!types) {
    return <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>;
  }

  const breakdown = (typeId) => {
    const members = manpower.filter((p) => p.manpower_type_id === typeId);
    const map = {};
    members.forEach((p) => { const sid = p.state_id || 'none'; map[sid] = (map[sid] || 0) + 1; });
    return Object.entries(map)
      .map(([sid, count]) => ({ name: sid === 'none' ? 'Unassigned' : (nameById(states, sid) || '—'), count }))
      .sort((a, b) => b.count - a.count);
  };

  const handleDelete = async () => {
    await base44.entities.ManpowerType.delete(deleteTarget.id);
    setDeleteTarget(null); refresh(); toast.success('Deleted');
  };

  return (
    <div>
      <PageHeader
        title="Manpower Status"
        subtitle="Manpower counts by status, grouped by state"
        actions={<Button onClick={() => setModal({ mode: 'add' })} className="gap-2"><Plus size={16} /> Add</Button>}
      />

      {types.length === 0 ? (
        <EmptyState icon={Tags} title="No manpower statuses yet" message="Add your first status." action={<Button onClick={() => setModal({ mode: 'add' })} className="gap-2"><Plus size={16} /> Add</Button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...types].sort((a, b) => (a.hierarchy_order ?? 9999) - (b.hierarchy_order ?? 9999)).map((it) => {
            const rows = breakdown(it.id);
            const total = rows.reduce((s, r) => s + r.count, 0);
            return (
              <div key={it.id} onClick={() => navigate(`/manpower-status/${it.id}`)} className="group cursor-pointer rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-700"><Tags size={16} /></div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <div className="truncate font-semibold text-slate-900">{it.name}</div>
                        {it.hierarchy_order != null && <Badge variant="outline" className="shrink-0 text-[10px]">#{it.hierarchy_order}</Badge>}
                      </div>
                      <div className="text-xs text-slate-500">{total} manpower</div>
                    </div>
                  </div>
                  <div onClick={(e) => e.stopPropagation()}>
                    <CardMenu items={[
                      { label: 'Edit', icon: <Pencil size={14} />, onClick: () => setModal({ mode: 'edit', item: it }) },
                      { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => setDeleteTarget(it) },
                    ]} />
                  </div>
                </div>
                <div className="mt-3">
                  {rows.length === 0 ? (
                    <div className="text-xs text-slate-400">No members assigned</div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {rows.map((r) => (
                        <span key={r.name} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{r.name}: {r.count}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="mt-3 flex items-center gap-1 text-xs font-medium text-slate-500 group-hover:text-slate-800">View details <ChevronRight size={13} /></div>
              </div>
            );
          })}
        </div>
      )}

      {modal && <TypeModal modal={modal} existing={types || []} onClose={() => setModal(null)} onSaved={() => { refresh(); setModal(null); }} />}
      <ConfirmDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)} title={`Delete ${deleteTarget?.name}?`} description="This action cannot be undone." confirmLabel="Delete" onConfirm={handleDelete} />
    </div>
  );
}

function TypeModal({ modal, existing = [], onClose, onSaved }) {
  const [form, setForm] = useState({ name: modal.item?.name || '', description: modal.item?.description || '', status: modal.item?.status || 'active', hierarchy_order: modal.item?.hierarchy_order ?? '' });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    const dup = existing.find((t) => t.name.trim().toLowerCase() === form.name.trim().toLowerCase() && t.id !== modal.item?.id);
    if (dup) { toast.error('A status with that name already exists'); return; }
    setSaving(true);
    try {
      const payload = { ...form, hierarchy_order: form.hierarchy_order === '' ? null : Number(form.hierarchy_order) };
      if (modal.mode === 'edit') await base44.entities.ManpowerType.update(modal.item.id, payload);
      else await base44.entities.ManpowerType.create(payload);
      toast.success('Saved'); onSaved();
    } catch { toast.error('Failed to save'); setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>{modal.mode === 'edit' ? 'Edit' : 'Add'} Status</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div><Label className="mb-1.5">Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus /></div>
          <div><Label className="mb-1.5">Hierarchy Order (1 = highest)</Label><Input type="number" min="1" value={form.hierarchy_order} onChange={(e) => setForm({ ...form, hierarchy_order: e.target.value })} placeholder="e.g. 5" /></div>
          <div><Label className="mb-1.5">Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} /></div>
          <div>
            <Label className="mb-1.5">Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}