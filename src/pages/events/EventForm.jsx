import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, LEVEL_LABELS } from '@/hooks/useLookups';
import { useEvents, EVENT_STATUS, todayISO } from '@/hooks/useEvents';
import PageHeader from '@/components/PageHeader';
import DateField from '@/components/DateField';
import { Image as ImageUi } from '@/components/ui/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/MobileSelect';
import { toast } from 'sonner';
import { Save, Upload, X } from 'lucide-react';

const empty = {
  name: '', type: 'internal', category: '', description: '', cover_image_url: '',
  event_date: todayISO(), start_time: '', end_time: '', venue: '', full_address: '',
  location_map_url: '', organizer: '', responsible_person_id: '',
  registration_start_date: '', registration_deadline: '', max_capacity: '',
  eligibility: '', status: 'draft', instructions: '', notes: '',
  state_id: '', zone_id: '', unit_id: '',
};

export default function EventForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const { states, zones, units, manpowerTypes } = useLookups();
  const { categories } = useEvents();
  // manpower for responsible person selection
  const [manpower, setManpower] = useState([]);
  const [form, setForm] = useState({ ...empty, type: params.get('type') === 'external' ? 'external' : 'internal' });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => { base44.entities.Manpower.list().then(setManpower).catch(() => {}); }, []);
  useEffect(() => {
    if (!isEdit) return;
    base44.entities.Event.get(id).then((e) => setForm({ ...empty, ...e })).catch(() => toast.error('Event not found'));
  }, [id, isEdit]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const stateZones = zones.filter((z) => z.state_id === form.state_id);
  const zoneUnits = units.filter((u) => u.zone_id === form.zone_id);

  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      set('cover_image_url', file_url);
    } catch { toast.error('Upload failed'); }
    finally { setUploading(false); }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Event name is required'); return; }
    if (!form.event_date) { toast.error('Event date is required'); return; }
    setSaving(true);
    try {
      const payload = { ...form, max_capacity: form.max_capacity === '' ? null : Number(form.max_capacity) };
      if (isEdit) { await base44.entities.Event.update(id, payload); toast.success('Event updated'); }
      else { await base44.entities.Event.create(payload); toast.success('Event created'); }
      qc.invalidateQueries({ queryKey: ['events'] });
      navigate('/events/internal');
    } catch { toast.error(isEdit ? 'Failed to update' : 'Failed to create'); }
    finally { setSaving(false); }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={isEdit ? 'Edit Event' : 'Create Event'} subtitle={isEdit ? 'Update event details' : 'Set up a new internal or external event'} />
      <form onSubmit={submit} className="space-y-6">
        <Section title="Basics">
          <Field label="Event Name" required><Input value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus /></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Event Type" required>
              <Select value={form.type} onValueChange={(v) => set('type', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="internal">Internal (existing manpower)</SelectItem>
                  <SelectItem value="external">External (public registration)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Category">
              <Select value={form.category} onValueChange={(v) => set('category', v)}>
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  {(categories.length ? categories : DEFAULT_CATEGORIES).map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Description"><Textarea value={form.description} onChange={(e) => set('description', e.target.value)} rows={3} /></Field>
          <Field label="Cover Image">
            <div className="flex items-center gap-4">
              <div className="h-24 w-40 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                {form.cover_image_url ? <ImageUi src={form.cover_image_url} alt="cover" fittingType="fill" className="h-full w-full" /> : <div className="grid h-full w-full place-items-center text-xs text-slate-400">No image</div>}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <Upload size={15} /> {uploading ? 'Uploading…' : 'Upload'}
                <input type="file" accept="image/*" className="hidden" onChange={upload} disabled={uploading} />
              </label>
              {form.cover_image_url && <button type="button" onClick={() => set('cover_image_url', '')} className="text-xs text-rose-600 hover:underline">Remove</button>}
            </div>
          </Field>
        </Section>

        <Section title="Date, Time & Venue">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Event Date" required><DateField value={form.event_date} onChange={(v) => set('event_date', v)} /></Field>
            <Field label="Start Time"><Input type="time" value={form.start_time} onChange={(e) => set('start_time', e.target.value)} /></Field>
            <Field label="End Time"><Input type="time" value={form.end_time} onChange={(e) => set('end_time', e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Venue"><Input value={form.venue} onChange={(e) => set('venue', e.target.value)} /></Field>
            <Field label="Full Address"><Input value={form.full_address} onChange={(e) => set('full_address', e.target.value)} /></Field>
          </div>
          <Field label="Location / Map URL"><Input value={form.location_map_url} onChange={(e) => set('location_map_url', e.target.value)} placeholder="https://maps.google.com/…" /></Field>
        </Section>

        <Section title="Organizer & Registration">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Organizer"><Input value={form.organizer} onChange={(e) => set('organizer', e.target.value)} /></Field>
            <Field label="Responsible Person">
              <Select value={form.responsible_person_id} onValueChange={(v) => set('responsible_person_id', v)}>
                <SelectTrigger><SelectValue placeholder="Select member" /></SelectTrigger>
                <SelectContent>{manpower.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Registration Start"><DateField value={form.registration_start_date} onChange={(v) => set('registration_start_date', v)} /></Field>
            <Field label="Registration Deadline"><DateField value={form.registration_deadline} onChange={(v) => set('registration_deadline', v)} /></Field>
            <Field label="Maximum Capacity"><Input type="number" min="0" value={form.max_capacity} onChange={(e) => set('max_capacity', e.target.value)} /></Field>
            <Field label="Participant Eligibility"><Input value={form.eligibility} onChange={(e) => set('eligibility', e.target.value)} placeholder="e.g. Members only, Open to all" /></Field>
          </div>
          <Field label="Event Status">
            <Select value={form.status} onValueChange={(v) => set('status', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(EVENT_STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        </Section>

        {form.type === 'internal' && (
          <Section title="Hierarchy Scope">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="State">
                <Select value={form.state_id} onValueChange={(v) => setForm((f) => ({ ...f, state_id: v, zone_id: '', unit_id: '' }))}>
                  <SelectTrigger><SelectValue placeholder="Any state" /></SelectTrigger>
                  <SelectContent>{states.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="Zone">
                <Select value={form.zone_id} onValueChange={(v) => setForm((f) => ({ ...f, zone_id: v, unit_id: '' }))} disabled={!form.state_id}>
                  <SelectTrigger><SelectValue placeholder="Any zone" /></SelectTrigger>
                  <SelectContent>{stateZones.map((z) => <SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="Unit">
                <Select value={form.unit_id} onValueChange={(v) => set('unit_id', v)} disabled={!form.zone_id}>
                  <SelectTrigger><SelectValue placeholder="Any unit" /></SelectTrigger>
                  <SelectContent>{zoneUnits.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            </div>
          </Section>
        )}

        <Section title="Additional">
          <Field label="Additional Instructions"><Textarea value={form.instructions} onChange={(e) => set('instructions', e.target.value)} rows={2} /></Field>
          <Field label="Notes"><Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} /></Field>
        </Section>

        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" disabled={saving} className="gap-2"><Save size={16} /> {saving ? 'Saving…' : 'Save Event'}</Button>
        </div>
      </form>
    </div>
  );
}

const DEFAULT_CATEGORIES = [
  { name: 'Conference' }, { name: 'Workshop' }, { name: 'Seminar' }, { name: 'Meeting' },
  { name: 'Training' }, { name: 'Community' }, { name: 'Fundraiser' }, { name: 'Social' },
];

function Section({ title, children }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <h3 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <div className="space-y-4">{children}</div>
    </div>
  );
}
function Field({ label, required, children }) {
  return (
    <div>
      <Label className="mb-1.5 text-sm font-medium text-slate-700">{label}{required && <span className="text-rose-500"> *</span>}</Label>
      {children}
    </div>
  );
}