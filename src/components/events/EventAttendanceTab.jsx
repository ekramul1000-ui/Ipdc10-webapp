import React, { useState, useMemo, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { ATTENDANCE_STATUS } from '@/hooks/useEvents';
import { participantName } from '@/components/events/EventParticipants';
import StatCard from '@/components/StatCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import EmptyState from '@/components/EmptyState';
import { toast } from 'sonner';
import { Search, ClipboardCheck, LogIn, LogOut, Clock, ScanLine } from 'lucide-react';
import AttendanceScanner from '@/components/events/AttendanceScanner';

export default function EventAttendanceTab({ event, ev, manpower }) {
  const qc = useQueryClient();
  const { registrations, external, attendance } = ev;
  const [q, setQ] = useState('');
  const [tick, setTick] = useState(0);
  const [scanOpen, setScanOpen] = useState(false);

  const eventRegs = useMemo(() => registrations.filter((r) => r.event_id === event.id && (r.status === 'confirmed' || r.status === 'approved')), [registrations, event.id]);

  const attByReg = useMemo(() => {
    const m = {};
    attendance.filter((a) => a.event_id === event.id).forEach((a) => { if (a.registration_id) m[a.registration_id] = a; });
    return m;
  }, [attendance, event.id]);

  const attended = Object.values(attByReg).filter((a) => a.status === 'present' || a.status === 'late').length;
  const absent = eventRegs.length - attended;
  const confirmed = registrations.filter((r) => r.event_id === event.id && (r.status === 'confirmed')).length;
  const totalRegistered = registrations.filter((r) => r.event_id === event.id).length;
  const pct = eventRegs.length ? Math.round((attended / eventRegs.length) * 100) : 0;

  const filtered = eventRegs.filter((r) => !q.trim() || participantName(r, manpower, external).toLowerCase().includes(q.toLowerCase()));

  const setAttendance = async (reg, status) => {
    const existing = attByReg[reg.id];
    try {
      if (existing) {
        const patch = { status };
        if (status === 'present' || status === 'late') patch.check_in_time = new Date().toISOString();
        if (status === 'absent') { patch.check_out_time = null; }
        await base44.entities.EventAttendance.update(existing.id, patch);
      } else {
        await base44.entities.EventAttendance.create({
          event_id: event.id, registration_id: reg.id, manpower_id: reg.manpower_id || null,
          external_participant_id: reg.external_participant_id || null,
          status, check_in_time: status === 'absent' ? null : new Date().toISOString(),
        });
      }
      qc.invalidateQueries({ queryKey: ['eventAttendance'] });
      toast.success(status === 'present' ? 'Checked in' : status === 'late' ? 'Marked late' : 'Marked absent');
    } catch { toast.error('Failed to update attendance'); }
  };

  const checkout = async (reg) => {
    const existing = attByReg[reg.id];
    if (!existing) return;
    try { await base44.entities.EventAttendance.update(existing.id, { check_out_time: new Date().toISOString() }); qc.invalidateQueries({ queryKey: ['eventAttendance'] }); toast.success('Checked out'); }
    catch { toast.error('Failed'); }
  };

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Registered" value={totalRegistered} accent="slate" />
        <StatCard label="Confirmed" value={confirmed} accent="blue" />
        <StatCard label="Attended" value={attended} accent="emerald" />
        <StatCard label="Absent" value={Math.max(0, absent)} accent="amber" />
        <StatCard label="Attendance %" value={`${pct}%`} accent="violet" />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search attendees…" className="pl-9" />
        </div>
        <Button variant="outline" size="sm" className="gap-2" onClick={() => setScanOpen(true)} disabled={eventRegs.length === 0}><ScanLine size={14} /> Scan Check-in</Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title="No confirmed participants" message="Confirm registrations to enable check-in." />
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => {
            const att = attByReg[r.id];
            const st = att?.status || 'absent';
            return (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900">{participantName(r, manpower, external)}</div>
                  <div className="text-xs text-slate-500">
                    {att?.check_in_time ? `In: ${new Date(att.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Not checked in'}
                    {att?.check_out_time ? ` · Out: ${new Date(att.check_out_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${ATTENDANCE_STATUS[st]?.cls}`}>{ATTENDANCE_STATUS[st]?.label}</span>
                  {st !== 'present' && <button title="Check in" aria-label={`Check in ${participantName(r, manpower, external)}`} data-icon-btn onClick={() => setAttendance(r, 'present')} className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50"><LogIn size={14} /></button>}
                  {st !== 'late' && st !== 'present' && <button title="Mark late" aria-label={`Mark ${participantName(r, manpower, external)} late`} data-icon-btn onClick={() => setAttendance(r, 'late')} className="rounded p-1.5 text-amber-600 hover:bg-amber-50"><Clock size={14} /></button>}
                  {st === 'present' && <button title="Check out" aria-label={`Check out ${participantName(r, manpower, external)}`} data-icon-btn onClick={() => checkout(r)} className="rounded p-1.5 text-slate-600 hover:bg-slate-100"><LogOut size={14} /></button>}
                  {st !== 'absent' && <button title="Mark absent" aria-label={`Mark ${participantName(r, manpower, external)} absent`} data-icon-btn onClick={() => setAttendance(r, 'absent')} className="rounded p-1.5 text-slate-400 hover:bg-slate-100"><LogIn size={14} className="rotate-180" /></button>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {scanOpen && (
        <AttendanceScanner
          open={scanOpen}
          onClose={() => setScanOpen(false)}
          onCode={(code) => {
            const reg = eventRegs.find((r) => r.id === code || r.id === code.trim());
            if (reg) { setAttendance(reg, 'present'); toast.success(`Checked in: ${participantName(reg, manpower, external)}`); }
            else { toast.error('No matching registration for that code'); }
            setScanOpen(false);
          }}
        />
      )}
    </div>
  );
}