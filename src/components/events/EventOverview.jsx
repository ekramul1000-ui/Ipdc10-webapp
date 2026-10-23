import React from 'react';
import { Link } from 'react-router-dom';
import { EVENT_STATUS, statusBadge, eventDateLabel } from '@/hooks/useEvents';
import { formatDate } from '@/hooks/useLookups';
import EmptyState from '@/components/EmptyState';

export default function EventOverview({ event }) {
  const rows = [
    ['Event Type', event.type === 'internal' ? 'Internal' : 'External'],
    ['Category', event.category || '—'],
    ['Description', event.description || '—'],
    ['Date', eventDateLabel(event)],
    ['Time', [event.start_time, event.end_time].filter(Boolean).join(' – ') || '—'],
    ['Venue', event.venue || '—'],
    ['Full Address', event.full_address || '—'],
    ['Organizer', event.organizer || '—'],
    ['Responsible Person', event.responsible_person_id ? 'Assigned' : '—'],
    ['Registration Window', [event.registration_start_date ? formatDate(event.registration_start_date) : '', event.registration_deadline ? formatDate(event.registration_deadline) : ''].filter(Boolean).join(' – ') || '—'],
    ['Max Capacity', event.max_capacity || 'Unlimited'],
    ['Eligibility', event.eligibility || '—'],
    ['Status', EVENT_STATUS[event.status]?.label || event.status],
    ['Instructions', event.instructions || '—'],
    ['Notes', event.notes || '—'],
  ];
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-sm font-semibold text-slate-800">Event Details</h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k} className="border-b border-slate-50 pb-2">
              <dt className="text-xs font-medium uppercase text-slate-400">{k}</dt>
              <dd className="mt-0.5 text-sm text-slate-800">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      {event.location_map_url && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-2 text-sm font-semibold text-slate-800">Location</h3>
          <a href={event.location_map_url} target="_blank" rel="noreferrer" className="text-sm text-blue-600 hover:underline">{event.location_map_url}</a>
        </div>
      )}
    </div>
  );
}