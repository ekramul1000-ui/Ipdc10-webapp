import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, LEVEL_LABELS } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/MobileSelect';
import { Image } from '@/components/ui/image';
import DateField from '@/components/DateField';
import { Badge } from '@/components/ui/badge';
import InternalTransferSection from '@/components/manpower/InternalTransferSection';
import PreviousStatusSection from '@/components/manpower/PreviousStatusSection';
import { getSessionForDate } from '@/lib/session';
import { toast } from 'sonner';
import { Save, Upload, X, Check, AlertTriangle } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';

// Mirrors the manpower's per-level roles into the current session's
// SessionAssignment records, so editing a role here updates the session setup
// (and vice-versa). Creates/updates assignments for desired levels and removes
// any that no longer apply.
async function syncSessionAssignments(manpowerId, roleAssignments) {
  const session = getSessionForDate(new Date());
  if (!session || !manpowerId) return;
  const desired = (roleAssignments || [])
    .map((a) => a.split('::'))
    .filter(([lvl, rid]) => lvl && rid)
    .map(([level, role_id]) => ({ session, role_id, manpower_id: manpowerId, level }));
  const all = await base44.entities.SessionAssignment.list();
  const existing = (all || []).filter((a) => a.session === session && a.manpower_id === manpowerId);
  for (const d of desired) {
    const match = existing.find((e) => e.level === d.level);
    if (match) {
      if (match.role_id !== d.role_id) await base44.entities.SessionAssignment.update(match.id, { role_id: d.role_id });
    } else {
      await base44.entities.SessionAssignment.create(d);
    }
  }
  for (const e of existing) {
    if (!desired.some((d) => d.level === e.level)) {
      await base44.entities.SessionAssignment.delete(e.id);
    }
  }
}

const emptyForm = {
  full_name: '', photo_url: '', address: '', phone: '', email: '', gender: '',
  date_of_birth: '', administrative_level: '', administrative_levels: [], role_assignments: [],
  state_id: '', zone_id: '', unit_id: '', role_id: '', secondary_role_id: '',
  sector_id: '', responsibility_ids: [], manpower_type_id: '', financial_commitment: '',
  time_commitment: '', available_hours: '', areas_of_contribution: '', skills: '',
  experience: '', current_activities: '', joining_date: '', status: 'active', notes: '',
  status_achieved_date: '', previous_statuses: [], is_internal_transfer: false,
  transfer_from_unit_id: '', transfer_date: '',
};

