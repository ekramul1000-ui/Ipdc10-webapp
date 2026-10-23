import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { seedDefaultMeetingTypes } from '@/lib/seedDefaults';
import SearchableSelect from '@/components/SearchableSelect';
import MeetingForm from '@/components/meetings/MeetingForm';
import MeetingRecords from '@/components/meetings/MeetingRecords';
import SavedMeetingGroups from '@/components/meetings/SavedMeetingGroups';
import MeetingGroupCard from '@/components/meetings/MeetingGroupCard';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { FolderOpen, Plus, MoreVertical, Save, Users, UserPlus } from 'lucide-react';

const LEVELS = [
  { value: 'central', label: 'Central' },
  { value: 'state', label: 'State' },
  { value: 'zone', label: 'Zone' },
  { value: 'unit', label: 'Unit' },
];
const LEVEL_LABEL = Object.fromEntries(LEVELS.map((l) => [l.value, l.label]));

function filterManpowerByGroup(pool, group) {
  let res = pool;
  if (group.state_id) res = res.filter((p) => p.state_id === group.state_id);
  if (group.zone_id) res = res.filter((p) => p.zone_id === group.zone_id);
  if (group.unit_id) res = res.filter((p) => p.unit_id === group.unit_id);
  if (Array.isArray(group.manpower_type_ids) && group.manpower_type_ids.length) res = res.filter((p) => group.manpower_type_ids.includes(p.manpower_type_id));
  if (Array.isArray(group.role_ids) && group.role_ids.length) res = res.filter((p) => group.role_ids.includes(p.role_id) || group.role_ids.includes(p.secondary_role_id));
  return res;
}

