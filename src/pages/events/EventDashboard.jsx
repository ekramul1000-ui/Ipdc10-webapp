import React from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '@/components/PageHeader';
import StatCard from '@/components/StatCard';
import { useEvents, eventStats, EVENT_STATUS, statusBadge, eventDateLabel } from '@/hooks/useEvents';
import { nameById } from '@/hooks/useLookups';
import EmptyState from '@/components/EmptyState';
import {
  CalendarDays, CalendarPlus, Users, UserCheck, MessageSquare, Ticket,
  ClipboardCheck, ClipboardList, Star, Activity, Plus, Send, BarChart3, Settings as SettingsIcon,
} from 'lucide-react';

export default function EventDashboard() {
  const { events, registrations, attendance, feedback, isLoading } = useEvents();
  const stats = eventStats(events, registrations, attendance, feedback);

  const upcoming = [...events].filter((e) => e.event_date && e.event_date >= new Date().toISOString().slice(0, 10))
    .sort((a, b) => (a.event_date || '').localeCompare(b.event_date || '')).slice(0, 5);
  const recent = [...events].sort((a, b) => (b.updated_date || '').localeCompare(a.updated_date || '')).slice(0, 5);
  const recentReg = [...registrations].sort((a, b) => (b.created_date || '').localeCompare(a.created_date || '')).slice(0, 5);
  const recentFb = [...feedback].sort((a, b) => (b.submitted_at || b.created_date || '').localeCompare(a.submitted_at || a.created_date || '')).slice(0, 3);

  const memberName = (id) => {
    if (!id) return '—';
    return nameById([], id) || 'Member';
  };

  if (isLoading) {
    return <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>;
  }

  const quickActions = [
    { label: 'Create Event', icon: CalendarPlus, to: '/events/new?type=internal', accent: 'blue' },
    { label: 'View Registrations', icon: Users, to: '/events/registrations', accent: 'emerald' },
    { label: 'Take Attendance', icon: ClipboardCheck, to: '/events/attendance', accent: 'violet' },
    { label: 'Send Message', icon: Send, to: '/events/communication', accent: 'amber' },
    { label: 'Open Raffle', icon: Ticket, to: '/events/raffle', accent: 'rose' },
    { label: 'View Feedback', icon: MessageSquare, to: '/events/feedback', accent: 'slate' },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Event Management"
        subtitle="Plan, run and review events across the organization"
        backTo="/"
        actions={(
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Link to="/events/new?type=internal" className="block w-full sm:w-auto">
              <span className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 sm:w-auto"><Plus size={16} /> Create Event</span>
            </Link>
            <Link to="/events/external" className="block w-full sm:w-auto">
              <span className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:w-auto"><CalendarDays size={16} /> Recent Events</span>
            </Link>
          </div>
        )}
      />

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatCard label="Total Events" value={stats.total} icon={CalendarDays} accent="slate" />
        <StatCard label="Upcoming" value={stats.upcoming} icon={CalendarPlus} accent="blue" />
        <StatCard label="Today" value={stats.today} icon={Activity} accent="violet" />
        <StatCard label="Completed" value={stats.completed} icon={ClipboardList} accent="emerald" />
        <StatCard label="Internal" value={stats.internal} icon={Users} accent="slate" />
        <StatCard label="External" value={stats.external} icon={UserCheck} accent="amber" />
        <StatCard label="Registrations" value={stats.totalRegistrations} icon={Users} accent="blue" />
        <StatCard label="Pending Reg." value={stats.pendingRegistrations} icon={ClipboardList} accent="amber" />
        <StatCard label="Confirmed" value={stats.confirmedRegistrations} icon={UserCheck} accent="emerald" />
        <StatCard label="Attended" value={stats.attended} icon={ClipboardCheck} accent="violet" />
        <StatCard label="Pending Feedback" value={Math.max(0, stats.pendingFeedback)} icon={Star} accent="rose" />
      </div>

      {/* Quick actions */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {quickActions.map((a) => (
          <Link key={a.label} to={a.to} className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 text-center transition-shadow hover:shadow-md">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-slate-100 text-slate-700"><a.icon size={18} /></div>
            <span className="text-xs font-medium text-slate-700">{a.label}</span>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Upcoming events */}
        <Panel title="Upcoming Events" link="/events/internal">
          {upcoming.length === 0 ? <EmptyState icon={CalendarDays} title="No upcoming events" message="Create an event to get started." /> : (
            <div className="space-y-2">
              {upcoming.map((e) => (
                <Link key={e.id} to={`/events/${e.id}`} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 hover:bg-slate-50">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{e.name}</div>
                    <div className="text-xs text-slate-500">{eventDateLabel(e)} · {e.type === 'internal' ? 'Internal' : 'External'}</div>
                  </div>
                  {statusBadge(e.status)}
                </Link>
              ))}
            </div>
          )}
        </Panel>

        {/* Recent events */}
        <Panel title="Recent Events" link="/events/external">
          {recent.length === 0 ? <EmptyState icon={CalendarDays} title="No events yet" message="Events you create appear here." /> : (
            <div className="space-y-2">
              {recent.map((e) => (
                <Link key={e.id} to={`/events/${e.id}`} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 hover:bg-slate-50">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{e.name}</div>
                    <div className="text-xs text-slate-500">{EVENT_STATUS[e.status]?.label}</div>
                  </div>
                  <span className="text-xs text-slate-400">{eventDateLabel(e)}</span>
                </Link>
              ))}
            </div>
          )}
        </Panel>

        {/* Recent registrations */}
        <Panel title="Recent Registrations" link="/events/registrations">
          {recentReg.length === 0 ? <EmptyState icon={Users} title="No registrations" message="Registrations will show here." /> : (
            <div className="space-y-2">
              {recentReg.map((r) => {
                const ev = events.find((x) => x.id === r.event_id);
                return (
                  <div key={r.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900">{ev?.name || 'Event'}</div>
                      <div className="text-xs text-slate-500">{r.participant_type === 'internal' ? 'Internal manpower' : 'External participant'}</div>
                    </div>
                    {statusBadge(r.status, { pending: { label: 'Pending', cls: 'bg-amber-100 text-amber-700' }, approved: { label: 'Approved', cls: 'bg-blue-100 text-blue-700' }, confirmed: { label: 'Confirmed', cls: 'bg-emerald-100 text-emerald-700' }, waitlisted: { label: 'Waitlisted', cls: 'bg-violet-100 text-violet-700' }, cancelled: { label: 'Cancelled', cls: 'bg-slate-100 text-slate-600' }, rejected: { label: 'Rejected', cls: 'bg-rose-100 text-rose-700' } })}
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        {/* Recent feedback */}
        <Panel title="Recent Feedback" link="/events/feedback">
          {recentFb.length === 0 ? <EmptyState icon={Star} title="No feedback yet" message="Feedback responses appear here." /> : (
            <div className="space-y-2">
              {recentFb.map((f) => {
                const ev = events.find((x) => x.id === f.event_id);
                return (
                  <div key={f.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900">{ev?.name || 'Event'}</div>
                      <div className="text-xs text-slate-500">Overall: {f.overall_rating || '—'}/5</div>
                    </div>
                    <div className="flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} className={n <= (f.overall_rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'} />)}</div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/events/internal" className="text-sm font-medium text-slate-700 hover:text-slate-900">Internal Events →</Link>
        <Link to="/events/external" className="text-sm font-medium text-slate-700 hover:text-slate-900">External Events →</Link>
        <Link to="/events/reports" className="text-sm font-medium text-slate-700 hover:text-slate-900">Reports →</Link>
        <Link to="/events/settings" className="text-sm font-medium text-slate-700 hover:text-slate-900">Settings →</Link>
      </div>
    </div>
  );
}

function Panel({ title, link, children }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        {link && <Link to={link} className="text-xs font-medium text-slate-500 hover:text-slate-900">View all</Link>}
      </div>
      {children}
    </div>
  );
}