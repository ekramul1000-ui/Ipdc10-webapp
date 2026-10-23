import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { Image as ImageUi } from '@/components/ui/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { CalendarDays, CheckCircle2 } from 'lucide-react';

const todayISO = () => new Date().toISOString().slice(0, 10);

export default function PublicRegister() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [event, setEvent] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [form, setForm] = useState({ full_name: '', email: '', mobile: '', address: '', organization: '', occupation: '', emergency_contact: '', additional_info: '', consent: false });
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => { base44.entities.Event.get(id).then(setEvent).catch(() => setNotFound(true)); }, [id]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim()) { toast.error('Full name is required'); return; }
    if (!form.consent) { toast.error('Please accept the consent to continue'); return; }
    setSaving(true);
    try {
      const ep = await base44.entities.ExternalParticipant.create({ event_id: id, ...form });
      await base44.entities.EventRegistration.create({ event_id: id, participant_type: 'external', external_participant_id: ep.id, status: 'pending', registration_date: todayISO(), consent: form.consent });
      qc.invalidateQueries({ queryKey: ['eventRegistrations'] });
      setDone(true);
    } catch { toast.error('Registration failed. Please try again.'); }
    finally { setSaving(false); }
  };

  if (notFound) return <Shell><div className="text-center"><h1 className="text-xl font-bold text-slate-900">Event not found</h1><p className="mt-2 text-slate-500">This registration link is invalid or the event has been removed.</p></div></Shell>;
  if (!event) return <Shell><div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div></Shell>;

  if (done) return (
    <Shell>
      <div className="text-center">
        <CheckCircle2 size={48} className="mx-auto text-emerald-500" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">Registration Submitted!</h1>
        <p className="mt-2 text-slate-500">Thank you for registering for <span className="font-medium">{event.name}</span>. The organizer will confirm your registration.</p>
      </div>
    </Shell>
  );

  const closed = event.status === 'cancelled' || event.status === 'completed' || (event.registration_deadline && event.registration_deadline < todayISO());

  return (
    <Shell>
      {event.cover_image_url ? <div className="h-40 w-full overflow-hidden rounded-xl"><ImageUi src={event.cover_image_url} alt={event.name} fittingType="fill" className="h-full w-full" /></div> : <div className="grid h-32 w-full place-items-center rounded-xl bg-slate-100 text-slate-300"><CalendarDays size={36} /></div>}
      <h1 className="mt-4 text-xl font-bold text-slate-900">{event.name}</h1>
      <p className="text-sm text-slate-500">{event.event_date}{event.venue ? ` · ${event.venue}` : ''}</p>
      {event.description && <p className="mt-2 text-sm text-slate-600">{event.description}</p>}

      {closed ? (
        <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Registration is closed for this event.</div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Registration Form</h2>
          <Field label="Full Name" required><Input value={form.full_name} onChange={(e) => set('full_name', e.target.value)} /></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Email"><Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
            <Field label="Mobile Number"><Input value={form.mobile} onChange={(e) => set('mobile', e.target.value)} /></Field>
          </div>
          <Field label="Address"><Textarea value={form.address} onChange={(e) => set('address', e.target.value)} rows={2} /></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Organization"><Input value={form.organization} onChange={(e) => set('organization', e.target.value)} /></Field>
            <Field label="Occupation"><Input value={form.occupation} onChange={(e) => set('occupation', e.target.value)} /></Field>
          </div>
          <Field label="Emergency Contact"><Input value={form.emergency_contact} onChange={(e) => set('emergency_contact', e.target.value)} /></Field>
          <Field label="Additional Information"><Textarea value={form.additional_info} onChange={(e) => set('additional_info', e.target.value)} rows={2} /></Field>
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.consent} onChange={(e) => set('consent', e.target.checked)} className="mt-0.5 h-4 w-4" />
            <span>I confirm the information above is accurate and consent to my participation in this event.</span>
          </label>
          <Button type="submit" disabled={saving} className="w-full">{saving ? 'Submitting…' : 'Submit Registration'}</Button>
        </form>
      )}
    </Shell>
  );
}

function Shell({ children }) {
  return <div className="min-h-screen bg-slate-50"><div className="mx-auto max-w-lg px-4 py-8">{children}</div></div>;
}
function Field({ label, required, children }) {
  return <div><Label className="mb-1.5">{label}{required && <span className="text-rose-500"> *</span>}</Label>{children}</div>;
}