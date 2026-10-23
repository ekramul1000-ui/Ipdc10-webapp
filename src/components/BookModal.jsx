import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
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

/**
 * Add-book dialog. When `unitId` is provided, the book is locked to that unit
 * (no unit selector shown). Otherwise a unit selector is rendered and required.
 */
export default function BookModal({ book, unitId, units = [], onClose, onSaved }) {
  const editing = !!book;
  const [form, setForm] = useState({
    title: book?.title || '',
    author: book?.author || '',
    isbn: book?.isbn || '',
    category: book?.category || '',
    total_copies: book?.total_copies ?? 1,
    notes: book?.notes || '',
    unit_id: book?.unit_id || unitId || '',
  });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    if (!form.unit_id) { toast.error('Please select a unit'); return; }
    const copies = Number(form.total_copies) || 1;
    setSaving(true);
    try {
      if (editing) {
        await base44.entities.Book.update(book.id, {
          title: form.title, author: form.author, isbn: form.isbn,
          category: form.category, total_copies: copies, notes: form.notes,
        });
        toast.success('Book updated');
      } else {
        await base44.entities.Book.create({
          ...form,
          total_copies: copies,
          available_copies: copies,
          unit_id: form.unit_id,
          status: 'available',
        });
        toast.success('Book added');
      }
      onSaved();
    } catch {
      toast.error(editing ? 'Failed to update book' : 'Failed to add book');
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>{editing ? 'Rename' : 'Add'} Book</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          {!unitId && (
            <div>
              <Label className="mb-1.5">Unit</Label>
              <Select value={form.unit_id} onValueChange={(v) => set('unit_id', v)}>
                <SelectTrigger><SelectValue placeholder="Select unit" /></SelectTrigger>
                <SelectContent>
                  {units.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div><Label className="mb-1.5">Title</Label><Input value={form.title} onChange={(e) => set('title', e.target.value)} autoFocus /></div>
          <div><Label className="mb-1.5">Author</Label><Input value={form.author} onChange={(e) => set('author', e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="mb-1.5">ISBN</Label><Input value={form.isbn} onChange={(e) => set('isbn', e.target.value)} /></div>
            <div><Label className="mb-1.5">Category</Label><Input value={form.category} onChange={(e) => set('category', e.target.value)} /></div>
          </div>
          <div><Label className="mb-1.5">Total Copies</Label><Input type="number" min={1} value={form.total_copies} onChange={(e) => set('total_copies', e.target.value)} /></div>
          <div><Label className="mb-1.5">Notes</Label><Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Add Book'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}