export default function ManpowerForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { isLoading: lookupsLoading, states, zones, units, roles, responsibilities, sectors, manpowerTypes } = useLookups();
  const existing = useQuery({
    queryKey: ['manpower', id],
    queryFn: () => base44.entities.Manpower.get(id),
    enabled: isEdit,
  });
  // All manpower records, used to detect duplicates (same name + phone, or
  // same name in a different unit) before saving. The user can still proceed.
  const allManpower = useQuery({
    queryKey: ['manpower'],
    queryFn: () => base44.entities.Manpower.list(),
  });

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [transferMemberId, setTransferMemberId] = useState(null);
  const [dupWarning, setDupWarning] = useState(null);

  useEffect(() => {
    if (isEdit && existing.data) {
      const data = { ...existing.data };
      // Records assigned via Session Setup before the schema carried
      // administrative_levels may store the role in role_assignments only —
      // derive the level list so the per-level role dropdowns render on edit.
      if (!data.administrative_levels || data.administrative_levels.length === 0) {
        if (data.role_assignments && data.role_assignments.length) {
          data.administrative_levels = data.role_assignments
            .map((a) => a.split('::')[0])
            .filter(Boolean);
        } else if (data.administrative_level) {
          data.administrative_levels = [data.administrative_level];
        }
      }
      setForm({ ...emptyForm, ...data });
    }
  }, [isEdit, existing.data]);

  // Prefill from query params (e.g. "Add Manpower" from Unit View). Applied
  // once per unit param so a manually chosen state is never overwritten.
  // Zone-less units (states without zones) carry their own state_id.
  const prefillRef = useRef(null);
  useEffect(() => {
    if (isEdit) return;
    const params = new URLSearchParams(window.location.search);
    const uid = params.get('unit_id');
    if (!uid || prefillRef.current === uid) return;
    const u = units.find((x) => x.id === uid);
    if (!u) return;
    prefillRef.current = uid;
    const z = zones.find((x) => x.id === u.zone_id);
    setForm((f) => ({ ...f, administrative_level: 'unit', administrative_levels: ['unit'], role_assignments: [], state_id: z?.state_id || u.state_id || '', zone_id: u.zone_id || '', unit_id: uid }));
  }, [isEdit, units, zones]);

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: null }));
  };

  const levels = form.administrative_levels || [];
  const showState = levels.some((l) => ['state', 'zone', 'unit'].includes(l));
  const showZone = levels.some((l) => ['zone', 'unit'].includes(l));
  const showUnit = levels.includes('unit');

  const levelResponsibilities = useMemo(() => {
    if (levels.length === 0) return responsibilities;
    return responsibilities.filter((r) => levels.includes(r.administrative_level));
  }, [responsibilities, levels]);
  const stateZones = useMemo(() => zones.filter((z) => z.state_id === form.state_id), [zones, form.state_id]);
  // Some states have no zones — their units sit directly under the state.
  const stateHasNoZones = !!form.state_id && (states.find((s) => s.id === form.state_id) || {}).has_zones === false;
  const zoneUnits = useMemo(
    () => (stateHasNoZones ? units.filter((u) => u.state_id === form.state_id) : units.filter((u) => u.zone_id === form.zone_id)),
    [units, form.zone_id, form.state_id, stateHasNoZones]
  );

  // Members of the source unit, listed once an internal transfer is selected.
  const transferMembersQ = useQuery({
    queryKey: ['manpower', 'transfer', form.transfer_from_unit_id],
    queryFn: () => base44.entities.Manpower.list(),
    enabled: !isEdit && form.is_internal_transfer && !!form.transfer_from_unit_id,
  });
  const transferMembers = (transferMembersQ.data || []).filter((p) => p.unit_id === form.transfer_from_unit_id);

  const sortedTypes = useMemo(
    () => [...manpowerTypes].sort((a, b) => (a.hierarchy_order ?? 9999) - (b.hierarchy_order ?? 9999)),
    [manpowerTypes]
  );

  // "Well Wisher" status: its achieved date and the joining date are the same —
  // entering either one automatically fills the other (current + previous rows).
  const wellWisherId = useMemo(
    () => (manpowerTypes.find((t) => (t.name || '').trim().toLowerCase() === 'well wisher') || {}).id,
    [manpowerTypes]
  );
  const isWellWisherType = (typeId) => !!typeId && typeId === wellWisherId;

  const setJoiningDate = (v) => setForm((f) => ({
    ...f,
    joining_date: v,
    previous_statuses: (f.previous_statuses || []).map((r) =>
      isWellWisherType(r.manpower_type_id) ? { ...r, date: v, session: getSessionForDate(v) } : r
    ),
    ...(isWellWisherType(f.manpower_type_id) ? { status_achieved_date: v } : {}),
  }));
  const setStatusAchievedDate = (v) => setForm((f) => ({
    ...f,
    status_achieved_date: v,
    ...(isWellWisherType(f.manpower_type_id) ? { joining_date: v } : {}),
  }));
  const onStatusTypeChange = (v) => setForm((f) => {
    const patch = { manpower_type_id: v };
    if (isWellWisherType(v)) {
      if (f.joining_date) patch.status_achieved_date = f.joining_date;
      else if (f.status_achieved_date) patch.joining_date = f.status_achieved_date;
    }
    return { ...f, ...patch };
  });
  const handlePrevStatuses = (rows) => setForm((f) => {
    const prev = f.previous_statuses || [];
    let joining_date = f.joining_date;
    if (rows.length === prev.length) {
      rows.forEach((r, i) => {
        if (isWellWisherType(r.manpower_type_id) && r.date && r.date !== prev[i]?.date) joining_date = r.date;
      });
    }
    return { ...f, previous_statuses: rows, joining_date };
  });

  // Picking a member to transfer loads their full details into the form.
  const handleTransferMember = (memberId) => {
    const m = transferMembers.find((x) => x.id === memberId);
    setTransferMemberId(m ? m.id : null);
    if (!m) return;
    const { id, created_date, updated_date, created_by_id, ...rest } = m;
    setForm((f) => ({
      ...f,
      ...rest,
      previous_statuses: (m.previous_statuses || []).map((r) => ({ ...r })),
      administrative_levels: m.administrative_levels || f.administrative_levels,
      is_internal_transfer: true,
      transfer_from_unit_id: m.unit_id,
      // the member's old unit is the source, not the target — the user picks
      // the target unit below (or keeps the one pre-filled from ?unit_id=)
      unit_id: f.unit_id || '',
      // normalize empty lookup fields so placeholders render and selects behave
      state_id: m.state_id || '',
      zone_id: m.zone_id || '',
      gender: m.gender || '',
      manpower_type_id: m.manpower_type_id || '',
      contribution_level: m.contribution_level || 'moderate',
      commitment_level: m.commitment_level || 'moderate',
    }));
  };

  const toggleLevel = (lvl) => {
    setForm((f) => {
      const cur = f.administrative_levels || [];
      const has = cur.includes(lvl);
      const next = has ? cur.filter((x) => x !== lvl) : [...cur, lvl];
      const roleAssignments = (f.role_assignments || []).filter((a) => !a.startsWith(lvl + '::'));
      const firstRole = roleAssignments.map((a) => a.split('::')[1]).find(Boolean) || '';
      return { ...f, administrative_levels: next, role_assignments: roleAssignments, administrative_level: next[0] || '', role_id: firstRole };
    });
  };
  const setLevelRole = (lvl, rid) => {
    setForm((f) => {
      const rest = (f.role_assignments || []).filter((a) => !a.startsWith(lvl + '::'));
      const next = rid ? [...rest, `${lvl}::${rid}`] : rest;
      const firstRole = next.map((a) => a.split('::')[1]).find(Boolean) || '';
      return { ...f, role_assignments: next, role_id: firstRole };
    });
  };
  const levelRole = (lvl) => {
    const a = (form.role_assignments || []).find((x) => x.startsWith(lvl + '::'));
    return a ? a.split('::')[1] : '';
  };
  const onStateChange = (val) => setForm((f) => ({ ...f, state_id: val, zone_id: '', unit_id: '' }));
  const onZoneChange = (val) => setForm((f) => ({ ...f, zone_id: val, unit_id: '' }));

  const toggleResponsibility = (rid) => {
    setForm((f) => {
      const has = f.responsibility_ids.includes(rid);
      return { ...f, responsibility_ids: has ? f.responsibility_ids.filter((x) => x !== rid) : [...f.responsibility_ids, rid] };
    });
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      set('photo_url', file_url);
    } catch (err) {
      toast.error('Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  const validate = () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = 'Name is required';
    if (!form.administrative_levels || form.administrative_levels.length === 0) e.administrative_level = 'Select at least one administrative level';
    if (showState && !form.state_id) e.state_id = 'State is required';
    if (showZone && !stateHasNoZones && !form.zone_id) e.zone_id = 'Zone is required';
    if (showUnit && !form.unit_id) e.unit_id = 'Unit is required';
    if (!isEdit && form.is_internal_transfer) {
      if (!form.transfer_from_unit_id) e.transfer_from_unit_id = 'Select the unit to transfer from';
      if (!transferMemberId) e.transfer_member = 'Select the member to transfer';
      if (showUnit && !form.unit_id) e.unit_id = 'Target unit is required';
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Invalid email format';
    if (form.phone && form.phone.replace(/[\d\s+()-]/g, '')) e.phone = 'Invalid phone format';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const doSave = async () => {
    setSaving(true);
    try {
      const payload = { ...form };
      // Convert empty strings to null for optional / format-validated fields
      ['photo_url', 'email', 'date_of_birth', 'joining_date', 'address', 'gender',
       'state_id', 'zone_id', 'unit_id', 'role_id', 'secondary_role_id', 'sector_id',
       'manpower_type_id', 'areas_of_contribution', 'skills', 'experience',
       'current_activities', 'notes', 'phone', 'status_achieved_date',
       'transfer_date', 'transfer_from_unit_id'].forEach((k) => {
        if (payload[k] === '') payload[k] = null;
      });
      payload.is_internal_transfer = !!payload.is_internal_transfer;
      payload.previous_statuses = (form.previous_statuses || [])
        .filter((r) => r.manpower_type_id && r.date)
        .map((r) => ({ manpower_type_id: r.manpower_type_id, date: r.date, session: getSessionForDate(r.date) }));
      ['financial_commitment', 'time_commitment'].forEach((k) => { if (payload[k] === '') payload[k] = null; });
      if (payload.available_hours === '') payload.available_hours = null;
      let savedId = null;
      if (isEdit) {
        await base44.entities.Manpower.update(id, payload);
        savedId = id;
        toast.success('Manpower record updated');
      } else if (form.is_internal_transfer && transferMemberId) {
        // Internal transfer: move the existing member (with all their details)
        // into the target unit instead of creating a duplicate record.
        await base44.entities.Manpower.update(transferMemberId, payload);
        savedId = transferMemberId;
        toast.success('Manpower transferred with full details');
      } else {
        const created = await base44.entities.Manpower.create(payload);
        savedId = created?.id;
        toast.success('Manpower record created');
      }
      // Keep this member's current-session role assignments in sync with the
      // session setup, so changes made here reflect there (and vice-versa).
      if (savedId) {
        try { await syncSessionAssignments(savedId, form.role_assignments); } catch { toast.error('Role session sync failed'); }
      }
      qc.invalidateQueries({ queryKey: ['manpower'] });
      qc.invalidateQueries({ queryKey: ['sessionAssignments'] });
      navigate('/manpower');
    } catch (err) {
      toast.error(isEdit ? 'Failed to update record' : 'Failed to create record');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error('Please fix the highlighted fields');
      return;
    }
    // Duplicate detection — warn but still allow saving.
    const all = allManpower.data || [];
    const normName = form.full_name.trim().toLowerCase();
    const normPhone = (form.phone || '').replace(/\D/g, '');
    const matches = all.filter((p) => (!isEdit || p.id !== id) && (p.full_name || '').trim().toLowerCase() === normName);
    const samePhone = normPhone ? matches.filter((p) => (p.phone || '').replace(/\D/g, '') === normPhone) : [];
    const diffUnit = matches.filter((p) => p.unit_id && form.unit_id && p.unit_id !== form.unit_id);
    const warnings = [];
    if (samePhone.length) warnings.push('A manpower with the same name and phone number already exists — this may be a duplicate record.');
    if (diffUnit.length) warnings.push('A manpower with this name already exists in another unit — a member should normally belong to only one unit.');
    if (warnings.length) {
      setDupWarning(warnings.join('\n\n'));
      return;
    }
    await doSave();
  };

  if (lookupsLoading || (isEdit && existing.isLoading)) {
    return <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={isEdit ? 'Edit Manpower' : 'Add Manpower'}
        subtitle={isEdit ? 'Update individual profile details' : 'Create a new manpower profile'}
        showBack
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Internal transfer (create only) */}
        {!isEdit && (
          <>
            <InternalTransferSection
              checked={form.is_internal_transfer}
              onCheckedChange={(v) => {
                set('is_internal_transfer', v);
                if (!v) { set('transfer_from_unit_id', ''); set('transfer_date', ''); setTransferMemberId(null); }
              }}
              units={units}
              fromUnitId={form.transfer_from_unit_id}
              onFromUnitChange={(v) => { set('transfer_from_unit_id', v); setTransferMemberId(null); }}
              members={transferMembers}
              memberId={transferMemberId}
              onMemberChange={handleTransferMember}
              transferDate={form.transfer_date}
              onTransferDateChange={(v) => set('transfer_date', v)}
              targetUnitId={form.unit_id}
            />
            {form.is_internal_transfer && (errors.transfer_member || errors.transfer_from_unit_id || errors.unit_id) && (
              <p className="-mt-4 text-xs text-rose-600">{errors.transfer_member || errors.transfer_from_unit_id || errors.unit_id}</p>
            )}
          </>
        )}

        {/* Photo + basic */}
        <Section title="Basic Information">
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
              {form.photo_url ? <Image src={form.photo_url} alt="preview" fittingType="fill" className="h-full w-full" /> : (
                <div className="grid h-full w-full place-items-center text-2xl font-semibold text-slate-400">{(form.full_name || '?').charAt(0).toUpperCase()}</div>
              )}
            </div>
            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <Upload size={15} /> {uploading ? 'Uploading…' : 'Upload Photo'}
                <input type="file" accept="image/*" className="hidden" onChange={handleUpload} disabled={uploading} />
              </label>
              {form.photo_url && (
                <button type="button" onClick={() => set('photo_url', '')} className="ml-2 text-xs text-rose-600 hover:underline">Remove</button>
              )}
            </div>
          </div>
          <Field label="Full Name" required error={errors.full_name}>
            <Input value={form.full_name} onChange={(e) => set('full_name', e.target.value)} placeholder="e.g. John Smith" />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Gender">
              <Select value={form.gender} onValueChange={(v) => set('gender', v)}>
                <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Date of Birth">
              <DateField value={form.date_of_birth} onChange={(v) => set('date_of_birth', v)} />
            </Field>
          </div>
        </Section>

        {/* Contact */}
        <Section title="Contact Information">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Telephone Number" error={errors.phone} mark>
              <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="e.g. +61 400 000 000" />
            </Field>
            <Field label="Email Address" error={errors.email} mark>
              <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="name@example.com" />
            </Field>
          </div>
          <Field label="Address">
            <Textarea value={form.address} onChange={(e) => set('address', e.target.value)} rows={2} placeholder="Street, suburb, city" />
          </Field>
        </Section>

        {/* Organization */}
        <Section title="Organizational Assignment">
          <Field label="Administrative Level" required error={errors.administrative_level}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Object.entries(LEVEL_LABELS).map(([k, v]) => {
                const checked = (form.administrative_levels || []).includes(k);
                return (
                  <button key={k} type="button" onClick={() => toggleLevel(k)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${checked ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>
                    {v}
                  </button>
                );
              })}
            </div>
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {showState && (
              <Field label="State" required={showState} error={errors.state_id}>
                <Select value={form.state_id} onValueChange={onStateChange}>
                  <SelectTrigger><SelectValue placeholder="Select state" /></SelectTrigger>
                  <SelectContent>{states.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            )}
            {showZone && !stateHasNoZones && (
              <Field label="Zone" required={showZone} error={errors.zone_id}>
                <Select value={form.zone_id} onValueChange={onZoneChange} disabled={!form.state_id}>
                  <SelectTrigger><SelectValue placeholder="Select zone" /></SelectTrigger>
                  <SelectContent>{stateZones.map((z) => <SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            )}
            {showUnit && (
              <Field label="Unit" required={showUnit} error={errors.unit_id}>
                <Select value={form.unit_id} onValueChange={(v) => set('unit_id', v)} disabled={!stateHasNoZones && !form.zone_id}>
                  <SelectTrigger><SelectValue placeholder="Select unit" /></SelectTrigger>
                  <SelectContent>{zoneUnits.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(form.administrative_levels || []).map((lvl) => (
              <Field key={lvl} label={`${LEVEL_LABELS[lvl]} Role`} mark={lvl === 'unit'}>
                <Select value={levelRole(lvl)} onValueChange={(v) => setLevelRole(lvl, v)}>
                  <SelectTrigger><SelectValue placeholder={`Select ${LEVEL_LABELS[lvl]} role`} /></SelectTrigger>
                  <SelectContent>
                    {roles.filter((r) => r.administrative_level === lvl).map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            ))}
          </div>
          <Field label="Sector">
            <Select value={form.sector_id} onValueChange={(v) => set('sector_id', v)}>
              <SelectTrigger><SelectValue placeholder="Select sector" /></SelectTrigger>
              <SelectContent>{sectors.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Current Status" mark>
            <Select value={form.manpower_type_id || undefined} onValueChange={onStatusTypeChange}>
              <SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger>
              <SelectContent>{sortedTypes.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Current Status Achieved Date" mark>
            <div className="flex items-center gap-2">
              <DateField value={form.status_achieved_date} onChange={setStatusAchievedDate} className="flex-1" />
              {form.status_achieved_date && (
                <Badge variant="secondary" className="shrink-0 whitespace-nowrap">{getSessionForDate(form.status_achieved_date)}</Badge>
              )}
            </div>
          </Field>
          <PreviousStatusSection
            currentTypeId={form.manpower_type_id}
            types={sortedTypes}
            rows={form.previous_statuses || []}
            onChange={handlePrevStatuses}
            dateForType={(typeId) => (isWellWisherType(typeId) ? form.joining_date : '')}
          />
          <Field label="Responsibilities">
            <div className="rounded-lg border border-slate-200 p-3">
              {levelResponsibilities.length === 0 ? (
                <p className="text-sm text-slate-400">No responsibilities defined for the selected level(s).</p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {levelResponsibilities.map((r) => {
                    const checked = form.responsibility_ids.includes(r.id);
                    return (
                      <button
                        key={r.id} type="button" onClick={() => toggleResponsibility(r.id)}
                        className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors ${checked ? 'border-slate-900 bg-slate-50' : 'border-slate-200 hover:bg-slate-50'}`}
                      >
                        <span className={`grid h-4 w-4 place-items-center rounded border ${checked ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'}`}>
                          {checked && <Check size={11} />}
                        </span>
                        {r.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </Field>
        </Section>

        {/* Contribution */}
        <Section title="Contribution & Commitment">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Financial Commitment ($)" mark>
              <Input type="number" min="0" value={form.financial_commitment} onChange={(e) => set('financial_commitment', e.target.value)} placeholder="Monthly amount" />
            </Field>
            <Field label="Time Commitment (hrs/week)">
              <Input type="number" min="0" value={form.time_commitment} onChange={(e) => set('time_commitment', e.target.value)} placeholder="Hours per week" />
            </Field>
            <Field label="Available Hours / week">
              <Input type="number" min="0" value={form.available_hours} onChange={(e) => set('available_hours', e.target.value)} />
            </Field>
          </div>
          <Field label="Areas of Contribution">
            <Input value={form.areas_of_contribution} onChange={(e) => set('areas_of_contribution', e.target.value)} placeholder="e.g. Education, Training" />
          </Field>
          <Field label="Skills">
            <Input value={form.skills} onChange={(e) => set('skills', e.target.value)} placeholder="Comma-separated skills" />
          </Field>
          <Field label="Experience">
            <Textarea value={form.experience} onChange={(e) => set('experience', e.target.value)} rows={2} />
          </Field>
          <Field label="Current Activities">
            <Textarea value={form.current_activities} onChange={(e) => set('current_activities', e.target.value)} rows={2} />
          </Field>
        </Section>

        {/* Status + dates */}
        <Section title="Status & Notes">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Joining Date">
              <DateField value={form.joining_date} onChange={setJoiningDate} />
            </Field>
            <Field label="Activity Status">
              <Select value={form.status} onValueChange={(v) => set('status', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Notes">
            <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={3} />
          </Field>
        </Section>

        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" disabled={saving} className="gap-2"><Save size={16} /> {saving ? 'Saving…' : 'Save Record'}</Button>
        </div>
      </form>

      {/* Duplicate-warning dialog — user can still save anyway. */}
      <Dialog open={!!dupWarning} onOpenChange={(o) => !o && setDupWarning(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><AlertTriangle className="text-amber-500" size={18} /> Possible Duplicate Manpower</DialogTitle>
          </DialogHeader>
          <p className="whitespace-pre-line text-sm text-slate-600">{dupWarning}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDupWarning(null)}>Cancel</Button>
            <Button onClick={() => { setDupWarning(null); doSave(); }}>Save Anyway</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <h3 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Field({ label, required, error, mark, children }) {
  return (
    <div>
      <Label className="mb-1.5 text-sm font-medium text-slate-700">
        {label}{required && <span className="text-rose-500"> *</span>}{mark && <span className="text-emerald-500"> *</span>}
      </Label>
      {children}
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}