function TopBar({ view, setView, level, setLevel, meetingGroups, onSelectGroup, onOpenSaved, onOpenGroupCard }) {
  return (
    <div className="mb-4 flex items-stretch gap-2">
      <Button variant={view === 'records' ? 'default' : 'outline'} size="sm" onClick={() => setView('records')} className="flex-1 h-9 gap-1.5"><FolderOpen size={15} /> Records</Button>
      <div className="flex-1">
        <SearchableSelect options={LEVELS} value={level} onChange={setLevel} placeholder="Level" preserveOrder />
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="flex-1 h-9 gap-1.5"><Plus size={15} /> Meeting</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {meetingGroups.length === 0 ? (
            <div className="px-3 py-2 text-sm text-slate-400">No meeting groups yet.</div>
          ) : (
            meetingGroups.map((g) => (
              <DropdownMenuItem key={g.id} onClick={() => onSelectGroup(g.id)} className="gap-1.5"><Users size={13} /> {g.name}</DropdownMenuItem>
            ))
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" title="More" className="h-9 w-9 shrink-0"><MoreVertical size={16} /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onOpenGroupCard} className="gap-1.5"><UserPlus size={15} /> Meeting group</DropdownMenuItem>
          <DropdownMenuItem onClick={onOpenSaved} className="gap-1.5"><Save size={15} /> Saved meetings</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export default function Meetings() {
  const { states, zones, units, manpowerTypes, roles } = useLookups();
  const qc = useQueryClient();
  const [level, setLevel] = useState('unit');
  const [scopeId, setScopeId] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [view, setView] = useState('list');
  const [savedOpen, setSavedOpen] = useState(false);
  const [groupCardOpen, setGroupCardOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);

  const typesQ = useQuery({ queryKey: ['meetingTypes'], queryFn: () => base44.entities.MeetingType.list() });
  const meetingsQ = useQuery({ queryKey: ['meetings'], queryFn: () => base44.entities.Meeting.list() });
  const manpowerQ = useQuery({ queryKey: ['manpower'], queryFn: () => base44.entities.Manpower.list() });
  const groupsQ = useQuery({ queryKey: ['meetingGroups'], queryFn: () => base44.entities.MeetingGroup.list() });

  useEffect(() => {
    seedDefaultMeetingTypes()
      .then((n) => { if (n) qc.invalidateQueries({ queryKey: ['meetingTypes'] }); })
      .catch(() => {});
  }, []);

  const meetingTypes = typesQ.data || [];
  const meetingGroups = groupsQ.data || [];
  const levelMeetingGroups = useMemo(
    () => meetingGroups.filter((g) => Array.isArray(g.levels) && g.levels.includes(level)),
    [meetingGroups, level]
  );
  const levelMeetingTypes = useMemo(
    () => meetingTypes.filter((t) => !t.level || t.level === level),
    [meetingTypes, level]
  );
  const allMeetings = meetingsQ.data || [];
  const allManpower = manpowerQ.data || [];

  const selectedGroup = meetingGroups.find((g) => g.id === selectedGroupId) || null;
  const groupManpower = useMemo(
    () => (selectedGroup ? filterManpowerByGroup(allManpower, selectedGroup) : []),
    [selectedGroup, allManpower]
  );
  const formType = selectedGroup ? { name: selectedGroup.name, id: '' } : null;

  const levelLabel = LEVEL_LABEL[level] || '';

  const scopeOptions = useMemo(() => {
    if (level === 'state') return states.map((s) => ({ value: s.id, label: s.name }));
    if (level === 'zone') return zones.map((z) => ({ value: z.id, label: z.name }));
    if (level === 'unit') return units.map((u) => ({ value: u.id, label: u.name }));
    return [];
  }, [level, states, zones, units]);

  const manpowerOptions = useMemo(() => {
    let pool = allManpower;
    if (level === 'central') pool = allManpower.filter((p) => p.administrative_level === 'central');
    else if (level === 'state') pool = allManpower.filter((p) => p.state_id === scopeId);
    else if (level === 'zone') pool = allManpower.filter((p) => p.zone_id === scopeId);
    else if (level === 'unit') pool = allManpower.filter((p) => p.unit_id === scopeId);
    return pool
      .map((p) => ({ value: p.id, label: p.full_name }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [allManpower, level, scopeId]);

  const scopeLabel = useMemo(() => {
    if (level === 'central') return 'Central';
    const opt = scopeOptions.find((o) => o.value === scopeId);
    return opt ? opt.label : '';
  }, [level, scopeId, scopeOptions]);

  useEffect(() => { setScopeId(''); }, [level]);

  const handleSavedChanged = () => {
    qc.invalidateQueries({ queryKey: ['meetingGroups'] });
  };

  const handleGroupSaved = async (payload) => {
    await base44.entities.MeetingGroup.create(payload);
    toast.success('Meeting group created');
    qc.invalidateQueries({ queryKey: ['meetingGroups'] });
    setGroupCardOpen(false);
  };

  const handleGroupUpdated = async (id, payload) => {
    await base44.entities.MeetingGroup.update(id, payload);
    toast.success('Meeting group updated');
    qc.invalidateQueries({ queryKey: ['meetingGroups'] });
    setEditingGroup(null);
  };

  const onSelectGroup = (id) => {
    setSelectedGroupId(id);
    setView('form');
  };

  const closeForm = () => {
    setSelectedGroupId(null);
    setView('list');
  };

  const handleDeleteMeeting = async (id) => {
    await base44.entities.Meeting.delete(id);
    toast.success('Meeting deleted');
    qc.invalidateQueries({ queryKey: ['meetings'] });
  };

  const savedDialog = savedOpen && (
    <SavedMeetingGroups
      groups={meetingGroups}
      onClose={() => setSavedOpen(false)}
      onChanged={handleSavedChanged}
      onEdit={(g) => { setSavedOpen(false); setEditingGroup(g); }}
    />
  );

  const groupCard = groupCardOpen && (
    <MeetingGroupCard
      manpowerTypes={manpowerTypes}
      roles={roles}
      allManpower={allManpower}
      states={states}
      zones={zones}
      units={units}
      onClose={() => setGroupCardOpen(false)}
      onSaved={handleGroupSaved}
    />
  );

  const editingCard = editingGroup && (
    <MeetingGroupCard
      key={editingGroup.id}
      manpowerTypes={manpowerTypes}
      roles={roles}
      allManpower={allManpower}
      states={states}
      zones={zones}
      units={units}
      initialGroup={editingGroup}
      onClose={() => setEditingGroup(null)}
      onUpdate={handleGroupUpdated}
    />
  );

  if (view === 'records') {
    return (
      <div>
        <PageHeader title="Meetings" showBack subtitle="Meeting records by session" />
        <TopBar view={view} setView={setView} level={level} setLevel={setLevel} meetingGroups={levelMeetingGroups} onSelectGroup={onSelectGroup} onOpenSaved={() => setSavedOpen(true)} onOpenGroupCard={() => setGroupCardOpen(true)} />
        <MeetingRecords meetings={allMeetings} manpower={allManpower} onDelete={handleDeleteMeeting} />
        {savedDialog}
        {groupCard}
        {editingCard}
      </div>
    );
  }

  if (view === 'form' && formType) {
    const isGroupMode = !!selectedGroup;
    const formManpowerOptions = isGroupMode
      ? groupManpower.map((p) => ({ value: p.id, label: p.full_name })).sort((a, b) => a.label.localeCompare(b.label))
      : manpowerOptions;
    const formScopeLabel = isGroupMode ? selectedGroup.name : scopeLabel;
    return (
      <div>
        <PageHeader title="Meetings" showBack subtitle={`${formType.name} · ${levelLabel}`} />
        <TopBar view={view} setView={setView} level={level} setLevel={setLevel} meetingGroups={levelMeetingGroups} onSelectGroup={onSelectGroup} onOpenSaved={() => setSavedOpen(true)} onOpenGroupCard={() => setGroupCardOpen(true)} />
        {!isGroupMode && level !== 'central' && (
          <div className="mb-4 max-w-sm">
            <SearchableSelect options={scopeOptions} value={scopeId} onChange={setScopeId} placeholder={`Select ${levelLabel}`} />
          </div>
        )}
        <MeetingForm
          key={isGroupMode ? `group-${selectedGroup.id}` : `type-${formType.id}`}
          meetingType={formType}
          level={level}
          levelLabel={levelLabel}
          scopeLabel={formScopeLabel}
          manpowerOptions={formManpowerOptions}
          initialPresent={isGroupMode ? groupManpower.map((p) => p.id) : undefined}
          onCancel={closeForm}
          onSave={async (payload) => {
            await base44.entities.Meeting.create({ ...payload, scope_id: isGroupMode ? '' : (scopeId || '') });
            toast.success('Meeting saved');
            qc.invalidateQueries({ queryKey: ['meetings'] });
            setSelectedGroupId(null);
            setView('list');
          }}
        />
        {savedDialog}
        {groupCard}
        {editingCard}
      </div>
    );
  }

  // list view (default)
  const recent = [...allMeetings].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

  return (
    <div>
      <PageHeader title="Meetings" showBack subtitle="Create and manage meeting minutes" />
      <TopBar view={view} setView={setView} level={level} setLevel={setLevel} meetingGroups={levelMeetingGroups} onSelectGroup={onSelectGroup} onOpenSaved={() => setSavedOpen(true)} onOpenGroupCard={() => setGroupCardOpen(true)} />
      {level !== 'central' && (
        <div className="mb-4 max-w-sm">
          <SearchableSelect options={scopeOptions} value={scopeId} onChange={setScopeId} placeholder={`Select ${levelLabel}`} />
        </div>
      )}
      {groupCardOpen && groupCard}
      {editingCard}
      {recent.length === 0 ? (
        <EmptyState icon={Users} title="No meetings yet" message="Use + Meeting to create a meeting form." />
      ) : (
        <div className="space-y-3">
          {recent.map((m) => (
            <div key={m.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">{m.meeting_type}</div>
                  <div className="text-xs text-slate-500">{LEVEL_LABEL[m.level] || m.level} · {m.scope_label || ''} · {m.date}</div>
                </div>
                <div className="flex gap-3 text-xs text-slate-500">
                  <span>Present: {(m.present_ids || []).length}</span>
                  <span>Apology: {(m.apology_ids || []).length}</span>
                  <span>Absent: {(m.absent_ids || []).length}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {savedDialog}
    </div>
  );
}