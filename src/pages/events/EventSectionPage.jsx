import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useEvents } from '@/hooks/useEvents';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import EventRegistrationTab from '@/components/events/EventRegistrationTab';
import EventAttendanceTab from '@/components/events/EventAttendanceTab';
import EventCommunicationTab from '@/components/events/EventCommunicationTab';
import EventRaffleTab from '@/components/events/EventRaffleTab';
import EventFeedbackTab from '@/components/events/EventFeedbackTab';
import EventNotesTab from '@/components/events/EventNotesTab';
import EventReportsTab from '@/components/events/EventReportsTab';
import { CalendarDays } from 'lucide-react';

const TITLES = {
  registration: { title: 'Registration Management', subtitle: 'Approve, confirm and manage registrations across events' },
  attendance: { title: 'Attendance Management', subtitle: 'Check-in, check-out and attendance statistics' },
  communication: { title: 'Communication Center', subtitle: 'Send emails and messages to participants' },
  raffle: { title: 'Raffle / Lucky Draw', subtitle: 'Run draws and review winners' },
  feedback: { title: 'Feedback', subtitle: 'Collect and review participant feedback' },
  notes: { title: 'Event Notes', subtitle: 'Notes across all events' },
  reports: { title: 'Reports & Analytics', subtitle: 'Export participants, attendance, feedback and more' },
};

export default function EventSectionPage({ section }) {
  const ev = useEvents();
  const [eventId, setEventId] = useState('');
  const manpowerQ = useQuery({ queryKey: ['manpower'], queryFn: () => base44.entities.Manpower.list(), enabled: !!eventId });
  const eventQ = useQuery({ queryKey: ['event', eventId], queryFn: () => base44.entities.Event.get(eventId), enabled: !!eventId });

  useEffect(() => { if (!eventId && ev.events.length) setEventId(ev.events[0].id); }, [ev.events, eventId]);

  const meta = TITLES[section] || TITLES.reports;
  const event = eventQ.data;
  const manpower = manpowerQ.data || [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={meta.title} subtitle={meta.subtitle} backTo="/events" />
      {ev.events.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No events yet" message="Create an event to use this section." />
      ) : (
        <>
          <div className="mb-4 max-w-sm">
            <Select value={eventId} onValueChange={setEventId}>
              <SelectTrigger><SelectValue placeholder="Select event" /></SelectTrigger>
              <SelectContent>{ev.events.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {event && (
            <>
              {section === 'registration' && <EventRegistrationTab event={event} ev={ev} manpower={manpower} />}
              {section === 'attendance' && <EventAttendanceTab event={event} ev={ev} manpower={manpower} />}
              {section === 'communication' && <EventCommunicationTab event={event} ev={ev} manpower={manpower} />}
              {section === 'raffle' && <EventRaffleTab event={event} ev={ev} manpower={manpower} />}
              {section === 'feedback' && <EventFeedbackTab event={event} ev={ev} manpower={manpower} />}
              {section === 'notes' && <EventNotesTab event={event} ev={ev} />}
              {section === 'reports' && <EventReportsTab event={event} ev={ev} manpower={manpower} />}
            </>
          )}
        </>
      )}
    </div>
  );
}