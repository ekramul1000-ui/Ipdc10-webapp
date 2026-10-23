import React, { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { printSections } from '@/utils/print';
import { formatDate } from '@/hooks/useLookups';
import DateField from '@/components/DateField';
import MultiSelectDropdown from '@/components/meetings/MultiSelectDropdown';
import { Save, Printer, ChevronDown, ChevronRight, Trash2 } from 'lucide-react';

const SECTIONS = [
  { key: 'quran_recitation', label: 'Quran recitation' },
  { key: 'opening_speech', label: 'Opening speech' },
  { key: 'agendas_details', label: 'Agendas/Details' },
  { key: 'decision', label: 'Decision' },
  { key: 'notes', label: 'Notes' },
  { key: 'feedback', label: 'Feedback' },
];

export default function MeetingForm({ meetingType, level, levelLabel, scopeLabel, manpowerOptions, initialPresent, onCancel, onSave }) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [fields, setFields] = useState({});
  const [present, setPresent] = useState(initialPresent || []);
  const [apology, setApology] = useState([]);
  const [absent, setAbsent] = useState([]);
  const [saving, setSaving] = useState(false);
  const [openSections, setOpenSections] = useState({});

  const fullPool = useMemo(() => manpowerOptions.map((m) => m.value), [manpowerOptions]);
  const apologyPool = useMemo(() => fullPool.filter((id) => !present.includes(id)), [fullPool, present]);
  const absentPool = useMemo(() => apologyPool.filter((id) => !apology.includes(id)), [apologyPool, apology]);

  // Absent auto-selects all remaining manpower; user may deselect afterwards.
  useEffect(() => {
    setAbsent(absentPool);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [absentPool.join(',')]);

  const setField = (k, v) => setFields((f) => ({ ...f, [k]: v }));

  const handlePrint = () => {
    const name = (m) => manpowerOptions.find((o) => o.value === m)?.label || '—';
    printSections({
      title: `${meetingType.name} — ${levelLabel}`,
      subtitle: `${scopeLabel ? scopeLabel + ' · ' : ''}${formatDate(date)}`,
      sections: [
        {
          heading: 'Meeting Details',
          columns: [{ key: 'f', header: 'Field' }, { key: 'v', header: 'Details' }],
          rows: SECTIONS.map((s) => ({ f: s.label, v: fields[s.key] || '—' })),
        },
        {
          heading: 'Attendance',
          columns: [{ key: 'present', header: 'Present' }, { key: 'apology', header: 'Apology' }, { key: 'absent', header: 'Absent' }],
          rows: [{ present: present.map(name).join(', '), apology: apology.map(name).join(', '), absent: absent.map(name).join(', ') }],
        },
      ],
    });
  };

  const handleSave = async () => {
    if (!date) return;
    setSaving(true);
    try {
      await onSave({
        meeting_type: meetingType.name,
        meeting_type_id: meetingType.id,
        level,
        date,
        scope_label: scopeLabel || '',
        quran_recitation: fields.quran_recitation || '',
        opening_speech: fields.opening_speech || '',
        agendas_details: fields.agendas_details || '',
        decision: fields.decision || '',
        notes: fields.notes || '',
        feedback: fields.feedback || '',
        present_ids: present,
        apology_ids: apology,
        absent_ids: absent,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      {/* Header: level (left) · meeting name (center) · date (right) */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-ring px-4 py-3">
        <div className="min-w-0 flex-1 text-left text-sm font-semibold text-white">{levelLabel}</div>
        <div className="min-w-0 flex-1 text-center text-base font-bold text-white">{meetingType.name}</div>
        <div className="min-w-0 flex-1 text-right">
          <DateField value={date} onChange={setDate} className="rounded-md bg-white text-foreground" />
        </div>
      </div>

      {/* Body: collapsible section headings with textboxes */}
      <div className="space-y-2 p-4">
        {SECTIONS.map((s) => {
          const isOpen = !!openSections[s.key];
          return (
            <div key={s.key} className="overflow-hidden rounded-lg border border-slate-100">
              <button
                type="button"
                onClick={() => setOpenSections((p) => ({ ...p, [s.key]: !p[s.key] }))}
                className="flex w-full items-center justify-between gap-2 bg-primary/10 px-3 py-2 text-left text-sm font-semibold text-primary"
              >
                <span>{s.label}</span>
                {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
              {isOpen && (
                <Textarea
                  value={fields[s.key] || ''}
                  onChange={(e) => setField(s.key, e.target.value)}
                  rows={2}
                  placeholder={`Enter ${s.label.toLowerCase()}…`}
                  className="mt-1.5 rounded-none border-0 border-t border-slate-100 focus-visible:ring-0"
                />
              )}
            </div>
          );
        })}

        {/* Attendance: cascading Present → Apology → Absent */}
        <div className="pt-1">
          <div className="mb-2 rounded-md bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">Attendance</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <div className="mb-1.5 text-xs font-medium text-emerald-700">Present</div>
              <MultiSelectDropdown options={manpowerOptions} selected={present} onChange={setPresent} placeholder="Add manpower" accent="emerald" />
            </div>
            <div>
              <div className="mb-1.5 text-xs font-medium text-amber-700">Apology</div>
              <MultiSelectDropdown
                options={manpowerOptions.filter((o) => apologyPool.includes(o.value))}
                selected={apology}
                onChange={setApology}
                placeholder="Add manpower"
                accent="amber"
              />
            </div>
            <div>
              <div className="mb-1.5 text-xs font-medium text-rose-700">Absent</div>
              <MultiSelectDropdown
                options={manpowerOptions.filter((o) => absentPool.includes(o.value))}
                selected={absent}
                onChange={setAbsent}
                placeholder="Add manpower"
                accent="rose"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Footer: Save (left) · Print (right) */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
        <div className="flex gap-2">
          <Button variant="destructive" onClick={onCancel} className="gap-1.5">
            <Trash2 size={15} /> Close
          </Button>
          <Button onClick={handleSave} disabled={saving} className="gap-1.5">
            <Save size={15} /> {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
        <Button variant="outline" onClick={handlePrint} className="gap-1.5">
          <Printer size={15} /> Print
        </Button>
      </div>
    </div>
  );
}