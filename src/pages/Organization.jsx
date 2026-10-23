import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, nameById } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import ConfirmDialog from '@/components/ConfirmDialog';
import { cascadeDelete, computeCascadeReport } from '@/lib/cascadeDelete';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  MapPin, Network, Layers, Plus, Pencil, Trash2, ChevronRight, ChevronDown, Users, Printer,
} from 'lucide-react';
import { printSections } from '@/utils/print';
import CardMenu from '@/components/CardMenu';

export default function Organization() {
  const qc = useQueryClient();
  const { isLoading, states, zones, units, roles } = useLookups();
  const manpower = useQuery({ queryKey: ['manpower'], queryFn: () => base44.entities.Manpower.list() });
  const events = useQuery({ queryKey: ['events'], queryFn: () => base44.entities.Event.list() });
  const [expanded, setExpanded] = useState({});
  const [modal, setModal] = useState(null); // { type: 'state'|'zone'|'unit', mode: 'add'|'edit', parent, item }
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);


  const people = manpower.data || [];
  const eventsData = events.data || [];
  const peopleCountFor = (type, id) => {
    if (type === 'state') return people.filter((p) => p.state_id === id).length;
    if (type === 'zone') return people.filter((p) => p.zone_id === id).length;
    if (type === 'unit') return people.filter((p) => p.unit_id === id).length;
    return 0;
  };
  const zonesForState = (sid) => zones.filter((z) => z.state_id === sid);
  const unitsForZone = (zid) => units.filter((u) => u.zone_id === zid);
  const unitsForState = (sid) => units.filter((u) => u.state_id === sid);

  // Print the hierarchy under a state: its zones and every unit (with counts).
  const printState = (state) => {
    const sZones = zonesForState(state.id);
    const zoneUnits = sZones.flatMap((z) => unitsForZone(z.id).map((u) => ({ ...u, zoneName: z.name })));
    const directUnits = state.has_zones === false ? unitsForState(state.id) : [];
    printSections({
      title: `${state.name} — Organization`,
      subtitle: `${sZones.length} zone(s) · ${directUnits.length + zoneUnits.length} unit(s) · ${peopleCountFor('state', state.id)} manpower`,
      sections: [
        ...(sZones.length ? [{
          heading: 'Zones',
          columns: [{ key: 'name', header: 'Zone' }, { key: 'units', header: 'Units' }, { key: 'manpower', header: 'Manpower' }],
          rows: sZones.map((z) => ({ name: z.name, units: unitsForZone(z.id).length, manpower: peopleCountFor('zone', z.id) })),
        }] : []),
        ...(directUnits.length ? [{
          heading: 'Units',
          columns: [{ key: 'name', header: 'Unit' }, { key: 'manpower', header: 'Manpower' }],
          rows: directUnits.map((u) => ({ name: u.name, manpower: peopleCountFor('unit', u.id) })),
        }] : []),
        ...(zoneUnits.length ? [{
          heading: 'Units by Zone',
          columns: [{ key: 'zone', header: 'Zone' }, { key: 'name', header: 'Unit' }, { key: 'manpower', header: 'Manpower' }],
          rows: zoneUnits.map((u) => ({ zone: u.zoneName, name: u.name, manpower: peopleCountFor('unit', u.id) })),
        }] : []),
      ],
    });
  };

  const toggle = (key) => setExpanded((e) => ({ ...e, [key]: !e[key] }));

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['states'] });
    qc.invalidateQueries({ queryKey: ['zones'] });
    qc.invalidateQueries({ queryKey: ['units'] });
  };

  const handleDelete = async () => {
    const t = deleteTarget;
    setDeleting(true);
    try {
      await cascadeDelete(t.type, t.item.id, { states, zones, units, manpower: people, events: eventsData });
      qc.invalidateQueries();
      toast.success(`${t.type === 'state' ? 'State' : t.type === 'zone' ? 'Zone' : 'Unit'} deleted with all related data`);
    } catch (err) {
      toast.error(`Failed to delete: ${err?.message || 'unknown error'}`);
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const deleteWarning = (t) => {
    if (!t) return '';
    const r = computeCascadeReport(t.type, t.item.id, { states, zones, units, manpower: people, events: eventsData });
    const parts = [];
    if (t.type === 'state') {
      if (r.zoneIds.length) parts.push(`${r.zoneIds.length} zone(s)`);
      if (r.unitIds.length) parts.push(`${r.unitIds.length} unit(s)`);
    }
    if (t.type === 'zone' && r.unitIds.length) parts.push(`${r.unitIds.length} unit(s)`);
    parts.push(`${r.peopleCount} manpower record(s)`);
    if (r.eventIds.length) parts.push(`${r.eventIds.length} event(s) + related data`);
    return `This will permanently delete: ${parts.join(', ')}. This cannot be undone.`;
  };

  if (isLoading || manpower.isLoading || events.isLoading) {
    return <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>;
  }

  return (
    <div>
      <PageHeader
        title="Organization"
        subtitle="Manage the Central → State → Zone → Unit hierarchy"
        actions={
          <Button onClick={() => setModal({ type: 'state', mode: 'add' })} className="gap-2"><Plus size={16} /> Add State</Button>
        }
      />

      <div className="mb-4 flex items-center gap-4 rounded-xl border border-violet-200 bg-violet-50 p-4">
        <div className="grid h-10 w-10 place-items-center rounded-lg bg-violet-600 text-white"><Layers size={18} /></div>
        <div>
          <div className="font-semibold text-slate-900">Central Level</div>
          <div className="text-sm text-slate-500">Highest administrative level — contains {states.length} state(s)</div>
        </div>
      </div>

      <div className="space-y-3">
        {states.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center text-slate-500">
            No states yet. Click "Add State" to begin building your hierarchy.
          </div>
        ) : (
          states.map((state) => {
            const stateKey = `s-${state.id}`;
            const sZones = zonesForState(state.id);
            const isOpen = expanded[stateKey];
            return (
              <div key={state.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center gap-2 p-3">
                  <button onClick={() => toggle(stateKey)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                    {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  </button>
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-blue-100 text-blue-700"><MapPin size={16} /></div>
                  <div className="flex-1">
                    <div className="font-semibold text-slate-900">{state.name}</div>
                    <div className="text-xs text-slate-500">{state.has_zones === false ? `${unitsForState(state.id).length} unit(s)` : `${sZones.length} zone(s)`} · {peopleCountFor('state', state.id)} manpower</div>
                  </div>
                  {state.has_zones === false ? (
                    <Button variant="ghost" size="sm" onClick={() => setModal({ type: 'unit', mode: 'add', parent: state, parentType: 'state' })} className="gap-1.5"><Plus size={14} /> Unit</Button>
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => setModal({ type: 'zone', mode: 'add', parent: state })} className="gap-1.5"><Plus size={14} /> Zone</Button>
                  )}
                  <CardMenu items={[
                    { label: 'Print', icon: <Printer size={14} />, onClick: () => printState(state) },
                    { label: 'Edit', icon: <Pencil size={14} />, onClick: () => setModal({ type: 'state', mode: 'edit', item: state }) },
                    { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => setDeleteTarget({ type: 'state', item: state }) },
                  ]} />
                </div>

                {isOpen && (
                  <div className="border-t border-slate-100 bg-slate-50 pl-10">
                    {state.has_zones === false ? (
                      unitsForState(state.id).length === 0 ? (
                        <div className="p-4 text-sm text-slate-400">No units yet. Add a unit under this state.</div>
                      ) : (
                        unitsForState(state.id).map((unit) => (
                          <div key={unit.id} className="flex items-center gap-2 border-b border-slate-100 p-3 last:border-0">
                            <div className="grid h-7 w-7 place-items-center rounded-lg bg-rose-100 text-rose-700"><Layers size={12} /></div>
                            <div className="flex-1">
                              <div className="text-sm font-medium text-slate-800">{unit.name}</div>
                              <div className="text-xs text-slate-500">{peopleCountFor('unit', unit.id)} manpower</div>
                            </div>
                            <CardMenu items={[
                              { label: 'Edit', icon: <Pencil size={14} />, onClick: () => setModal({ type: 'unit', mode: 'edit', item: unit, parentType: 'state' }) },
                              { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => setDeleteTarget({ type: 'unit', item: unit }) },
                            ]} />
                          </div>
                        ))
                      )
                    ) : sZones.length === 0 ? (
                      <div className="p-4 text-sm text-slate-400">No zones. Add a zone under this state.</div>
                    ) : (
                      sZones.map((zone) => {
                        const zoneKey = `z-${zone.id}`;
                        const zUnits = unitsForZone(zone.id);
                        const zOpen = expanded[zoneKey];
                        return (
                          <div key={zone.id} className="border-b border-slate-100 last:border-0">
                            <div className="flex items-center gap-2 p-3">
                              <button onClick={() => toggle(zoneKey)} className="rounded p-1 text-slate-400 hover:bg-slate-200">
                                {zOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                              </button>
                              <div className="grid h-8 w-8 place-items-center rounded-lg bg-amber-100 text-amber-700"><Network size={14} /></div>
                              <div className="flex-1">
                                <div className="font-medium text-slate-800">{zone.name}</div>
                                <div className="text-xs text-slate-500">{zUnits.length} unit(s) · {peopleCountFor('zone', zone.id)} manpower</div>
                              </div>
                              <Button variant="ghost" size="sm" onClick={() => setModal({ type: 'unit', mode: 'add', parent: zone })} className="gap-1.5"><Plus size={14} /> Unit</Button>
                              <CardMenu items={[
                                { label: 'Edit', icon: <Pencil size={14} />, onClick: () => setModal({ type: 'zone', mode: 'edit', item: zone, parent: state }) },
                                { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => setDeleteTarget({ type: 'zone', item: zone }) },
                              ]} />
                            </div>
                            {zOpen && (
                              <div className="border-t border-slate-100 pl-10">
                                {zUnits.length === 0 ? (
                                  <div className="p-3 text-sm text-slate-400">No units.</div>
                                ) : (
                                  zUnits.map((unit) => (
                                    <div key={unit.id} className="flex items-center gap-2 border-b border-slate-100 p-3 last:border-0">
                                      <div className="grid h-7 w-7 place-items-center rounded-lg bg-rose-100 text-rose-700"><Layers size={12} /></div>
                                      <div className="flex-1">
                                        <div className="text-sm font-medium text-slate-800">{unit.name}</div>
                                        <div className="text-xs text-slate-500">{peopleCountFor('unit', unit.id)} manpower</div>
                                      </div>
                                      <CardMenu items={[
                                        { label: 'Edit', icon: <Pencil size={14} />, onClick: () => setModal({ type: 'unit', mode: 'edit', item: unit, parent: zone }) },
                                        { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => setDeleteTarget({ type: 'unit', item: unit }) },
                                      ]} />
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {modal && (
        <OrgModal modal={modal} onClose={() => setModal(null)} onSaved={() => { invalidate(); setModal(null); }} />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={deleteTarget ? `Delete ${deleteTarget.item.name}?` : ''}
        description={deleteWarning(deleteTarget)}
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />

    </div>
  );
}

function OrgModal({ modal, onClose, onSaved }) {
  const { type, mode, parent, item, parentType } = modal;
  // Units can sit directly under a zone-less state instead of under a zone.
  const parentIsState = type === 'unit' && parentType === 'state';
  const [name, setName] = useState(item?.name || '');
  const [description, setDescription] = useState(item?.description || '');
  const [stateId, setStateId] = useState(
    parentIsState ? (item?.state_id || parent?.id || '')
      : type === 'zone' ? (parent?.id || item?.state_id || '')
      : ''
  );
  const [zoneId, setZoneId] = useState(parentIsState ? '' : (parent?.id || (type === 'unit' ? item?.zone_id : '')));
  const [hasZones, setHasZones] = useState(item?.has_zones !== false);
  const [saving, setSaving] = useState(false);

  const { states, zones } = useLookups();
  const stateZones = zones.filter((z) => z.state_id === stateId);

  const title = `${mode === 'edit' ? 'Edit' : 'Add'} ${type === 'state' ? 'State' : type === 'zone' ? 'Zone' : 'Unit'}`;

  const handleSave = async () => {
    if (!name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      if (type === 'state') {
        if (mode === 'edit') await base44.entities.State.update(item.id, { name, description, has_zones: hasZones });
        else await base44.entities.State.create({ name, description, has_zones: hasZones });
      } else if (type === 'zone') {
        if (mode === 'edit') await base44.entities.Zone.update(item.id, { name, description, state_id: stateId });
        else await base44.entities.Zone.create({ name, description, state_id: stateId });
      } else if (parentIsState) {
        if (mode === 'edit') await base44.entities.Unit.update(item.id, { name, description, state_id: stateId, zone_id: null });
        else await base44.entities.Unit.create({ name, description, state_id: stateId, zone_id: null });
      } else {
        if (mode === 'edit') await base44.entities.Unit.update(item.id, { name, description, zone_id: zoneId });
        else await base44.entities.Unit.create({ name, description, zone_id: zoneId });
      }
      toast.success(`${type === 'state' ? 'State' : type === 'zone' ? 'Zone' : 'Unit'} ${mode === 'edit' ? 'updated' : 'created'}`);
      onSaved();
    } catch (err) {
      toast.error('Failed to save');
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="mb-1.5">Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <div>
            <Label className="mb-1.5">Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
          {type === 'state' && (
            <div>
              <Label className="mb-1.5">Does this state have any zones?</Label>
              <Select value={hasZones ? 'yes' : 'no'} onValueChange={(v) => setHasZones(v === 'yes')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="yes">Yes — units sit under zones</SelectItem>
                  <SelectItem value="no">No — units are directly under the state</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {type === 'zone' && (
            <div>
              <Label className="mb-1.5">State</Label>
              <Select value={stateId} onValueChange={setStateId} disabled={mode === 'edit' && !!parent}>
                <SelectTrigger><SelectValue placeholder="Select state" /></SelectTrigger>
                <SelectContent>{states.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          {type === 'unit' && (
            parentIsState ? (
              <div>
                <Label className="mb-1.5">State</Label>
                <Input value={(states.find((s) => s.id === stateId) || {}).name || ''} disabled />
                <p className="mt-1 text-xs text-slate-400">Units sit directly under this state.</p>
              </div>
            ) : (
              <div>
                <Label className="mb-1.5">Zone</Label>
                <Select value={zoneId} onValueChange={setZoneId} disabled={mode === 'edit' && !!parent}>
                  <SelectTrigger><SelectValue placeholder="Select zone" /></SelectTrigger>
                  <SelectContent>{stateZones.map((z) => <SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}