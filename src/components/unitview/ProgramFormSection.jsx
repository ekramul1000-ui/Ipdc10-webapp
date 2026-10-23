import React, { useState, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import EmptyState from '@/components/EmptyState';
import { printSections } from '@/utils/print';
import { formatDate } from '@/hooks/useLookups';
import { NotebookText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import ProgramMenu from '@/components/unitview/ProgramMenu';
import ProgramFormCard from '@/components/unitview/ProgramFormCard';
import { PROGRAM_LABEL, FIELD_DEFS, blankForm, formatDateShort } from '@/components/unitview/programTypes';

const todayStr = () => new Date().toISOString().slice(0, 10);
const formsKeyFor = (unitId) => `unitForms_recordBook_${unitId}`;
const loadForms = (key) => {
  try { const s = JSON.parse(localStorage.getItem(key)); if (Array.isArray(s)) return s; } catch { /* ignore */ }
  return [];
};

export default function ProgramFormSection({ unitId, unitName, people = [], headerExtra }) {
  const qc = useQueryClient();
  const formsKey = formsKeyFor(unitId);
  const [forms, setForms] = useState(() => loadForms(formsKey));
  const [savingId, setSavingId] = useState(null);
  const [delTarget, setDelTarget] = useState(null);
  const prevUnit = useRef(unitId);

  // Reload the saved drafts when the unit changes (in-page switch).
  useEffect(() => {
    if (prevUnit.current === unitId) return;
    prevUnit.current = unitId;
    setForms(loadForms(formsKeyFor(unitId)));
  }, [unitId]);

  // Persist drafts (skip the stale render during a unit switch).
  useEffect(() => {
    if (prevUnit.current !== unitId) return;
    localStorage.setItem(formsKey, JSON.stringify(forms));
  }, [forms, formsKey, unitId]);

  const personName = (id) => people.find((p) => p.id === id)?.full_name || '—';

  const ACTIVITY_MAP = { worker_meeting: 'worker_meeting', group_study: 'group_study', quran_memorization: 'quran_memorization_tajweed', tajweed: 'quran_memorization_tajweed', dawah_gathering: 'dawah_program', others: 'others' };

  const addForm = (programType) => setForms((prev) => [...prev, blankForm(programType, todayStr())]);
  const update = (id, patch) => setForms((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  const removeForm = (id) => setForms((prev) => prev.filter((f) => f.id !== id));

  const saveForm = async (f) => {
    if (!f.date) { toast.error('Date is required'); return; }
    setSavingId(f.id);
    try {
      const label = PROGRAM_LABEL[f.programType] || f.programType;
      const attendants = f.attendance.filter((a) => a.manpower_id).map((a) => personName(a.manpower_id));
      const notesParts = [];
      FIELD_DEFS.forEach((d) => { if (f[d.key]) notesParts.push(`${d.label}: ${f[d.key]}`); });
      if (attendants.length) notesParts.push(`Attendance: ${attendants.join(', ')}`);
      if (f.notes) notesParts.push(`Notes: ${f.notes}`);
      const created = await base44.entities.UnitActivity.create({
        title: `${label} — ${f.date}`,
        unit_id: unitId,
        activity_type: ACTIVITY_MAP[f.programType] || 'others',
        date: f.date,
        notes: notesParts.join('\n'),
      });
      update(f.id, { savedActivityIds: [...(f.savedActivityIds || []), created.id] });
      qc.invalidateQueries({ queryKey: ['unitActivities'] });
      toast.success('Program form saved');
    } catch { toast.error('Failed to save'); }
    setSavingId(null);
  };

  const confirmDelete = async () => {
    const f = delTarget;
    if (!f) return;
    try {
      for (const id of (f.savedActivityIds || [])) {
        try { await base44.entities.UnitActivity.delete(id); } catch { /* already removed */ }
      }
      if ((f.savedActivityIds || []).length) qc.invalidateQueries({ queryKey: ['unitActivities'] });
      toast.success('Form removed');
    } catch { toast.error('Could not remove form'); }
    removeForm(f.id);
    setDelTarget(null);
  };

  // Print: each highlighted option as a heading with its details directly
  // below — no wide field/value tables.
  const printForm = (f) => {
    const label = PROGRAM_LABEL[f.programType] || f.programType;
    const oneCol = [{ key: 'v', header: '' }];
    const sections = FIELD_DEFS.map((d) => ({
      heading: d.label, columns: oneCol, rows: [{ v: f[d.key] || '—' }],
    }));
    const attendants = f.attendance.filter((a) => a.manpower_id).map((a) => personName(a.manpower_id));
    sections.push({ heading: 'Attendance', columns: oneCol, rows: attendants.length ? attendants.map((n) => ({ v: n })) : [{ v: '—' }] });
    if (f.notes) sections.push({ heading: 'Notes', columns: oneCol, rows: [{ v: f.notes }] });
    printSections({
      title: `${unitName} — ${label}`,
      subtitle: formatDateShort(f.date) || '',
      sections,
    });
  };

  return (
    <div>
      {/* Top action trigger outside the forms */}
      <div className="mb-4 flex items-center justify-end gap-2">
        {headerExtra}
        <ProgramMenu onSelect={addForm} />
      </div>

      {forms.length === 0 ? (
        <EmptyState
          icon={NotebookText}
          title="No program forms"
          message="Use + Program above to create a program form."
        />
      ) : (
        <div className="space-y-6">
          {forms.map((f) => (
            <ProgramFormCard
              key={f.id}
              unitName={unitName}
              form={f}
              people={people}
              saving={savingId === f.id}
              onChange={(patch) => update(f.id, patch)}
              onSave={saveForm}
              onPrint={printForm}
              onDelete={() => setDelTarget(f)}
            />
          ))}
        </div>
      )}
      <Dialog open={!!delTarget} onOpenChange={(o) => !o && setDelTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Remove form?</DialogTitle></DialogHeader>
          <p className="text-sm text-slate-500">
            {(delTarget?.savedActivityIds || []).length
              ? 'This will also permanently delete the program entry saved from this form.'
              : 'This form has not been saved yet.'}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDelTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}