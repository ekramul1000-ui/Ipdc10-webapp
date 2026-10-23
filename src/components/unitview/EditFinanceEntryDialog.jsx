import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import DateField from '@/components/DateField';
import { toast } from 'sonner';

// Edit dialog for one saved financial entry (regular contribution, other
// contribution, or expenditure) from the Unit Financial records view.
export default function EditFinanceEntryDialog({ entry, people = [], onClose, onSaved }) {
  const qc = useQueryClient();
  const kind = entry?._kind;
  const personName = (id) => people.find((p) => p.id === id)?.full_name || '—';

  const initial = () => {
    if (kind === 'contribution') {
      return { amount: entry.amount ?? '', date: entry.date || '', type: entry.type || 'BM', receipt: (entry.detail || '').replace(/^Receipt:\s*/, '') };
    }
    if (kind === 'other') {
      return { name: entry.title || '', contributed_for: entry.detail || '', amount: entry.amount ?? '', date: entry.date || '', notes: '' };
    }
    return { title: entry.title || '', amount: Math.abs(Number(entry.amount)) || '', date: entry.date || '', category: entry.detail || '' };
  };
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      if (kind === 'contribution') {
        await base44.entities.UnitContribution.update(entry.id, {
          amount: Number(form.amount) || 0, date: form.date, contribution_type: form.type, receipt_number: form.receipt,
        });
      } else if (kind === 'other') {
        await base44.entities.OtherContribution.update(entry.id, {
          contributor_name: form.name, contributed_for: form.contributed_for,
          amount: form.amount === '' ? null : Number(form.amount), date: form.date, notes: form.notes,
        });
      } else {
        await base44.entities.UnitFinance.update(entry.id, {
          title: form.title, amount: Number(form.amount) || 0, date: form.date, category: form.category,
        });
      }
      toast.success('Entry updated');
      ['unitContributions', 'otherContributions', 'unitFinance'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      onSaved();
    } catch {
      toast.error('Failed to save');
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Entry</DialogTitle>
          <p className="text-xs text-muted-foreground">
            {kind === 'contribution' ? `Regular contribution — ${personName(entry.manpower_id)}` : kind === 'other' ? 'Other contribution' : 'Expenditure'}
          </p>
        </DialogHeader>
        <div className="space-y-3 py-2">
          {kind === 'contribution' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div><Label className="mb-1.5">Amount</Label><Input type="number" value={form.amount} onChange={(e) => set('amount', e.target.value)} /></div>
                <div><Label className="mb-1.5">Date</Label><DateField value={form.date} onChange={(v) => set('date', v)} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label className="mb-1.5">Contributed In</Label><Input value={form.type} onChange={(e) => set('type', e.target.value)} /></div>
                <div><Label className="mb-1.5">Receipt No.</Label><Input value={form.receipt} onChange={(e) => set('receipt', e.target.value)} /></div>
              </div>
            </>
          ) : kind === 'other' ? (
            <>
              <div><Label className="mb-1.5">Contributor Name</Label><Input value={form.name} onChange={(e) => set('name', e.target.value)} /></div>
              <div><Label className="mb-1.5">Contributed For</Label><Input value={form.contributed_for} onChange={(e) => set('contributed_for', e.target.value)} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label className="mb-1.5">Amount</Label><Input type="number" value={form.amount} onChange={(e) => set('amount', e.target.value)} /></div>
                <div><Label className="mb-1.5">Date</Label><DateField value={form.date} onChange={(v) => set('date', v)} /></div>
              </div>
              <div><Label className="mb-1.5">Note</Label><Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} /></div>
            </>
          ) : (
            <>
              <div><Label className="mb-1.5">Title</Label><Input value={form.title} onChange={(e) => set('title', e.target.value)} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label className="mb-1.5">Amount</Label><Input type="number" value={form.amount} onChange={(e) => set('amount', e.target.value)} /></div>
                <div><Label className="mb-1.5">Date</Label><DateField value={form.date} onChange={(v) => set('date', v)} /></div>
              </div>
              <div><Label className="mb-1.5">Category</Label><Input value={form.category} onChange={(e) => set('category', e.target.value)} /></div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}