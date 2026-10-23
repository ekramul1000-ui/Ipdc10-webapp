import React, { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import MultiSelectDropdown from '@/components/meetings/MultiSelectDropdown';
import SearchableSelect from '@/components/SearchableSelect';
import { Save, X, Users } from 'lucide-react';
import { toast } from 'sonner';

const LEVEL_OPTIONS = [
  { value: 'central', label: 'Central' },
  { value: 'state', label: 'State' },
  { value: 'zone', label: 'Zone' },
  { value: 'unit', label: 'Unit' },
];

export default function MeetingGroupCard({ manpowerTypes = [], roles = [], allManpower = [], states = [], zones = [], units = [], initialGroup, onClose, onSaved, onUpdate }) {
  const isEdit = !!initialGroup;
  const [name, setName] = useState(initialGroup?.name || '');
  const [levels, setLevels] = useState(() => (initialGroup?.levels || []).filter((l) => LEVEL_OPTIONS.some((o) => o.value === l)));
  const [manpowerTypeIds, setManpowerTypeIds] = useState(() => (initialGroup?.manpower_type_ids || []).filter((id) => manpowerTypes.some((t) => t.id === id)));
  const [roleIds, setRoleIds] = useState(() => (initialGroup?.role_ids || []).filter((id) => roles.some((r) => r.id === id)));
  const [stateId, setStateId] = useState(initialGroup?.state_id || '');
  const [zoneId, setZoneId] = useState(initialGroup?.zone_id || '');
  const [unitId, setUnitId] = useState(initialGroup?.unit_id || '');
  const [saving, setSaving] = useState(false);

  const typeOptions = useMemo(() => manpowerTypes.map((t) => ({ value: t.id, label: t.name })), [manpowerTypes]);
  const roleOptions = useMemo(() => roles.map((r) => ({ value: r.id, label: r.name })), [roles]);
  const stateOptions = useMemo(() => states.map((s) => ({ value: s.id, label: s.name })), [states]);
  const zoneOptions = useMemo(() => zones.map((z) => ({ value: z.id, label: z.name })), [zones]);
  const unitOptions = useMemo(() => units.map((u) => ({ value: u.id, label: u.name })), [units]);

  const matched = useMemo(() => {
    let res = allManpower;
    if (stateId) res = res.filter((p) => p.state_id === stateId);
    if (zoneId) res = res.filter((p) => p.zone_id === zoneId);
    if (unitId) res = res.filter((p) => p.unit_id === unitId);
    if (manpowerTypeIds.length) res = res.filter((p) => manpowerTypeIds.includes(p.manpower_type_id));
    if (roleIds.length) res = res.filter((p) => roleIds.includes(p.role_id) || roleIds.includes(p.secondary_role_id));
    return res;
  }, [allManpower, manpowerTypeIds, roleIds, stateId, zoneId, unitId]);

  const handleSave = async () => {
    if (!name.trim()) { toast.error('Enter a group name'); return; }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        levels,
        manpower_type_ids: manpowerTypeIds,
        role_ids: roleIds,
        state_id: stateId || undefined,
        zone_id: zoneId || undefined,
        unit_id: unitId || undefined,
      };
      if (isEdit) {
        await onUpdate(initialGroup.id, payload);
      } else {
        await onSaved(payload);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto p-0">
        <div className="overflow-hidden rounded-xl bg-white">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-primary px-4 py-3">
            <div className="text-base font-bold text-white">{isEdit ? 'Edit meeting group' : 'New meeting group'}</div>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/20" onClick={onClose}><X size={16} /></Button>
          </div>
          <div className="space-y-3 p-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">Group name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Zone workers" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">Organizational hierarchy</label>
              <MultiSelectDropdown options={LEVEL_OPTIONS} selected={levels} onChange={setLevels} placeholder="All levels" />
            </div>
            {levels.includes('state') && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">State</label>
                <SearchableSelect options={stateOptions} value={stateId} onChange={setStateId} placeholder="Select state" />
              </div>
            )}
            {levels.includes('zone') && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">Zone</label>
                <SearchableSelect options={zoneOptions} value={zoneId} onChange={setZoneId} placeholder="Select zone" />
              </div>
            )}
            {levels.includes('unit') && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">Unit</label>
                <SearchableSelect options={unitOptions} value={unitId} onChange={setUnitId} placeholder="Select unit" />
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">Manpower statuses</label>
              <MultiSelectDropdown options={typeOptions} selected={manpowerTypeIds} onChange={setManpowerTypeIds} placeholder="All statuses" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">Roles</label>
              <MultiSelectDropdown options={roleOptions} selected={roleIds} onChange={setRoleIds} placeholder="All roles" />
            </div>
            <div className="flex items-center gap-1.5 rounded-md bg-primary/10 px-3 py-2 text-sm text-primary">
              <Users size={14} />
              <span>{matched.length} member{matched.length === 1 ? '' : 's'} match</span>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-4 py-3">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="gap-1.5"><Save size={15} /> {saving ? 'Saving…' : 'Save'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
