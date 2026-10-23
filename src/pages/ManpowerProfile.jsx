import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, nameById, LEVEL_LABELS, formatDate } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Image } from '@/components/ui/image';
import { toast } from 'sonner';
import {
  Pencil, Power, Trash2, Phone, Mail, MapPin, Calendar, User, Briefcase,
  FolderTree, ListChecks, Activity, Clock, Award, BookOpen, FileText,
} from 'lucide-react';

export default function ManpowerProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { isLoading: lookupsLoading, states, zones, units, roles, responsibilities, sectors, manpowerTypes } = useLookups();
  const { data: person, isLoading } = useQuery({
    queryKey: ['manpower', id],
    queryFn: () => base44.entities.Manpower.get(id),
  });
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (isLoading || lookupsLoading) {
    return <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" /></div>;
  }
  if (!person) {
    return <div className="text-center text-slate-500">Record not found.</div>;
  }

  const toggleStatus = async () => {
    const newStatus = person.status === 'active' ? 'inactive' : 'active';
    await qc.cancelQueries({ queryKey: ['manpower'] });
    const prevPerson = qc.getQueryData(['manpower', id]);
    const prevList = qc.getQueryData(['manpower']);
    qc.setQueryData(['manpower', id], (old) => (old ? { ...old, status: newStatus } : old));
    qc.setQueryData(['manpower'], (old) =>
      (old || []).map((m) => (m.id === id ? { ...m, status: newStatus } : m))
    );
    try {
      await base44.entities.Manpower.update(id, { status: newStatus });
      toast.success(newStatus === 'active' ? 'Member activated' : 'Member deactivated');
    } catch {
      qc.setQueryData(['manpower', id], prevPerson);
      qc.setQueryData(['manpower'], prevList);
      toast.error('Failed to update status');
      return;
    }
    qc.invalidateQueries({ queryKey: ['manpower'] });
  };

  const handleDelete = async () => {
    try { await base44.entities.SessionAssignment.deleteMany({ manpower_id: id }); } catch {}
    await base44.entities.Manpower.delete(id);
    qc.invalidateQueries({ queryKey: ['manpower'] });
    qc.invalidateQueries({ queryKey: ['sessionAssignments'] });
    setDeleteOpen(false);
    navigate('/manpower');
  };

  const assignedResponsibilities = (person.responsibility_ids || []).map((rid) => nameById(responsibilities, rid)).filter(Boolean);
  const locationStr = [nameById(states, person.state_id), nameById(zones, person.zone_id), nameById(units, person.unit_id)].filter(Boolean).join(' • ');

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Member Profile"
        showBack
        actions={
          <>
            <Button variant="outline" onClick={() => navigate(`/manpower/${id}/edit`)} className="gap-2"><Pencil size={15} /> Edit</Button>
            <Button variant="outline" onClick={toggleStatus} className="gap-2"><Power size={15} /> {person.status === 'active' ? 'Deactivate' : 'Activate'}</Button>
            <Button variant="outline" onClick={() => setDeleteOpen(true)} className="gap-2 text-rose-600 hover:text-rose-700"><Trash2 size={15} /> Delete</Button>
          </>
        }
      />

      {/* Header card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
            {person.photo_url ? <Image src={person.photo_url} alt={person.full_name} fittingType="fill" className="h-full w-full" /> : (
              <div className="grid h-full w-full place-items-center text-3xl font-semibold text-muted-foreground">{(person.full_name || '?').charAt(0).toUpperCase()}</div>
            )}
          </div>
          <div className="flex-1 text-center sm:text-left">
            <h2 className="text-xl font-bold text-slate-900">{person.full_name}</h2>
            <p className="text-slate-500">{nameById(roles, person.role_id) || 'No role assigned'}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
              <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{LEVEL_LABELS[person.administrative_level]}</span>
              <span className={`rounded-md px-2.5 py-1 text-xs font-medium ${person.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{person.status === 'active' ? 'Active' : 'Inactive'}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <InfoCard title="Contact Information" icon={Phone}>
          <Row icon={Phone} label="Telephone" value={person.phone || '—'} />
          <Row icon={Mail} label="Email" value={person.email || '—'} />
          <Row icon={MapPin} label="Address" value={person.address || '—'} />
          <Row icon={Calendar} label="Date of Birth" value={person.date_of_birth ? formatDate(person.date_of_birth) : '—'} />
          <Row icon={User} label="Gender" value={person.gender ? person.gender.charAt(0).toUpperCase() + person.gender.slice(1) : '—'} />
        </InfoCard>

        <InfoCard title="Organizational Information" icon={Briefcase}>
          <Row icon={Briefcase} label="Level" value={LEVEL_LABELS[person.administrative_level]} />
          {nameById(states, person.state_id) && <Row icon={MapPin} label="State" value={nameById(states, person.state_id)} />}
          {nameById(zones, person.zone_id) && <Row icon={MapPin} label="Zone" value={nameById(zones, person.zone_id)} />}
          {nameById(units, person.unit_id) && <Row icon={MapPin} label="Unit" value={nameById(units, person.unit_id)} />}
          <Row icon={Briefcase} label="Primary Role" value={nameById(roles, person.role_id) || '—'} />
          {nameById(roles, person.secondary_role_id) && <Row icon={Briefcase} label="Secondary Role" value={nameById(roles, person.secondary_role_id)} />}
          <Row icon={FolderTree} label="Sector" value={nameById(sectors, person.sector_id) || '—'} />
          <Row icon={Activity} label="Manpower Type" value={nameById(manpowerTypes, person.manpower_type_id) || '—'} />
          <Row icon={Calendar} label="Joining Date" value={person.joining_date ? formatDate(person.joining_date) : '—'} />
        </InfoCard>

        <InfoCard title="Responsibilities" icon={ListChecks}>
          {assignedResponsibilities.length === 0 ? (
            <p className="text-sm text-muted-foreground">No responsibilities assigned.</p>
          ) : (
            <ul className="space-y-2">
              {assignedResponsibilities.map((r, i) => (
                <li key={i} className="flex items-center gap-2 text-sm text-slate-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-900" /> {r}
                </li>
              ))}
            </ul>
          )}
        </InfoCard>

        <InfoCard title="Contribution & Commitment" icon={Award}>
          <Row icon={Award} label="Financial Commitment" value={person.financial_commitment ? `$${person.financial_commitment}` : '—'} />
          <Row icon={Clock} label="Time Commitment" value={person.time_commitment ? `${person.time_commitment} hrs/week` : '—'} />
          <Row icon={Clock} label="Available Hours" value={person.available_hours ? `${person.available_hours} hrs/week` : '—'} />
          <Row icon={FolderTree} label="Areas of Contribution" value={person.areas_of_contribution || '—'} />
          <Row icon={BookOpen} label="Skills" value={person.skills || '—'} />
          <Row icon={BookOpen} label="Experience" value={person.experience || '—'} />
          <Row icon={Activity} label="Current Activities" value={person.current_activities || '—'} />
        </InfoCard>

        {person.notes && (
          <div className="lg:col-span-2">
            <InfoCard title="Notes" icon={FileText}>
              <p className="whitespace-pre-wrap text-sm text-slate-700">{person.notes}</p>
            </InfoCard>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete ${person.full_name}?`}
        description="This will permanently remove the manpower record. This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </div>
  );
}

function InfoCard({ title, icon: Icon, children }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-center gap-2">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-600"><Icon size={16} /></div>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Row({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <Icon size={15} className="mt-0.5 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-sm text-slate-800 break-words">{value}</div>
      </div>
    </div>
  );
}