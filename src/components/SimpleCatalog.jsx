import React, { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2 } from 'lucide-react';

// Reusable catalog page for simple name/description/status entities.
export default function SimpleCatalog({ entity, title, subtitle, icon: Icon, accentClass }) {
  const qc = useQueryClient();
  const [items, setItems] = useState(null);
  const [modal, setModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    base44.entities[entity].list().then(setItems);
  }, [entity]);

  if (!items) {
    return <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>;
  }

  const refresh = async () => {
    const data = await base44.entities[entity].list();
    setItems(data);
  };

  const handleDelete = async () => {
    await base44.entities[entity].delete(deleteTarget.id);
    refresh();
    setDeleteTarget(null);
    toast.success('Deleted');
  };

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={<Button onClick={() => setModal({ mode: 'add' })} className="gap-2"><Plus size={16} /> Add</Button>}
      />

      {items.length === 0 ? (
        <EmptyState icon={Icon} title={`No ${title.toLowerCase()} yet`} message={`Add your first ${title.toLowerCase().replace(/s$/, '')}.`} action={<Button onClick={() => setModal({ mode: 'add' })} className="gap-2"><Plus size={16} /> Add</Button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => (
            <div key={it.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className={`grid h-9 w-9 place-items-center rounded-lg ${accentClass}`}><Icon size={16} /></div>
                  <div>
                    <div className="font-semibold text-slate-900">{it.name}</div>
                    <span className={`rounded px-1.5 py-0.5 text-xs ${it.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{it.status}</span>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setModal({ mode: 'edit', item: it })}><Pencil size={14} /></Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(it)} className="text-rose-600"><Trash2 size={14} /></Button>
                </div>
              </div>
              {it.description && <p className="mt-2 text-sm text-slate-500">{it.description}</p>}
            </div>
          ))}
        </div>
      )}

      {modal && (
        <CatalogModal entity={entity} modal={modal} onClose={() => setModal(null)} onSaved={() => { refresh(); setModal(null); }} />
      )}
      <ConfirmDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)} title={`Delete ${deleteTarget?.name}?`} description="This action cannot be undone." confirmLabel="Delete" onConfirm={handleDelete} />
    </div>
  );
}

function CatalogModal({ entity, modal, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: modal.item?.name || '',
    description: modal.item?.description || '',
    status: modal.item?.status || 'active',
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      if (modal.mode === 'edit') await base44.entities[entity].update(modal.item.id, form);
      else await base44.entities[entity].create(form);
      toast.success('Saved');
      onSaved();
    } catch { toast.error('Failed to save'); setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>{modal.mode === 'edit' ? 'Edit' : 'Add'}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div><Label className="mb-1.5">Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus /></div>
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