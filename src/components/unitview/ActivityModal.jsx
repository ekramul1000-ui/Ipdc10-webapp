import React, { useState } from 'react';
import DateField from '@/components/DateField';
import { formatDate } from '@/hooks/useLookups';
import { base44 } from '@/api/base44Client';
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

const ACTIVITY_TYPES = [
  { key: 'worker_meeting', label: 'Worker Meeting' },
  { key: 'group_study', label: 'Group Study' },
  { key: 'quran_memorization_tajweed', label: 'Quran Memorization & Tajweed' },
  { key: 'dawah_program', label: 'Dawah Program' },
  { key: 'dawah_group', label: 'Dawah Group' },
  { key: 'others', label: 'Others' },
];
const ACTIVITY_LABEL = Object.fromEntries(ACTIVITY_TYPES.map((t) => [t.key, t.label]));

const NOTE_SECTIONS = [
  { key: 'quran_recitation', label: 'Quran Recitation' },
  { key: 'opening_speech', label: 'Opening Speech' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'decisions', label: 'Decisions' },
  { key: 'others', label: 'Others' },
];

export default function ActivityModal({ unitId, presetType, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: '',
    activity_type: presetType || 'worker_meeting',
    activity_number: '',
    date: new Date().toISOString().slice(0, 10),
  });
  const [notes, setNotes] = useState({
    quran_recitation: '', opening_speech: '', attendance: '', decisions: '', others: '',
  });
  const [saving, setSaving] = useState(false);

  const buildNotesString = () =>
    NOTE_SECTIONS.map((s) => `${s.label}: ${notes[s.key] || '—'}`).join('\n');

  const save = async () => {
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    setSaving(true);

    // 1. Save the activity itself
    let activity;
    try {
      activity = await base44.entities.UnitActivity.create({
        title: form.title,
        activity_type: form.activity_type,
        activity_number: form.activity_number === '' ? null : Number(form.activity_number),
        date: form.date,
        unit_id: unitId,
        notes: buildNotesString(),
      });
    } catch {
      toast.error('Failed to save activity');
      setSaving(false);
      return;
    }

    // 2. Generate a PDF of the structured notes and store it in the Record Book (month folder)
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.setTextColor(17, 24, 39);
      doc.text(form.title, 14, 20);
      doc.setFontSize(10);
      doc.setTextColor(120);
      const meta = `${ACTIVITY_LABEL[form.activity_type]}  ·  ${formatDate(form.date)}${form.activity_number !== '' ? `  ·  No. ${form.activity_number}` : ''}`;
      doc.text(meta, 14, 28);
      doc.setTextColor(40);
      let y = 42;
      NOTE_SECTIONS.forEach((s) => {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.text(s.label, 14, y);
        y += 7;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        const lines = doc.splitTextToSize(notes[s.key] || '—', 180);
        doc.text(lines, 14, y);
        y += lines.length * 5 + 7;
      });
      const blob = doc.output('blob');
      const file = new File([blob], `${(form.title || 'activity').replace(/[^a-z0-9]+/gi, '_')}.pdf`, { type: 'application/pdf' });
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      await base44.entities.UnitRecord.create({
        title: `Activity: ${form.title}`,
        description: `${ACTIVITY_LABEL[form.activity_type]} · ${formatDate(form.date)}`,
        unit_id: unitId,
        record_type: 'activity',
        date: form.date,
        notes: buildNotesString(),
        file_url,
        activity_id: activity.id,
      });
    } catch {
      toast.warning('Activity saved, but the notes PDF could not be stored in the record book.');
    }

    toast.success('Activity added');
    onSaved();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Add Activity</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div><Label className="mb-1.5">Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus /></div>
          <div><Label className="mb-1.5">Activity Type</Label>
            <Select value={form.activity_type} onValueChange={(v) => setForm({ ...form, activity_type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ACTIVITY_TYPES.map((t) => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="mb-1.5">Number of Activity</Label><Input type="number" min="0" value={form.activity_number} onChange={(e) => setForm({ ...form, activity_number: e.target.value })} /></div>
            <div><Label className="mb-1.5">Date of Activity</Label><DateField value={form.date} onChange={(v) => setForm({ ...form, date: v })} /></div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 text-sm font-semibold text-slate-700">Notes</div>
            <div className="space-y-3">
              {NOTE_SECTIONS.map((s) => (
                <div key={s.key}>
                  <Label className="mb-1 font-bold text-slate-800">{s.label}</Label>
                  <Textarea
                    value={notes[s.key]}
                    onChange={(e) => setNotes({ ...notes, [s.key]: e.target.value })}
                    rows={2}
                    placeholder={`Enter ${s.label.toLowerCase()} details…`}
                  />
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">On save, these notes are generated as a PDF and stored in this activity&rsquo;s month folder in the Record Book.</p>
          </div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}