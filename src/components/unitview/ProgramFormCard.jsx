import React from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import DateField from '@/components/DateField';
import MultiSelectFilter from '@/components/MultiSelectFilter';
import { NotebookText, Printer, Trash2 } from 'lucide-react';
import { PROGRAM_LABEL, FIELD_DEFS, uid, formatDateShort } from '@/components/unitview/programTypes';

// One independently visible program form: header (unit / program / date),
// unchanged body fields, and a footer with Save + per-form Print.
export default function ProgramFormCard({ unitName, form, people = [], saving, onChange, onSave, onPrint, onDelete }) {
  const attendance = form.attendance || [];
  const label = PROGRAM_LABEL[form.programType] || form.programType;

  // Attendants are chosen in one multi-select; each selected person becomes a row.
  const withId = attendance.filter((a) => a.manpower_id);
  const selectedIds = withId.map((a) => a.manpower_id);
  const setAttendants = (ids) => {
    const byId = Object.fromEntries(withId.map((a) => [a.manpower_id, a]));
    onChange({ attendance: ids.map((id) => byId[id] || { id: uid(), manpower_id: id }) });
  };
  const removeAttendant = (id) => onChange({ attendance: attendance.filter((a) => a.manpower_id !== id) });

  return (
    <div className="rounded-xl border border-violet-200 bg-white">
      {/* Header: unit name (left), program name (center), date (right) */}
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-violet-100 text-violet-700"><NotebookText size={17} /></div>
          <h3 className="text-sm font-semibold text-slate-800">{unitName}</h3>
        </div>
        <div className="text-center">
          <span className="text-sm font-bold uppercase tracking-wide text-violet-800">{label}</span>
          <div className="text-xs font-medium text-slate-500">{formatDateShort(form.date)}</div>
        </div>
        <div className="flex items-end justify-between gap-2 sm:justify-end">
          <DateField value={form.date} onChange={(v) => onChange({ date: v })} className="w-40" />
          <Button variant="ghost" size="sm" onClick={onDelete} className="text-rose-600" title="Remove form"><Trash2 size={14} /></Button>
        </div>
      </div>

      {/* Body: left half (highlighted-label fields) / right half (attendance + notes) */}
      <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
        <div className="space-y-3">
          {FIELD_DEFS.map((d) => (
            <div key={d.key}>
              <span className="mb-1.5 inline-block rounded bg-violet-100 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-violet-800">{d.label}</span>
              <Textarea value={form[d.key]} onChange={(e) => onChange({ [d.key]: e.target.value })} rows={2} />
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <div>
            <div className="mb-2">
              <span className="text-sm font-bold uppercase tracking-wide text-slate-800">Attendance</span>
            </div>
            <div className="mb-2">
              <MultiSelectFilter
                options={people.map((p) => ({ value: p.id, label: p.full_name }))}
                selected={selectedIds}
                onChange={setAttendants}
                placeholder="Select manpower"
                label={selectedIds.length > 0 ? `${selectedIds.length} attendant(s) selected` : 'Select unit manpower'}
              />
            </div>
            <div className="space-y-2">
              {withId.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-2.5 py-1.5">
                  <span className="truncate text-sm text-slate-800">{people.find((p) => p.id === a.manpower_id)?.full_name || '—'}</span>
                  <Button variant="ghost" size="sm" data-icon-btn onClick={() => removeAttendant(a.manpower_id)} className="text-rose-600"><Trash2 size={14} /></Button>
                </div>
              ))}
            </div>
          </div>
          <div>
            <Label className="mb-1.5">Notes</Label>
            <Textarea value={form.notes} onChange={(e) => onChange({ notes: e.target.value })} rows={3} placeholder="Notes…" />
          </div>
        </div>
      </div>

      {/* Footer: Save on the left, per-form Print at the bottom-right */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2.5">
        <Button size="sm" onClick={() => onSave(form)} disabled={saving} className="gap-1.5">{saving ? 'Saving…' : 'Save'}</Button>
        <Button variant="outline" size="sm" onClick={() => onPrint(form)} className="gap-1.5"><Printer size={14} /> Print</Button>
      </div>
    </div>
  );
}