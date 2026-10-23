import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useEvents, EVENT_STATUS, statusBadge, eventDateLabel } from '@/hooks/useEvents';
import { Image as ImageUi } from '@/components/ui/image';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Pencil, CalendarDays } from 'lucide-react';
import EventOverview from '@/components/events/EventOverview';
import EventParticipants from '@/components/events/EventParticipants';
import EventRegistrationTab from '@/components/events/EventRegistrationTab';
import EventAttendanceTab from '@/components/events/EventAttendanceTab';
import EventCommunicationTab from '@/components/events/EventCommunicationTab';
import EventRaffleTab from '@/components/events/EventRaffleTab';
import EventFeedbackTab from '@/components/events/EventFeedbackTab';
import EventNotesTab from '@/components/events/EventNotesTab';
import EventReportsTab from '@/components/events/EventReportsTab';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'participants', label: 'Participants' },
  { key: 'registration', label: 'Registration' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'communication', label: 'Communication' },
  { key: 'raffle', label: 'Raffle' },
  { key: 'feedback', label: 'Feedback' },
  { key: 'notes', label: 'Notes' },
  { key: 'reports', label: 'Reports' },
];

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: event, isLoading } = useQuery({ queryKey: ['event', id], queryFn: () => base44.entities.Event.get(id) });
  const ev = useEvents();
  const [tab, setTab] = useState('overview');
  const manpowerQ = useQuery({ queryKey: ['manpower'], queryFn: () => base44.entities.Manpower.list() });

  if (isLoading || ev.isLoading) return <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>;
  if (!event) return <div className="p-8 text-center text-slate-500">Event not found. <Link to="/events" className="text-slate-900 underline">Back to dashboard</Link></div>;

  const regCount = ev.registrations.filter((r) => r.event_id === id).length;
  const attCount = ev.attendance.filter((a) => a.event_id === id && (a.status === 'present' || a.status === 'late')).length;
  const fbCount = ev.feedback.filter((f) => f.event_id === id).length;

  return (
    <div className="mx-auto max-w-6xl">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <button onClick={() => navigate(-1)} className="text-sm text-slate-500 hover:text-slate-900">← Back</button>
        <div className="flex gap-2">
          <Link to={`/events/${id}/edit`}><Button variant="outline" size="sm" className="gap-2"><Pencil size={14} /> Edit</Button></Link>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="h-40 w-full bg-slate-100 sm:h-52">
          {event.cover_image_url ? <ImageUi src={event.cover_image_url} alt={event.name} fittingType="fill" className="h-full w-full" /> : <div className="grid h-full w-full place-items-center text-slate-300"><CalendarDays size={48} /></div>}
        </div>
        <div className="p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-slate-900">{event.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <span>{eventDateLabel(event)}</span>
                {event.start_time && <span>· {event.start_time}{event.end_time ? `–${event.end_time}` : ''}</span>}
                {event.venue && <span>· {event.venue}</span>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs">{event.type === 'internal' ? 'Internal' : 'External'}</Badge>
              {statusBadge(event.status)}
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            <Stat label="Capacity" value={event.max_capacity || '∞'} />
            <Stat label="Registrations" value={regCount} />
            <Stat label="Attended" value={attCount} />
            <Stat label="Feedback" value={fbCount} />
            <Stat label="Organizer" value={event.organizer || '—'} />
            <Stat label="Category" value={event.category || '—'} />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-4 flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === t.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {tab === 'overview' && <EventOverview event={event} />}
        {tab === 'participants' && <EventParticipants event={event} ev={ev} manpower={manpowerQ.data || []} />}
        {tab === 'registration' && <EventRegistrationTab event={event} ev={ev} manpower={manpowerQ.data || []} />}
        {tab === 'attendance' && <EventAttendanceTab event={event} ev={ev} manpower={manpowerQ.data || []} />}
        {tab === 'communication' && <EventCommunicationTab event={event} ev={ev} manpower={manpowerQ.data || []} />}
        {tab === 'raffle' && <EventRaffleTab event={event} ev={ev} manpower={manpowerQ.data || []} />}
        {tab === 'feedback' && <EventFeedbackTab event={event} ev={ev} manpower={manpowerQ.data || []} />}
        {tab === 'notes' && <EventNotesTab event={event} ev={ev} />}
        {tab === 'reports' && <EventReportsTab event={event} ev={ev} manpower={manpowerQ.data || []} />}
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-lg bg-slate-50 p-2 text-center">
      <div className="truncate text-sm font-bold text-slate-900">{value}</div>
      <div className="text-[11px] text-slate-500">{label}</div>
    </div>
  );
}