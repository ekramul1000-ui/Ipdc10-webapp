import React, { useMemo, useState } from 'react';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { FolderOpen, ChevronLeft, FileText, Printer, Trash2 } from 'lucide-react';
import { printSections } from '@/utils/print';
import { formatDate } from '@/hooks/useLookups';
import { getSessionForDate } from '@/lib/session';

const LEVEL_LABEL = { central: 'Central', state: 'State', zone: 'Zone', unit: 'Unit' };

export default function MeetingRecords({ meetings = [], manpower = [], onDelete }) {
  const [session, setSession] = useState(null);

  const sessions = useMemo(() => {
    const set = new Set();
    meetings.forEach((m) => { if (m.date) set.add(getSessionForDate(m.date)); });
    set.add(getSessionForDate(new Date().toISOString()));
    return [...set].filter(Boolean).sort((a, b) => b.localeCompare(a));
  }, [meetings]);

  const name = (id) => manpower.find((p) => p.id === id)?.full_name || '—';

  const printMeeting = (m) => {
    printSections({
      title: `${m.meeting_type} — ${LEVEL_LABEL[m.level] || m.level}`,
      subtitle: `${m.scope_label ? m.scope_label + ' · ' : ''}${formatDate(m.date)}`,
      sections: [
        {
          heading: 'Meeting Details',
          columns: [{ key: 'f', header: 'Field' }, { key: 'v', header: 'Details' }],
          rows: [
            { f: 'Quran recitation', v: m.quran_recitation || '—' },
            { f: 'Opening speech', v: m.opening_speech || '—' },
            { f: 'Agendas/Details', v: m.agendas_details || '—' },
            { f: 'Decision', v: m.decision || '—' },
            { f: 'Notes', v: m.notes || '—' },
            { f: 'Feedback', v: m.feedback || '—' },
          ],
        },
        {
          heading: 'Attendance',
          columns: [{ key: 'present', header: 'Present' }, { key: 'apology', header: 'Apology' }, { key: 'absent', header: 'Absent' }],
          rows: [{ present: (m.present_ids || []).map(name).join(', '), apology: (m.apology_ids || []).map(name).join(', '), absent: (m.absent_ids || []).map(name).join(', ') }],
        },
      ],
    });
  };

  if (session == null) {
    return (
      <div>
        <h3 className="mb-3 text-sm font-semibold text-slate-700">Meeting Record Folders</h3>
        {sessions.length === 0 ? (
          <EmptyState icon={FolderOpen} title="No session folders" message="Session folders are created automatically when you save a meeting." />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {sessions.map((s) => {
              const count = meetings.filter((m) => m.date && getSessionForDate(m.date) === s).length;
              return (
                <button key={s} onClick={() => setSession(s)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-shadow hover:shadow-md">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700"><FolderOpen size={16} /></div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-800">{s}</div>
                    <div className="text-xs text-slate-500">{count} meeting(s)</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const items = meetings
    .filter((m) => m.date && getSessionForDate(m.date) === session)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  return (
    <div>
      <div className="mb-3">
        <button onClick={() => setSession(null)} className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900">
          <ChevronLeft size={16} /> Meeting Records
        </button>
      </div>
      <h3 className="mb-3 text-sm font-semibold text-slate-700">Session {session}</h3>
      {items.length === 0 ? (
        <EmptyState icon={FileText} title={`No meetings in ${session}`} message="Saved meetings for this session will appear here." />
      ) : (
        <div className="space-y-2">
          {items.map((m) => (
            <div key={m.id} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet-100 text-violet-700"><FileText size={16} /></div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-slate-900">{m.meeting_type}</div>
                <div className="text-xs text-slate-500">{LEVEL_LABEL[m.level] || m.level} · {m.scope_label || ''} · {formatDate(m.date)}</div>
                <div className="mt-1 flex gap-3 text-xs text-slate-400">
                  <span>Present: {(m.present_ids || []).length}</span>
                  <span>Apology: {(m.apology_ids || []).length}</span>
                  <span>Absent: {(m.absent_ids || []).length}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Button variant="outline" size="sm" onClick={() => printMeeting(m)} className="gap-1.5"><Printer size={14} /> Print</Button>
                <Button variant="destructive" size="sm" onClick={() => onDelete?.(m.id)} className="gap-1.5"><Trash2 size={14} /> Delete</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}