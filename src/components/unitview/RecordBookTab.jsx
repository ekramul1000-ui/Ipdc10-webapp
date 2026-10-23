import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import EmptyState from '@/components/EmptyState';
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
import { printSections } from '@/utils/print';
import CardMenu from '@/components/CardMenu';
import { formatDate } from '@/hooks/useLookups';
import DateField from '@/components/DateField';
import ProgramFormSection from '@/components/unitview/ProgramFormSection';
import { getSessionForDate } from '@/lib/session';
import { formatDateShort } from '@/components/unitview/programTypes';
import {
  NotebookText, Plus, Trash2, Printer, Folder, FolderOpen, ChevronLeft, FileText, Pencil,
} from 'lucide-react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Session runs October→September; months are displayed in that order within a session.
const SESSION_MONTH_ORDER = [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8];
const CURRENT_SESSION = getSessionForDate(new Date().toISOString());
const sessionStartYear = (s) => (s ? Number(s.split('-')[0]) : 0);

export default function RecordBookTab({ unitId, unitName, people = [] }) {
  const qc = useQueryClient();
  const records = useQuery({ queryKey: ['unitRecords', unitId], queryFn: () => base44.entities.UnitRecord.list() });
  const activities = useQuery({ queryKey: ['unitActivities', unitId], queryFn: () => base44.entities.UnitActivity.list() });

  const unitRecords = (records.data || []).filter((r) => r.unit_id === unitId);
  const unitActivities = (activities.data || []).filter((a) => a.unit_id === unitId);
  // Combined set: manually added records + saved program forms, filed by date.
  const all = [
    ...unitRecords.map((r) => ({ ...r, _kind: 'record' })),
    ...unitActivities.map((a) => ({ ...a, _kind: 'activity', record_type: a.activity_type || 'program', description: a.notes || '' })),
  ];

  const [session, setSession] = useState(null);
  const [month, setMonth] = useState(null);
  const [modal, setModal] = useState(false);
  const [editRec, setEditRec] = useState(null);
  const [del, setDel] = useState(null);
  const [view, setView] = useState('programs');

  // Reset navigation when unit changes
  useEffect(() => {
    setSession(null); setMonth(null); setView('programs');
  }, [unitId]);

  // Session folders are derived automatically from saved records.
  const sessions = useMemo(() => {
    const set = new Set();
    all.forEach((r) => { if (r.date) set.add(getSessionForDate(r.date)); });
    set.add(CURRENT_SESSION);
    return [...set].filter(Boolean).sort((a, b) => b.localeCompare(a));
  }, [all]);

  const recordsFor = (sess, m) => {
    const y = sessionStartYear(sess);
    const yr = m >= 9 ? y : y + 1;
    return all.filter((r) => {
      if (!r.date) return false;
      const d = new Date(r.date);
      return d.getFullYear() === yr && d.getMonth() === m;
    });
  };

  const remove = async () => {
    try {
      if (del?._kind === 'activity') {
        await base44.entities.UnitActivity.delete(del.id);
        qc.invalidateQueries({ queryKey: ['unitActivities'] });
      } else {
        await base44.entities.UnitRecord.delete(del.id);
        qc.invalidateQueries({ queryKey: ['unitRecords'] });
      }
      toast.success('Entry deleted');
    } catch { toast.error('Failed to delete'); }
    setDel(null);
  };

  // Print one record-book entry: one column, each field as a highlighted
  // heading (Worker Meeting/date, Quran Recitation, Opening Speech, Discussion,
  // Decision, Attendance …) with its content below.
  const printRecord = (r) => {
    const lines = (r.description || r.notes || '').split('\n').map((l) => l.trim()).filter(Boolean);
    const oneCol = [{ key: 'v', header: '' }];
    const hasLabels = lines.some((l) => { const i = l.indexOf(':'); return i > 0 && i <= 30; });
    const sections = [{ heading: 'Date', columns: oneCol, rows: [{ v: formatDate(r.date || '') }] }];
    if (hasLabels) {
      lines.forEach((line) => {
        const idx = line.indexOf(':');
        if (idx > 0 && idx <= 30) {
          sections.push({ heading: line.slice(0, idx).trim(), columns: oneCol, rows: [{ v: line.slice(idx + 1).trim() || '—' }] });
        } else {
          sections[sections.length - 1].rows.push({ v: line });
        }
      });
    } else if (lines.length > 0) {
      sections.push({ heading: 'Description', columns: oneCol, rows: lines.map((l) => ({ v: l })) });
    }
    printSections({ title: `${unitName} — Record Book`, subtitle: r.title, sections });
  };

  if (records.isLoading || activities.isLoading) {
    return <div className="flex h-40 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>;
  }

  // --- Month view: list records in a month ---
  if (session != null && month != null) {
    const items = recordsFor(session, month);
    return (
      <div>
        <div className="mb-3 flex items-center justify-between">
          <button onClick={() => setMonth(null)} className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900">
            <ChevronLeft size={16} /> {session} · {MONTHS[month]}
          </button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="gap-2" onClick={() => printSections({
              title: `${unitName} — ${MONTHS[month]} ${session}`,
              subtitle: `${items.length} record(s)`,
              // One plain-text section per record: title heading, date and
              // details below — no table lines.
              sections: items.map((r) => ({
                heading: r.title.replace(/\s*[—-]\s*\d{4}-\d{2}-\d{2}\s*$/, ''),
                columns: [{ key: 'v', header: '' }],
                rows: [
                  r.date ? { v: formatDateShort(r.date) } : null,
                  ...(r.description || r.notes || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => ({ v: l })),
                ].filter(Boolean),
              })),
            })}><Printer size={15} /> Print</Button>
            <Button size="sm" onClick={() => setModal(true)} className="gap-2"><Plus size={15} /> Add Record</Button>
          </div>
        </div>
        {items.length === 0 ? (
          <EmptyState icon={NotebookText} title={`No records in ${MONTHS[month]} ${session}`} message="Add a record to this month folder." />
        ) : (
          <div className="space-y-2">
            {items.map((r) => (
              <div key={r.id} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${r._kind === 'activity' ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>
                  {r.file_url ? <FileText size={16} /> : <NotebookText size={16} />}
                </div>
                <div className="min-w-0 flex-1">
                  {/* Saved program entries carry the date in the title — show the name only. */}
                  <div className="font-medium text-slate-900">{r.title.replace(/\s*[—-]\s*\d{4}-\d{2}-\d{2}\s*$/, '')}</div>
                  <div className="mt-1 flex gap-2 text-xs text-slate-400">
                    {r.date && <span>{formatDateShort(r.date)}</span>}
                  </div>
                </div>
                {r.file_url && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={r.file_url} target="_blank" rel="noreferrer">View PDF</a>
                  </Button>
                )}
                <CardMenu items={[
                  { label: 'Edit', icon: <Pencil size={14} />, onClick: () => setEditRec(r) },
                  { label: 'Print', icon: <Printer size={14} />, onClick: () => printRecord(r) },
                  { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => setDel(r) },
                ]} />
              </div>
            ))}
          </div>
        )}
        {(modal || editRec) && (
          <RecordModal unitId={unitId} defaultDate={`${sessionStartYear(session)}-${String(month + 1).padStart(2, '0')}-01`} record={editRec}
            onClose={() => { setModal(false); setEditRec(null); }}
            onSaved={() => { qc.invalidateQueries({ queryKey: ['unitRecords'] }); qc.invalidateQueries({ queryKey: ['unitActivities'] }); setModal(false); setEditRec(null); }} />
        )}
        <ConfirmSimple open={!!del} onClose={() => setDel(null)} onConfirm={remove} title={`Delete "${del?.title}"?`} />
      </div>
    );
  }

  // --- Session view: 12 month folders (Oct→Sep) ---
  if (session != null) {
    return (
      <div>
        <div className="mb-3 flex items-center justify-between">
          <button onClick={() => setSession(null)} className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900">
            <ChevronLeft size={16} /> Record Book
          </button>
        </div>
        <h3 className="mb-3 text-sm font-semibold text-slate-700">Session {session}</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {SESSION_MONTH_ORDER.map((idx) => {
            const m = MONTHS[idx];
            const count = recordsFor(session, idx).length;
            return (
              <button key={m} onClick={() => setMonth(idx)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-shadow hover:shadow-md">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700"><Folder size={16} /></div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-800">{m}</div>
                  <div className="text-xs text-slate-500">{count} record(s)</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // --- Records folders view (session list), auto-created from saved records ---
  if (view === 'records' && session == null) {
    const currentCount = all.filter((r) => r.date && getSessionForDate(r.date) === CURRENT_SESSION).length;
    return (
      <div>
        <div className="mb-3 flex items-center justify-between">
          <button onClick={() => { setSession(null); setMonth(null); setView('programs'); }} className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900">
            <ChevronLeft size={16} /> Programs
          </button>
        </div>
        <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <div className="text-sm font-semibold text-emerald-800">Current Session {CURRENT_SESSION}</div>
          <div className="text-xs text-emerald-700">{currentCount} record(s)</div>
        </div>
        <h3 className="mb-3 text-sm font-semibold text-slate-700">Record Book Folders</h3>
        {sessions.length === 0 ? (
          <EmptyState icon={Folder} title="No session folders" message="Session folders are created automatically when you save a form." />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {sessions.map((s) => {
              const count = all.filter((r) => r.date && getSessionForDate(r.date) === s).length;
              return (
                <button key={s} onClick={() => setSession(s)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-shadow hover:shadow-md">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700"><FolderOpen size={16} /></div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-800">{s}</div>
                    <div className="text-xs text-slate-500">{count} record(s)</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // --- Programs view (default): program form cards ---
  return (
    <ProgramFormSection unitId={unitId} unitName={unitName} people={people}
      headerExtra={<Button variant="outline" size="sm" onClick={() => setView('records')} className="gap-1.5"><FolderOpen size={15} /> Records</Button>} />
  );
}

function RecordModal({ unitId, defaultDate, record, onClose, onSaved }) {
  const isEdit = !!record;
  const [form, setForm] = useState(isEdit ? {
    title: record.title || '',
    record_type: record.record_type || record.activity_type || 'activity',
    date: record.date || new Date().toISOString().slice(0, 10),
    description: record.description || record.notes || '',
  } : { title: '', description: '', record_type: 'activity', date: defaultDate || new Date().toISOString().slice(0, 10), notes: '' });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    setSaving(true);
    try {
      if (isEdit && record._kind === 'activity') {
        await base44.entities.UnitActivity.update(record.id, { title: form.title, activity_type: form.record_type, date: form.date, notes: form.description });
      } else if (isEdit) {
        await base44.entities.UnitRecord.update(record.id, { title: form.title, record_type: form.record_type, date: form.date, description: form.description });
      } else {
        await base44.entities.UnitRecord.create({ ...form, unit_id: unitId });
      }
      toast.success(isEdit ? 'Record updated' : 'Record added');
      onSaved();
    } catch { toast.error('Failed to save'); setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>{isEdit ? 'Edit Record' : 'Add Record'}</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div><Label className="mb-1.5">Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="mb-1.5">Type</Label>
              <Select value={form.record_type} onValueChange={(v) => setForm({ ...form, record_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{['meeting', 'activity', 'incident', 'decision', 'other'].map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="mb-1.5">Date</Label><DateField value={form.date} onChange={(v) => setForm({ ...form, date: v })} /></div>
          </div>
          <div><Label className="mb-1.5">Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} /></div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmSimple({ open, onClose, onConfirm, title }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <p className="text-sm text-slate-500">This action cannot be undone.</p>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant="destructive" onClick={onConfirm}>Delete</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}