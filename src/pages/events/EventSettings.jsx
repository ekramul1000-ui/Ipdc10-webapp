import React, { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useEvents } from '@/hooks/useEvents';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import ConfirmDialog from '@/components/ConfirmDialog';
import { toast } from 'sonner';
import { Plus, Trash2, Tags, Settings as SettingsIcon } from 'lucide-react';

export default function EventSettings() {
  const qc = useQueryClient();
  const { categories } = useEvents();
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState(null);
  const [name, setName] = useState('');

  const add = async () => {
    if (!name.trim()) { toast.error('Name required'); return; }
    try { await base44.entities.EventCategory.create({ name: name.trim() }); qc.invalidateQueries({ queryKey: ['eventCategories'] }); toast.success('Category added'); setName(''); setOpen(false); }
    catch { toast.error('Failed'); }
  };
  const remove = async () => {
    try { await base44.entities.EventCategory.delete(del.id); qc.invalidateQueries({ queryKey: ['eventCategories'] }); toast.success('Deleted'); }
    catch { toast.error('Failed'); }
    setDel(null);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Event Settings" subtitle="Manage event categories and module configuration" backTo="/events" />
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Tags size={15} /> Event Categories</h3>
          <Button size="sm" className="gap-2" onClick={() => setOpen(true)}><Plus size={14} /> Add</Button>
        </div>
        {categories.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">No categories yet. Default categories are used when none are defined.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <div key={c.id} className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pl-3 pr-1.5">
                <span className="text-sm text-slate-700">{c.name}</span>
                <Badge variant="secondary" className="text-xs">{c.status}</Badge>
                <button onClick={() => setDel(c)} aria-label="Delete category" className="rounded p-1 text-rose-500 hover:bg-rose-50"><Trash2 size={12} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800"><SettingsIcon size={15} /> Module Information</h3>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <Info label="Entities" value="10 (Events, Registrations, Participants, Attendance, Feedback, Notes, Raffle, Messages, Categories)" />
          <Info label="Public Registration" value="Available for external events" />
          <Info label="Communication" value="Email (SMS provider ready)" />
          <Info label="Access Control" value="Follows existing role-based hierarchy" />
        </dl>
      </div>

      {open && (
        <div className="safe-top safe-bottom fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-5 text-card-foreground" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-3 text-base font-semibold text-foreground">Add Category</h3>
            <Label className="mb-1.5">Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus onKeyDown={(e) => e.key === 'Enter' && add()} />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={add}>Add</Button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog open={!!del} title="Delete category?" description="Events using it keep their value." confirmLabel="Delete" onConfirm={remove} onCancel={() => setDel(null)} />
    </div>
  );
}

function Info({ label, value }) {
  return <div><dt className="text-xs font-medium uppercase text-muted-foreground">{label}</dt><dd className="text-sm text-slate-800">{value}</dd></div>;
}