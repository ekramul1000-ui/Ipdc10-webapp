import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import DateField from '@/components/DateField';
import { formatDate } from '@/hooks/useLookups';
import { BookOpen, Gift, Plus, Printer, Trash2, Users } from 'lucide-react';
import { printTable } from '@/utils/print';
import SearchableSelect from '@/components/SearchableSelect';

const todayStr = () => new Date().toISOString().slice(0, 10);

export default function BookDistributionTab({ unitId, unitName, books = [], people = [] }) {
  const qc = useQueryClient();
  const dist = useQuery({ queryKey: ['bookDistributions', unitId], queryFn: () => base44.entities.BookDistribution.list() });
  const list = (dist.data || [])
    .filter((d) => d.unit_id === unitId)
    .sort((a, b) => (b.issue_date || '').localeCompare(a.issue_date || ''));
  const [modal, setModal] = useState(false);
  const [del, setDel] = useState(null);

  const bookName = (id) => books.find((b) => b.id === id)?.title || '—';

  const printDistributions = () => printTable({
    title: `${unitName} — Book Distribution`,
    subtitle: `${list.length} record(s)`,
    columns: [
      { key: 'book', header: 'Book' },
      { key: 'borrower', header: 'Borrower / Recipient' },
      { key: 'phone', header: 'Phone' },
      { key: 'issued', header: 'Issue Date' },
      { key: 'returned', header: 'Return Date' },
      { key: 'type', header: 'Type' },
      { key: 'notes', header: 'Notes' },
    ],
    rows: list.map((d) => ({
      book: bookName(d.book_id),
      borrower: d.borrower_name,
      phone: d.phone || '—',
      issued: d.issue_date ? formatDate(d.issue_date) : '—',
      returned: d.return_date && !d.is_gift ? formatDate(d.return_date) : '—',
      type: d.is_gift ? 'Gift' : 'Borrowed',
      notes: d.notes || '',
    })),
  });

  const remove = async () => {
    try {
      await base44.entities.BookDistribution.delete(del.id);
      const book = books.find((b) => b.id === del.book_id);
      if (book) {
        const remaining = list.filter((d) => d.id !== del.id && d.book_id === del.book_id);
        const patch = { status: remaining.length === 0 ? 'available' : 'unavailable' };
        if (del.is_gift) {
          patch.total_copies = (book.total_copies || 0) + 1;
          patch.available_copies = Math.min(patch.total_copies, (book.available_copies || 0) + 1);
        } else {
          patch.available_copies = Math.min(book.total_copies || 0, (book.available_copies || 0) + 1);
        }
        try { await base44.entities.Book.update(book.id, patch); } catch {}
      }
      qc.invalidateQueries({ queryKey: ['bookDistributions'] });
      qc.invalidateQueries({ queryKey: ['books'] });
      toast.success('Distribution record deleted');
    } catch {
      toast.error('Failed to delete');
    }
    setDel(null);
  };

  if (dist.isLoading) {
    return <div className="flex h-40 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>;
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-700">{list.length} distribution record(s)</h3>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={printDistributions}><Printer size={15} /> Print</Button>
          <Button size="sm" className="gap-2" onClick={() => setModal(true)}><Plus size={15} /> Add Distribution</Button>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={BookOpen} title="No distribution records" message="Log a book given or lent to a borrower or recipient." />
      ) : (
        <div className="space-y-2">
          {list.map((d) => (
            <div key={d.id} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${d.is_gift ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                {d.is_gift ? <Gift size={16} /> : <BookOpen size={16} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-slate-900">{bookName(d.book_id)}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  <span>{d.borrower_name}</span>
                  {d.is_internal && <Badge variant="secondary" className="text-xs">Internal</Badge>}
                  {d.is_gift && <Badge variant="secondary" className="text-xs">Gift</Badge>}
                </div>
                <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                  {d.phone && <span>📞 {d.phone}</span>}
                  {d.issue_date && <span>Issued: {formatDate(d.issue_date)}</span>}
                  {d.return_date && !d.is_gift && <span>Return: {formatDate(d.return_date)}</span>}
                </div>
                {d.notes && <div className="mt-1 text-sm text-slate-500">{d.notes}</div>}
              </div>
              <Button variant="ghost" size="sm" onClick={() => setDel(d)} className="text-rose-600"><Trash2 size={14} /></Button>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <DistributionModal
          unitId={unitId}
          books={books}
          people={people}
          onClose={() => setModal(false)}
          onSaved={() => { qc.invalidateQueries({ queryKey: ['bookDistributions'] }); qc.invalidateQueries({ queryKey: ['books'] }); setModal(false); }}
        />
      )}
      <Dialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Delete distribution record?</DialogTitle></DialogHeader>
          <p className="text-sm text-slate-500">This action cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDel(null)}>Cancel</Button>
            <Button variant="destructive" onClick={remove}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DistributionModal({ unitId, books, people = [], onClose, onSaved }) {
  const [form, setForm] = useState({
    book_id: '', borrower_name: '', phone: '', issue_date: todayStr(), return_date: '', is_gift: false, is_internal: false, notes: '',
  });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Alphabetical manpower options for internal distribution; selecting one fills
  // the recipient name and contact number automatically.
  const manpowerOptions = useMemo(
    () => (people || []).map((p) => ({ value: p.id, label: p.full_name })).filter((o) => o.label).sort((a, b) => a.label.localeCompare(b.label)),
    [people]
  );
  // Only books with copies on hand can be distributed; once a book is fully out
  // (borrowed or given away) it cannot be selected again until returned/removed.
  const availableBooks = useMemo(
    () => (books || []).filter((b) => (b.available_copies ?? 0) > 0),
    [books]
  );
  const pickManpower = (id) => {
    const m = (people || []).find((p) => p.id === id);
    if (m) setForm((f) => ({ ...f, borrower_name: m.full_name, phone: m.phone || '' }));
  };

  const save = async () => {
    if (!form.book_id) { toast.error('Select a book'); return; }
    if (!form.borrower_name.trim()) { toast.error('Borrower / recipient name is required'); return; }
    setSaving(true);
    try {
      await base44.entities.BookDistribution.create({
        ...form,
        unit_id: unitId,
        borrower_name: form.borrower_name.trim(),
        return_date: form.is_gift ? '' : form.return_date,
      });

      const book = books.find((b) => b.id === form.book_id);
      if (book) {
        const patch = { status: 'unavailable' };
        if (form.is_gift) {
          patch.total_copies = Math.max(0, (book.total_copies || 0) - 1);
          patch.available_copies = Math.max(0, (book.available_copies || 0) - 1);
        } else {
          patch.available_copies = Math.max(0, (book.available_copies || 0) - 1);
        }
        try { await base44.entities.Book.update(book.id, patch); } catch {}
      }
      toast.success('Distribution recorded');
      onSaved();
    } catch {
      toast.error('Failed to save');
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>Add Book Distribution</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div>
            <Label className="mb-1.5">Book</Label>
            {availableBooks.length === 0 ? (
              <div className="flex h-9 items-center rounded-md border border-input px-3 text-sm text-slate-400">No books available to distribute (all copies are out).</div>
            ) : (
              <SearchableSelect
                options={availableBooks.map((b) => ({ value: b.id, label: b.title }))}
                value={form.book_id}
                onChange={(v) => set('book_id', v)}
                placeholder="Select book"
              />
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label className="mb-1.5">Borrower / Recipient Name</Label>
              {form.is_internal ? (
                <SearchableSelect
                  options={manpowerOptions}
                  value=""
                  onChange={pickManpower}
                  placeholder="Search manpower…"
                />
              ) : (
                <Input value={form.borrower_name} onChange={(e) => set('borrower_name', e.target.value)} placeholder="Full name" autoFocus />
              )}
              {form.is_internal && form.borrower_name && (
                <p className="mt-1 text-xs text-slate-500">Selected: {form.borrower_name}</p>
              )}
            </div>
            <div>
              <Label className="mb-1.5">Phone Number</Label>
              <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="Contact number" readOnly={form.is_internal} />
            </div>
            <div>
              <Label className="mb-1.5">Issue Date</Label>
              <DateField value={form.issue_date} onChange={(v) => set('issue_date', v)} />
            </div>
            <div>
              <Label className="mb-1.5">Return Date</Label>
              <DateField value={form.return_date} onChange={(v) => set('return_date', v)} disabled={form.is_gift} />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <input type="checkbox" checked={form.is_internal} onChange={(e) => set('is_internal', e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
            <span className="text-sm font-medium text-slate-700">Internal Distribution (recipient from manpower)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <input type="checkbox" checked={form.is_gift} onChange={(e) => set('is_gift', e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
            <span className="text-sm font-medium text-slate-700">Given as a Gift (permanent giveaway — non-returnable)</span>
          </label>
          <div>
            <Label className="mb-1.5">Notes</Label>
            <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}