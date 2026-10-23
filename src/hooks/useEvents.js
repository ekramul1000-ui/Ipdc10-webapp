import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { formatDate } from '@/hooks/useLookups';

// ---- Queries -------------------------------------------------------------
export function useEvents() {
  const events = useQuery({ queryKey: ['events'], queryFn: () => base44.entities.Event.list() });
  const registrations = useQuery({ queryKey: ['eventRegistrations'], queryFn: () => base44.entities.EventRegistration.list() });
  const external = useQuery({ queryKey: ['externalParticipants'], queryFn: () => base44.entities.ExternalParticipant.list() });
  const attendance = useQuery({ queryKey: ['eventAttendance'], queryFn: () => base44.entities.EventAttendance.list() });
  const feedback = useQuery({ queryKey: ['eventFeedback'], queryFn: () => base44.entities.EventFeedback.list() });
  const notes = useQuery({ queryKey: ['eventNotes'], queryFn: () => base44.entities.EventNote.list() });
  const draws = useQuery({ queryKey: ['raffleDraws'], queryFn: () => base44.entities.RaffleDraw.list() });
  const winners = useQuery({ queryKey: ['raffleWinners'], queryFn: () => base44.entities.RaffleWinner.list() });
  const messages = useQuery({ queryKey: ['eventMessages'], queryFn: () => base44.entities.EventMessage.list() });
  const categories = useQuery({ queryKey: ['eventCategories'], queryFn: () => base44.entities.EventCategory.list() });

  const isLoading = events.isLoading || registrations.isLoading || external.isLoading ||
    attendance.isLoading || feedback.isLoading || notes.isLoading || categories.isLoading;
  return {
    isLoading,
    events: events.data || [],
    registrations: registrations.data || [],
    external: external.data || [],
    attendance: attendance.data || [],
    feedback: feedback.data || [],
    notes: notes.data || [],
    draws: draws.data || [],
    winners: winners.data || [],
    messages: messages.data || [],
    categories: categories.data || [],
  };
}

// ---- Constants -----------------------------------------------------------
export const EVENT_STATUS = {
  draft: { label: 'Draft', cls: 'bg-slate-100 text-slate-700' },
  published: { label: 'Published', cls: 'bg-blue-100 text-blue-700' },
  registration_open: { label: 'Registration Open', cls: 'bg-emerald-100 text-emerald-700' },
  registration_closed: { label: 'Registration Closed', cls: 'bg-amber-100 text-amber-700' },
  ongoing: { label: 'Ongoing', cls: 'bg-violet-100 text-violet-700' },
  completed: { label: 'Completed', cls: 'bg-slate-200 text-slate-700' },
  cancelled: { label: 'Cancelled', cls: 'bg-rose-100 text-rose-700' },
};

export const REG_STATUS = {
  pending: { label: 'Pending', cls: 'bg-amber-100 text-amber-700' },
  approved: { label: 'Approved', cls: 'bg-blue-100 text-blue-700' },
  confirmed: { label: 'Confirmed', cls: 'bg-emerald-100 text-emerald-700' },
  waitlisted: { label: 'Waitlisted', cls: 'bg-violet-100 text-violet-700' },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-100 text-slate-600' },
  rejected: { label: 'Rejected', cls: 'bg-rose-100 text-rose-700' },
};

export const ATTENDANCE_STATUS = {
  present: { label: 'Checked In', cls: 'bg-emerald-100 text-emerald-700' },
  absent: { label: 'Absent', cls: 'bg-slate-100 text-slate-600' },
  late: { label: 'Late', cls: 'bg-amber-100 text-amber-700' },
};

export const RAFFLE_ELIGIBILITY = {
  registered: 'Registered Participants',
  confirmed: 'Confirmed Participants',
  attended: 'Attended Participants',
};

export const MESSAGE_TEMPLATES = {
  registration_confirmation: 'Registration Confirmation',
  registration_reminder: 'Registration Reminder',
  event_reminder: 'Event Reminder',
  event_update: 'Event Update',
  venue_change: 'Venue Change',
  time_change: 'Time Change',
  cancellation_notice: 'Cancellation Notice',
  feedback_request: 'Feedback Request',
  thank_you: 'Thank You Message',
  custom: 'Custom Message',
};

// ---- Helpers -------------------------------------------------------------
export const todayISO = () => new Date().toISOString().slice(0, 10);

export const isUpcoming = (e) => e.event_date && e.event_date >= todayISO();
export const isToday = (e) => e.event_date === todayISO();
export const isCompleted = (e) => e.status === 'completed' || (e.event_date && e.event_date < todayISO() && e.status !== 'cancelled');

export function eventStats(events, registrations, attendance, feedback) {
  return {
    total: events.length,
    upcoming: events.filter(isUpcoming).length,
    today: events.filter(isToday).length,
    completed: events.filter(isCompleted).length,
    internal: events.filter((e) => e.type === 'internal').length,
    external: events.filter((e) => e.type === 'external').length,
    totalRegistrations: registrations.length,
    pendingRegistrations: registrations.filter((r) => r.status === 'pending').length,
    confirmedRegistrations: registrations.filter((r) => r.status === 'confirmed' || r.status === 'approved').length,
    attended: attendance.filter((a) => a.status === 'present' || a.status === 'late').length,
    pendingFeedback: Math.max(0, events.filter(isCompleted).length - new Set(feedback.map((f) => f.event_id)).size),
  };
}

export const statusBadge = (status, map = EVENT_STATUS) => {
  const s = map[status] || { label: status, cls: 'bg-slate-100 text-slate-600' };
  return React.createElement('span', { className: `inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${s.cls}` }, s.label);
};

export const eventDateLabel = (e) => (e.event_date ? formatDate(e.event_date) : '—');

export function pickWinners(pool, count, allowMultiple = false) {
  const arr = [...pool];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (allowMultiple) return arr.slice(0, count);
  return arr.slice(0, count);
}