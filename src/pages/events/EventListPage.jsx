import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import { useEvents, EVENT_STATUS, statusBadge, eventDateLabel, isUpcoming, isCompleted, todayISO } from '@/hooks/useEvents';
import { Image as ImageUi } from '@/components/ui/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import ConfirmDialog from '@/components/ConfirmDialog';
import { toast } from 'sonner';
import { Plus, Search, Copy, Ban, CalendarDays, QrCode, Link as LinkIcon } from 'lucide-react';

const SORTS = {
  newest: (a, b) => (b.created_date || '').localeCompare(a.created_date || ''),
  oldest: (a, b) => (a.created_date || '').localeCompare(b.created_date || ''),
  upcoming: (a, b) => (a.event_date || '').localeCompare(b.event_date || ''),
  completed: (a, b) => (b.event_date || '').localeCompare(a.event_date || ''),
};

export default function EventListPage({ type }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { events, registrations, categories } = useEvents();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('newest');
  const [cancel, setCancel] = useState(null);
  const [qrEvent, setQrEvent] = useState(null);

  const list = useMemo(() => {
    let l = events.filter((e) => e.type === type);
    if (q.trim()) {
      const s = q.toLowerCase();
      l = l.filter((e) => [e.name, e.venue, e.organizer, e.category].some((v) => (v || '').toLowerCase().includes(s)));
    }
    if (status !== 'all') l = l.filter((e) => e.status === status);
    if (category !== 'all') l = l.filter((e) => e.category === category);
    return [...l].sort(SORTS[sort]);
  }, [events, type, q, status, category, sort]);

  const regCount = (id) => registrations.filter((r) => r.event_id === id).length;

  const duplicate = async (e) => {
    try {
      const { id, created_date, updated_date, created_by_id, ...rest } = e;
      await base44.entities.Event.create({ ...rest, name: `${e.name} (Copy)`, status: 'draft' });
      qc.invalidateQueries({ queryKey: ['events'] });
      toast.success('Event duplicated');
    } catch { toast.error('Failed to duplicate'); }
  };

  const doCancel = async () => {
    try {
      await base44.entities.Event.update(cancel.id, { status: 'cancelled' });
      qc.invalidateQueries({ queryKey: ['events'] });
      toast.success('Event cancelled');
    } catch { toast.error('Failed to cancel'); }
    setCancel(null);
  };

  const title = type === 'internal' ? 'Internal Events' : 'External Events';
  const subtitle = type === 'internal' ? 'Events for existing manpower members' : 'Events open to external participants';

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={title}
        subtitle={subtitle}
        backTo="/events"
        actions={<Link to={`/events/new?type=${type}`}><span className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"><Plus size={16} /> Create</span></Link>}
      />

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events…" className="pl-9" />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All status</SelectItem>
            {Object.entries(EVENT_STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest</SelectItem>
            <SelectItem value="oldest">Oldest</SelectItem>
            <SelectItem value="upcoming">Upcoming</SelectItem>
            <SelectItem value="completed">Recently Completed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No events found" message={`Create your first ${type} event.`} action={<Link to={`/events/new?type=${type}`}><Button className="gap-2"><Plus size={15} /> Create Event</Button></Link>} />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((e) => (
            <div key={e.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <Link to={`/events/${e.id}`} className="block h-32 w-full bg-slate-100">
                {e.cover_image_url ? <ImageUi src={e.cover_image_url} alt={e.name} fittingType="fill" className="h-full w-full" /> : <div className="grid h-full w-full place-items-center text-slate-300"><CalendarDays size={36} /></div>}
              </Link>
              <div className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/events/${e.id}`} className="min-w-0">
                    <div className="truncate font-semibold text-slate-900 hover:underline">{e.name}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{eventDateLabel(e)}{e.venue ? ` · ${e.venue}` : ''}</div>
                  </Link>
                  {statusBadge(e.status)}
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <Badge variant="secondary" className="text-xs">{regCount(e.id)} registered</Badge>
                  <div className="flex gap-1">
                    {type === 'external' && (
                      <button title="Public link & QR" aria-label="Public link and QR code" data-icon-btn onClick={() => setQrEvent(e)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><QrCode size={14} /></button>
                    )}
                    <button title="Duplicate" aria-label="Duplicate event" data-icon-btn onClick={() => duplicate(e)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><Copy size={14} /></button>
                    {e.status !== 'cancelled' && <button title="Cancel" aria-label="Cancel event" data-icon-btn onClick={() => setCancel(e)} className="rounded p-1.5 text-rose-500 hover:bg-rose-50"><Ban size={14} /></button>}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!cancel}
        title="Cancel this event?"
        description="The event will be marked as cancelled. This cannot be undone."
        confirmLabel="Cancel event"
        onConfirm={doCancel}
        onCancel={() => setCancel(null)}
      />

      {qrEvent && <QrDialog event={qrEvent} onClose={() => setQrEvent(null)} />}
    </div>
  );
}

function QrDialog({ event, onClose }) {
  const url = `${window.location.origin}/events/register/${event.id}`;
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(url)}`;
  const copy = () => { navigator.clipboard?.writeText(url); toast.success('Link copied'); };
  return (
    <div className="safe-top safe-bottom fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-5 text-center text-card-foreground" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold text-foreground">Public Registration</h3>
        <p className="mb-3 text-sm text-slate-500">{event.name}</p>
        <img src={qr} alt="QR code" className="mx-auto mb-3 h-44 w-44 rounded-lg border border-slate-200" />
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
          <LinkIcon size={14} className="shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate text-xs text-slate-600">{url}</span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={copy}>Copy Link</Button>
          <Button className="flex-1" onClick={() => window.open(url, '_blank')}>Open Form</Button>
        </div>
      </div>
    </div>
  );
}