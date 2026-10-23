import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, nameById } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/MobileSelect';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Building2, Plus, Pencil, Trash2, Search, Phone, MapPin, Mail, Users } from 'lucide-react';

export default function Centers() {
  const qc = useQueryClient();
  const { isLoading: lookupsLoading, units } = useLookups();
  const centers = useQuery({ queryKey: ['centers'], queryFn: () => base44.entities.Center.list() });
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const all = centers.data || [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter((c) => [c.name, c.code, c.type, c.in_charge, c.address, nameById(units, c.unit_id)].join(' ').toLowerCase().includes(q));
  }, [all, search, units]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await base44.entities.Center.delete(deleteTarget.id);
      qc.invalidateQueries({ queryKey: ['centers'] });
      toast.success('Center deleted');
    } catch { toast.error('Failed to delete'); }
    setDeleteTarget(null);
  };

  if (lookupsLoading || centers.isLoading) {
    return <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>;
  }

  return (
    <div>
      <PageHeader
        title="Centers"
        subtitle="Record and manage all your centers"
        actions={<Button onClick={() => setModal({ mode: 'add' })} className="gap-2"><Plus size={16} /> Add Center</Button>}
      />

      <div className="mb-4 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search centers…" className="pl-10 sm:max-w-md" />
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Building2} title="No centers yet" message="Add your first center to start recording." action={<Button onClick={() => setModal({ mode: 'add' })} className="gap-2"><Plus size={16} /> Add Center</Button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => (
            <div key={c.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 hover:shadow-md">
              <div className="flex items-start gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-teal-100 text-teal-700"><Building2 size={20} /></div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">{c.name}</div>
                  <div className="text-sm text-slate-500">{c.code ? `Code: ${c.code}` : '—'}{c.type ? ` · ${c.type}` : ''}</div>
                </div>
                {c.status === 'inactive' && <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700">Inactive</span>}
              </div>
              <div className="mt-3 space-y-1 text-xs text-slate-500">
                <div className="flex items-center gap-1.5"><Users size={13} className="shrink-0" /> {nameById(units, c.unit_id) || 'No unit'}{c.in_charge ? ` · ${c.in_charge}` : ''}</div>
                <div className="flex items-center gap-1.5"><MapPin size={13} className="shrink-0" /> <span className="truncate">{c.address || 'No address'}</span></div>
                <div className="flex items-center gap-1.5"><Phone size={13} className="shrink-0" /> {c.phone || '—'}</div>
                <div className="flex items-center gap-1.5"><Mail size={13} className="shrink-0" /> <span className="truncate">{c.email || '—'}</span></div>
                {c.capacity ? <div>Capacity: {c.capacity}</div> : null}
              </div>
              <div className="mt-4 flex items-center gap-1 border-t border-slate-100 pt-3">
                <Button variant="ghost" size="sm" onClick={() => setModal({ mode: 'edit', item: c })} className="gap-1.5"><Pencil size={15} /> Edit</Button>
                <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(c)} className="ml-auto gap-1.5 text-rose-600 hover:text-rose-700"><Trash2 size={15} /> Delete</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <CenterModal item={modal.item} units={units} onClose={() => setModal(null)} onSaved={() => { qc.invalidateQueries({ queryKey: ['centers'] }); setModal(null); }} />
      )}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.name}?`}
        description="This will permanently remove the center."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </div>
  );
}

function CenterModal({ item, units, onClose, onSaved }) {
  const isEdit = !!item;
  const [form, setForm] = useState({
    name: item?.name || '', code: item?.code || '', unit_id: item?.unit_id || '', address: item?.address || '',
    phone: item?.phone || '', email: item?.email || '', capacity: item?.capacity || '', type: item?.type || '',
    in_charge: item?.in_charge || '', status: item?.status || 'active', notes: item?.notes || '',
  });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    const payload = { ...form };
    if (payload.capacity === '') payload.capacity = null;
    if (payload.email === '') payload.email = null;
    if (payload.unit_id === '') payload.unit_id = null;
    try {
      if (isEdit) await base44.entities.Center.update(item.id, payload);
      else await base44.entities.Center.create(payload);
      toast.success(`Center ${isEdit ? 'updated' : 'created'}`);
      onSaved();
    } catch { toast.error('Failed to save'); setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>{isEdit ? 'Edit Center' : 'Add Center'}</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div><Label className="mb-1.5">Center Name</Label><Input value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="mb-1.5">Code</Label><Input value={form.code} onChange={(e) => set('code', e.target.value)} /></div>
            <div><Label className="mb-1.5">Center Type</Label><Input value={form.type} onChange={(e) => set('type', e.target.value)} placeholder="e.g. Training, Office" /></div>
          </div>
          <div>
            <Label className="mb-1.5">Unit</Label>
            <Select value={form.unit_id || 'none'} onValueChange={(v) => set('unit_id', v === 'none' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Select unit" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No unit</SelectItem>
                {units.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label className="mb-1.5">In Charge</Label><Input value={form.in_charge} onChange={(e) => set('in_charge', e.target.value)} /></div>
          <div><Label className="mb-1.5">Address</Label><Textarea value={form.address} onChange={(e) => set('address', e.target.value)} rows={2} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="mb-1.5">Phone</Label><Input value={form.phone} onChange={(e) => set('phone', e.target.value)} /></div>
            <div><Label className="mb-1.5">Email</Label><Input value={form.email} onChange={(e) => set('email', e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="mb-1.5">Capacity</Label><Input type="number" value={form.capacity} onChange={(e) => set('capacity', e.target.value)} /></div>
            <div>
              <Label className="mb-1.5">Status</Label>
              <Select value={form.status} onValueChange={(v) => set('status', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent>
              </Select>
            </div>
          </div>
          <div><Label className="mb-1.5">Notes</Label><Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}