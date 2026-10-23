import React from 'react';
import { useEvents, REG_STATUS, ATTENDANCE_STATUS } from '@/hooks/useEvents';
import { participantName } from '@/components/events/EventParticipants';
import { printTable, printSections } from '@/utils/print';
import { Button } from '@/components/ui/button';
import { Download, Printer } from 'lucide-react';
import { toast } from 'sonner';

const csv = (filename, rows, headers) => {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.join(','), ...rows.map((r) => r.map(esc).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
};

export default function EventReportsTab({ event, ev, manpower }) {
  const regs = ev.registrations.filter((r) => r.event_id === event.id);
  const att = ev.attendance.filter((a) => a.event_id === event.id);
  const fb = ev.feedback.filter((f) => f.event_id === event.id);
  const winners = ev.winners.filter((w) => w.event_id === event.id);

  const participantRows = () => regs.map((r) => {
    const a = att.find((x) => x.registration_id === r.id);
    return [participantName(r, manpower, ev.external), r.participant_type, REG_STATUS[r.status]?.label || r.status, a ? (ATTENDANCE_STATUS[a.status]?.label || a.status) : 'Absent', fb.some((f) => f.registration_id === r.id) ? 'Yes' : 'No'];
  });
  const participantHeaders = ['Name', 'Type', 'Registration', 'Attendance', 'Feedback'];

  const attendanceRows = () => regs.map((r) => {
    const a = att.find((x) => x.registration_id === r.id);
    return [participantName(r, manpower, ev.external), a ? ATTENDANCE_STATUS[a.status]?.label || a.status : 'Absent', a?.check_in_time ? new Date(a.check_in_time).toLocaleString() : '', a?.check_out_time ? new Date(a.check_out_time).toLocaleString() : ''];
  });

  const report = (title, columns, rows, csvName) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="gap-2" onClick={() => csv(csvName, rows, columns)}><Download size={14} /> CSV</Button>
          <Button size="sm" variant="outline" className="gap-2" onClick={() => printTable({ title: `${event.name} — ${title}`, columns: columns.map((h, i) => ({ key: `c${i}`, header: h })), rows: rows.map((r) => Object.fromEntries(r.map((v, i) => [`c${i}`, v]))) })}><Printer size={14} /> Print</Button>
        </div>
      </div>
      <div className="text-sm text-slate-500">{rows.length} record(s)</div>
    </div>
  );

  return (
    <div className="space-y-4">
      {report('Participant List', participantHeaders, participantRows(), 'participants.csv')}
      {report('Attendance', ['Name', 'Status', 'Check-In', 'Check-Out'], attendanceRows(), 'attendance.csv')}
      {winners.length > 0 && report('Raffle Winners', ['Rank', 'Prize', 'Winner'], winners.sort((a, b) => a.rank - b.rank).map((w) => [w.rank, w.prize_name, w.participant_name]), 'raffle_winners.csv')}

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-800">Event Summary</h3>
          <Button size="sm" variant="outline" className="gap-2" onClick={() => printSections({
            title: `${event.name} — Summary`,
            sections: [
              { heading: 'Overview', columns: [{ key: 'k', header: 'Field' }, { key: 'v', header: 'Value' }], rows: [
                { k: 'Type', v: event.type }, { k: 'Date', v: event.event_date }, { k: 'Venue', v: event.venue || '—' },
                { k: 'Status', v: event.status }, { k: 'Capacity', v: event.max_capacity || '∞' },
              ] },
              { heading: 'Counts', columns: [{ key: 'k', header: 'Metric' }, { key: 'v', header: 'Value' }], rows: [
                { k: 'Registrations', v: regs.length }, { k: 'Attended', v: att.filter((a) => a.status !== 'absent').length },
                { k: 'Feedback', v: fb.length }, { k: 'Raffle Winners', v: winners.length },
              ] },
            ],
          })}><Printer size={14} /> Print Summary</Button>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <Cell label="Registrations" value={regs.length} />
          <Cell label="Attended" value={att.filter((a) => a.status !== 'absent').length} />
          <Cell label="Feedback" value={fb.length} />
          <Cell label="Winners" value={winners.length} />
        </div>
      </div>
    </div>
  );
}

function Cell({ label, value }) {
  return <div className="rounded-lg bg-slate-50 p-2 text-center"><div className="text-lg font-bold text-slate-900">{value}</div><div className="text-xs text-slate-500">{label}</div></div>;
}