import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, LEVEL_LABELS } from '@/hooks/useLookups';
import { seedDefaultRoles } from '@/lib/seedDefaults';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/MobileSelect';
import { toast } from 'sonner';
import { getSessionForDate } from '@/lib/session';
import { CalendarClock, Plus, Search, History, Save } from 'lucide-react';
import NewSetupDialog from '@/components/session/NewSetupDialog';
import RoleAssignmentCard from '@/components/session/RoleAssignmentCard';
import PrintMenu from '@/components/session/PrintMenu';
import PreviousSetupDialog from '@/components/session/PreviousSetupDialog';

function buildSessionOptions() {
  const current = getSessionForDate(new Date());
  const startYear = current ? parseInt(current.split('-')[0], 10) : new Date().getFullYear();
  const opts = [];
  for (let y = startYear - 3; y <= startYear + 2; y += 1) opts.push(`${y}-${y + 1}`);
  return opts;
}

export default function SessionSetup() {
  const qc = useQueryClient();
  const { roles, units, states, zones } = useLookups();

  const [session, setSession] = useState(getSessionForDate(new Date()));
  const [level, setLevel] = useState('all');
  const [roleSearch, setRoleSearch] = useState('');
  const [newSetupOpen, setNewSetupOpen] = useState(false);
  const [prevOpen, setPrevOpen] = useState(false);
  const [expanded, setExpanded] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    seedDefaultRoles().then((n) => {
      if (n > 0) qc.invalidateQueries({ queryKey: ['roles'] });
    }).catch(() => {});
  }, []);

  const assignmentsQ = useQuery({
    queryKey: ['sessionAssignments', session],
    queryFn: () => base44.entities.SessionAssignment.list(),
    enabled: !!session,
  });
  const assignments = (assignmentsQ.data || []).filter((a) => a.session === session);

  const manpowersQ = useQuery({
    queryKey: ['manpower'],
    queryFn: () => base44.entities.Manpower.list(),
  });
  const allManpower = manpowersQ.data || [];

  const filteredRoles = useMemo(() => {
    const text = roleSearch.trim().toLowerCase();
    return roles
      .filter((r) => level === 'all' || r.administrative_level === level)
      .filter((r) => !text || (r.name || '').toLowerCase().includes(text));
  }, [roles, level, roleSearch]);

  const assignmentsFor = (roleId) => assignments.filter((a) => a.role_id === roleId);

  const toggle = (roleId) => setExpanded((e) => ({ ...e, [roleId]: !e[roleId] }));

  // Assign: create the session assignment AND sync the manpower profile's role
  // fields (role_assignments + role_id) so the role shows in the edit form.
  const handleAssign = async (role, member) => {
    try {
      // Enforce one role per (manpower, level, session): remove any prior
      // assignment at this level so the session table and the profile's
      // role_assignments stay consistent (the form shows one role per level).
      const prior = assignments.filter((a) => a.manpower_id === member.id && a.level === role.administrative_level);
      for (const p of prior) await base44.entities.SessionAssignment.delete(p.id);
      await base44.entities.SessionAssignment.create({
        session,
        role_id: role.id,
        manpower_id: member.id,
        level: role.administrative_level,
      });
      const cur = member.role_assignments || [];
      const prefix = role.administrative_level + '::';
      const next = cur.filter((a) => !a.startsWith(prefix));
      next.push(prefix + role.id);
      const firstRole = next.map((a) => a.split('::')[1]).find(Boolean) || null;
      // Keep the profile's administrative levels in sync so the role dropdown
      // shows in the edit form (and the single role_id tracks the first role).
      const curLevels = member.administrative_levels || [];
      const nextLevels = curLevels.includes(role.administrative_level)
        ? curLevels
        : [...curLevels, role.administrative_level];
      await base44.entities.Manpower.update(member.id, {
        role_assignments: next,
        role_id: firstRole,
        administrative_levels: nextLevels,
        administrative_level: member.administrative_level || role.administrative_level,
      });
      qc.invalidateQueries({ queryKey: ['sessionAssignments'] });
      qc.invalidateQueries({ queryKey: ['manpower'] });
      toast.success(`${member.full_name} assigned to ${role.name}`);
    } catch {
      toast.error('Failed to assign');
    }
  };

  const handleRemove = async (assignment) => {
    try {
      const role = roles.find((r) => r.id === assignment.role_id);
      const m = allManpower.find((x) => x.id === assignment.manpower_id);
      await base44.entities.SessionAssignment.delete(assignment.id);
      if (m && role) {
        const prefix = role.administrative_level + '::';
        const cur = m.role_assignments || [];
        const next = cur.filter((a) => !(a.startsWith(prefix) && a.endsWith('::' + role.id)));
        const firstRole = next.map((a) => a.split('::')[1]).find(Boolean) || null;
        await base44.entities.Manpower.update(m.id, { role_assignments: next, role_id: firstRole });
      }
      qc.invalidateQueries({ queryKey: ['sessionAssignments'] });
      qc.invalidateQueries({ queryKey: ['manpower'] });
      toast.success('Assignment removed');
    } catch {
      toast.error('Failed to remove');
    }
  };

  // Save New Setup: persist a bookmark for this session+level so it appears in
  // Previous Setups (editable / deletable / printable later).
  const handleSaveSetup = async () => {
    setSaving(true);
    try {
      const existing = await base44.entities.SavedSetup.list();
      const dup = (existing || []).find((s) => s.session === session && (s.level || 'all') === level);
      if (dup) {
        toast.success('Setup already saved');
        return;
      }
      const title = level === 'all' ? `${session} — All Levels` : `${session} — ${LEVEL_LABELS[level]}`;
      await base44.entities.SavedSetup.create({ session, level, title });
      qc.invalidateQueries({ queryKey: ['savedSetups'] });
      toast.success('Setup saved');
    } catch {
      toast.error('Failed to save setup');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Session Setup"
        subtitle="Assign manpower to roles for a yearly session (Oct – Sep)"
        backTo="/"
        actions={
          <>
            <Button variant="outline" className="gap-2" onClick={() => setPrevOpen(true)}>
              <History size={16} /> Previous Setup
            </Button>
            <Button className="gap-2" onClick={() => setNewSetupOpen(true)}>
              <Plus size={16} /> New Setup
            </Button>
          </>
        }
      />

      {/* Setup controls */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Year (Session)</label>
          <Select value={session} onValueChange={setSession}>
            <SelectTrigger><SelectValue placeholder="Select year" /></SelectTrigger>
            <SelectContent>
              {buildSessionOptions().map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Hierarchy</label>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger><SelectValue placeholder="Select hierarchy" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Levels</SelectItem>
              {Object.entries(LEVEL_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Search Roles</label>
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={roleSearch} onChange={(e) => setRoleSearch(e.target.value)} placeholder="Search role…" className="pl-9" />
          </div>
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Session <span className="font-medium text-foreground">{session}</span> · {filteredRoles.length} role(s)
        </p>
        <PrintMenu session={session} roles={roles} assignments={assignments} manpowers={allManpower} />
      </div>

      {filteredRoles.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No roles found" message="Adjust the hierarchy filter or add roles first." />
      ) : (
        <div className="space-y-3">
          {filteredRoles.map((role) => (
            <RoleAssignmentCard
              key={role.id}
              role={role}
              assigned={assignmentsFor(role.id)}
              manpowers={allManpower}
              expanded={!!expanded[role.id]}
              onToggle={() => toggle(role.id)}
              onAssign={handleAssign}
              onRemove={handleRemove}
              units={units}
              states={states}
              zones={zones}
            />
          ))}
        </div>
      )}

      <div className="mt-6 flex justify-end">
        <Button className="gap-2" onClick={handleSaveSetup} disabled={saving}>
          <Save size={16} /> {saving ? 'Saving…' : 'Save New Setup'}
        </Button>
      </div>

      <NewSetupDialog
        open={newSetupOpen}
        onClose={() => setNewSetupOpen(false)}
        onConfirm={({ session: s, level: l }) => { setSession(s); setLevel(l || 'all'); }}
      />
      <PreviousSetupDialog
        open={prevOpen}
        onClose={() => setPrevOpen(false)}
        roles={roles}
        manpowers={allManpower}
        onEdit={(item) => { setSession(item.session); setLevel(item.level || 'all'); }}
      />
    </div>
  );
}