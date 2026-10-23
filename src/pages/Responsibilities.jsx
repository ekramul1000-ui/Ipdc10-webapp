import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, LEVEL_LABELS, nameById } from '@/hooks/useLookups';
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
} from '@/components/MobileSelect';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { ListChecks, Plus, Pencil, Trash2, Search } from 'lucide-react';

const PRIORITY_COLORS = { low: 'bg-slate-100 text-slate-700', medium: 'bg-amber-100 text-amber-700', high: 'bg-rose-100 text-rose-700' };

export default function Responsibilities() {
  const qc = useQueryClient();
  const { isLoading, responsibilities, roles, sectors } = useLookups();
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [modal, setModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const filtered = responsibilities.filter((r) => {
    if (levelFilter && r.administrative_level !== levelFilter) return false;
    if (search && !r.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleDelete = async () => {
    await base44.entities.Responsibility.delete(deleteTarget.id);
    qc.invalidateQueries({ queryKey: ['responsibilities'] });
    setDeleteTarget(null);
    toast.success('Responsibility deleted');
  };

  return (
    <div>
      <PageHeader
        title="Responsibilities"
        subtitle="Manage responsibilities assignable to roles and individuals"
        actions={<Button onClick={() => setModal({ mode: 'add' })} className="gap-2"><Plus size={16} /> Add Responsibility</Button>}
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search responsibilities…" className="pl-10" />
        </div>
        <Select value={levelFilter || 'all'} onValueChange={(v) => setLevelFilter(v === 'all' ? '' : v)}>
          <SelectTrigger className="sm:w-40"><SelectValue placeholder="All levels" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All levels</SelectItem>
            {Object.entries(LEVEL_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={ListChecks} title="No responsibilities found" message="Add responsibilities to assign to roles." action={<Button onClick={() => setModal({ mode: 'add' })} className="gap-2"><Plus size={16} /> Add Responsibility</Button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-100 text-emerald-700"><ListChecks size={16} /></div>
                  <div>
                    <div className="font-semibold text-slate-900">{r.name}</div>
                    <Badge variant="secondary" className="mt-0.5">{LEVEL_LABELS[r.administrative_level]}</Badge>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" aria-label={`Edit responsibility ${r.name}`} data-icon-btn onClick={() => setModal({ mode: 'edit', item: r })}><Pencil size={14} /></Button>
                  <Button variant="ghost" size="sm" aria-label={`Delete responsibility ${r.name}`} data-icon-btn onClick={() => setDeleteTarget(r)} className="text-rose-600"><Trash2 size={14} /></Button>
                </div>
              </div>
              {r.description && <p className="mt-2 text-sm text-slate-500">{r.description}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Role: {nameById(roles, r.role_id) || '—'}</span>
                <span>Sector: {nameById(sectors, r.sector_id) || '—'}</span>
                <span className={`rounded px-1.5 py-0.5 ${PRIORITY_COLORS[r.priority]}`}>{r.priority}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && <RespModal modal={modal} onClose={() => setModal(null)} onSaved={() => { qc.invalidateQueries({ queryKey: ['responsibilities'] }); setModal(null); }} />}
      <ConfirmDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)} title={`Delete ${deleteTarget?.name}?`} description="This will remove the responsibility." confirmLabel="Delete" onConfirm={handleDelete} />
    </div>
  );
}

function RespModal({ modal, onClose, onSaved }) {
  const { roles, sectors } = useLookups();
  const [form, setForm] = useState({
    name: modal.item?.name || '',
    description: modal.item?.description || '',
    administrative_level: modal.item?.administrative_level || 'state',
    role_id: modal.item?.role_id || '',
    sector_id: modal.item?.sector_id || '',
    priority: modal.item?.priority || 'medium',
    status: modal.item?.status || 'active',
  });
  const [saving, setSaving] = useState(false);
  const levelRoles = roles.filter((r) => r.administrative_level === form.administrative_level);

  const save = async () => {
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      if (modal.mode === 'edit') await base44.entities.Responsibility.update(modal.item.id, form);
      else await base44.entities.Responsibility.create(form);
      toast.success(`Responsibility ${modal.mode === 'edit' ? 'updated' : 'created'}`);
      onSaved();
    } catch { toast.error('Failed to save'); setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>{modal.mode === 'edit' ? 'Edit Responsibility' : 'Add Responsibility'}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div><Label className="mb-1.5">Responsibility Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus /></div>
          <div><Label className="mb-1.5">Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} /></div>
          <div>
            <Label className="mb-1.5">Administrative Level</Label>
            <Select value={form.administrative_level} onValueChange={(v) => setForm({ ...form, administrative_level: v, role_id: '' })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(LEVEL_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label className="mb-1.5">Role</Label>
            <Select value={form.role_id} onValueChange={(v) => setForm({ ...form, role_id: v })}>
              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
              <SelectContent>{levelRoles.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label className="mb-1.5">Sector</Label>
            <Select value={form.sector_id} onValueChange={(v) => setForm({ ...form, sector_id: v })}>
              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
              <SelectContent>{sectors.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="mb-1.5">Priority</Label>
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="high">High</SelectItem></SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1.5">Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}