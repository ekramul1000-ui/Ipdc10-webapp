import React, { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { base44 } from '@/api/base44Client';
import { useLookups, LEVEL_LABELS } from '@/hooks/useLookups';
import { seedDefaultRoles } from '@/lib/seedDefaults';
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
import { Briefcase, Plus, Pencil, Trash2, GripVertical } from 'lucide-react';
import CardMenu from '@/components/CardMenu';

export default function Roles() {
  const qc = useQueryClient();
  const { isLoading, roles, sectors } = useLookups();
  const [filter, setFilter] = useState('');
  const [modal, setModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reordering, setReordering] = useState(false);

  useEffect(() => {
    seedDefaultRoles().then((n) => {
      if (n > 0) qc.invalidateQueries({ queryKey: ['roles'] });
    }).catch(() => {});
  }, []);

  const filtered = filter ? roles.filter((r) => r.administrative_level === filter) : roles;

  const handleDelete = async () => {
    await base44.entities.Role.delete(deleteTarget.id);
    qc.invalidateQueries({ queryKey: ['roles'] });
    setDeleteTarget(null);
    toast.success('Role deleted');
  };

  // Persist a sequential sort_order for the visible list; this order then
  // applies to every role dropdown (session setup, manpower form, …).
  const persistOrder = async (nextList) => {
    setReordering(true);
    try {
      await base44.entities.Role.bulkUpdate(
        nextList.map((r, i) => ({ id: r.id, sort_order: i }))
      );
      qc.invalidateQueries({ queryKey: ['roles'] });
    } catch {
      toast.error('Failed to save order');
    } finally {
      setReordering(false);
    }
  };

  const onDragEnd = (result) => {
    if (!result.destination || result.destination.index === result.source.index) return;
    const next = [...filtered];
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    persistOrder(next);
  };

  return (
    <div>
      <PageHeader
        title="Roles"
        subtitle="Drag to reorder — applies to every role dropdown"
        actions={
          <>
            <Select value={filter || 'all'} onValueChange={(v) => setFilter(v === 'all' ? '' : v)}>
              <SelectTrigger className="w-40"><SelectValue placeholder="All levels" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All levels</SelectItem>
                {Object.entries(LEVEL_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button onClick={() => setModal({ mode: 'add' })} className="gap-2"><Plus size={16} /> Add Role</Button>
          </>
        }
      />

      {isLoading ? (
        <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={Briefcase} title="No roles found" message="Create roles for each administrative level." action={<Button onClick={() => setModal({ mode: 'add' })} className="gap-2"><Plus size={16} /> Add Role</Button>} />
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="roles">
            {(provided) => (
              <div ref={provided.innerRef} {...provided.droppableProps} className={`space-y-1.5 ${reordering ? 'opacity-70' : ''}`}>
                {filtered.map((r, index) => (
                  <Draggable key={r.id} draggableId={r.id} index={index}>
                    {(dragProvided, snapshot) => (
                      <div
                        ref={dragProvided.innerRef}
                        {...dragProvided.draggableProps}
                        className={`flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 ${snapshot.isDragging ? 'shadow-md ring-1 ring-ring' : ''}`}
                      >
                        <span {...dragProvided.dragHandleProps} className="cursor-grab text-muted-foreground active:cursor-grabbing" aria-label="Drag to reorder">
                          <GripVertical size={15} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-foreground">{r.name}</div>
                        </div>
                        <Badge variant="secondary" className="shrink-0 text-[11px]">{LEVEL_LABELS[r.administrative_level]}</Badge>
                        <div className="shrink-0">
                          <CardMenu items={[
                            { label: 'Edit', icon: <Pencil size={14} />, onClick: () => setModal({ mode: 'edit', item: r }) },
                            { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => setDeleteTarget(r) },
                          ]} />
                        </div>
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      )}

      {modal && <RoleModal modal={modal} onClose={() => setModal(null)} onSaved={() => { qc.invalidateQueries({ queryKey: ['roles'] }); setModal(null); }} />}
      <ConfirmDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)} title={`Delete ${deleteTarget?.name}?`} description="This will remove the role. Assigned manpower will lose this role." confirmLabel="Delete" onConfirm={handleDelete} />
    </div>
  );
}

function RoleModal({ modal, onClose, onSaved }) {
  const { sectors } = useLookups();
  const [form, setForm] = useState({
    name: modal.item?.name || '',
    administrative_level: modal.item?.administrative_level || 'state',
    description: modal.item?.description || '',
    sector_id: modal.item?.sector_id || '',
    status: modal.item?.status || 'active',
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      if (modal.mode === 'edit') await base44.entities.Role.update(modal.item.id, form);
      else await base44.entities.Role.create(form);
      toast.success(`Role ${modal.mode === 'edit' ? 'updated' : 'created'}`);
      onSaved();
    } catch { toast.error('Failed to save'); setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>{modal.mode === 'edit' ? 'Edit Role' : 'Add Role'}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div><Label className="mb-1.5">Role Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus /></div>
          <div>
            <Label className="mb-1.5">Administrative Level</Label>
            <Select value={form.administrative_level} onValueChange={(v) => setForm({ ...form, administrative_level: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(LEVEL_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label className="mb-1.5">Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} /></div>
          <div>
            <Label className="mb-1.5">Sector</Label>
            <Select value={form.sector_id} onValueChange={(v) => setForm({ ...form, sector_id: v })}>
              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
              <SelectContent>{sectors.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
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
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}