import React, { useState, useMemo } from 'react';
import { REG_STATUS, statusBadge } from '@/hooks/useEvents';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import EmptyState from '@/components/EmptyState';
import NameTagPrint from '@/components/events/NameTagPrint';
import { Users, Search, Tag } from 'lucide-react';

export const participantName = (reg, manpower, external) => {
  if (reg.participant_type === 'internal') return manpower.find((m) => m.id === reg.manpower_id)?.full_name || 'Member';
  const ep = external.find((x) => x.id === reg.external_participant_id);
  return ep?.full_name || 'External participant';
};

export default function EventParticipants({ event, ev, manpower }) {
  const { registrations, external, attendance, feedback } = ev;
  const [q, setQ] = useState('');
  const [tagsOpen, setTagsOpen] = useState(false);
  const list = useMemo(() => {
    let l = registrations.filter((r) => r.event_id === event.id);
    if (q.trim()) {
      const s = q.toLowerCase();
      l = l.filter((r) => participantName(r, manpower, external).toLowerCase().includes(s));
    }
    return l;
  }, [registrations, event.id, q, manpower, external]);

  if (registrations.filter((r) => r.event_id === event.id).length === 0) {
    return <EmptyState icon={Users} title="No participants yet" message="Registrations will appear here once people register." />;
  }
  const tagParticipants = list.map((r) => {
    const email = r.participant_type === 'internal'
      ? (manpower.find((m) => m.id === r.manpower_id)?.email || '')
      : (external.find((x) => x.id === r.external_participant_id)?.email || '');
    return {
      name: participantName(r, manpower, external),
      subtitle: r.participant_type === 'internal' ? 'Internal Manpower' : 'External Participant',
      code: r.id,
      email,
    };
  });

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search participants…" className="pl-9" />
        </div>
        <Button variant="outline" size="sm" className="gap-2" onClick={() => setTagsOpen(true)} disabled={list.length === 0}><Tag size={14} /> Name Tags</Button>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-100 bg-slate-50 text-left">
            <th className="px-4 py-2 font-medium text-slate-600">Participant</th>
            <th className="px-4 py-2 font-medium text-slate-600">Type</th>
            <th className="px-4 py-2 font-medium text-slate-600">Status</th>
            <th className="px-4 py-2 font-medium text-slate-600">Attendance</th>
            <th className="px-4 py-2 font-medium text-slate-600">Feedback</th>
          </tr></thead>
          <tbody>
            {list.map((r) => {
              const att = attendance.find((a) => a.registration_id === r.id);
              const hasFb = feedback.some((f) => f.registration_id === r.id);
              return (
                <tr key={r.id} className="border-b border-slate-50 last:border-0">
                  <td className="px-4 py-2 font-medium text-slate-900">{participantName(r, manpower, external)}</td>
                  <td className="px-4 py-2 text-slate-600">{r.participant_type === 'internal' ? 'Internal' : 'External'}</td>
                  <td className="px-4 py-2">{statusBadge(r.status, REG_STATUS)}</td>
                  <td className="px-4 py-2 text-slate-600">{att ? (att.status === 'present' ? 'Checked In' : att.status === 'late' ? 'Late' : 'Absent') : '—'}</td>
                  <td className="px-4 py-2 text-slate-600">{hasFb ? 'Submitted' : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {tagsOpen && <NameTagPrint open={tagsOpen} onClose={() => setTagsOpen(false)} event={event} participants={tagParticipants} />}
    </div>
  );
}