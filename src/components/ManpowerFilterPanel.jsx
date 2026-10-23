import React from 'react';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { LEVEL_LABELS, COMMITMENT_LABELS } from '@/hooks/useLookups';

// Shared advanced filter grid for manpower (used by Search, Reports, and Manpower list).
// filters: { level, state, zone, unit, role, sector, responsibility, manpowerType, commitment, status }
// onChange: (next) => void  — receives the full next filters object
export const EMPTY_FILTERS = {
  level: '', state: '', zone: '', unit: '', role: '', sector: '',
  responsibility: '', manpowerType: '', commitment: '', status: '',
};

export default function ManpowerFilterPanel({ filters, onChange, lookups }) {
  const { states, zones, units, roles, responsibilities, sectors, manpowerTypes } = lookups;
  const set = (patch) => onChange({ ...filters, ...patch });
  const levelZones = filters.state ? zones.filter((z) => z.state_id === filters.state) : zones;
  const levelUnits = filters.zone ? units.filter((u) => u.zone_id === filters.zone) : units;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div>
        <Label className="text-xs">Administrative Level</Label>
        <Select value={filters.level || 'all'} onValueChange={(v) => set({ level: v === 'all' ? '' : v })}>
          <SelectTrigger><SelectValue placeholder="All levels" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All levels</SelectItem>
            {Object.entries(LEVEL_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">State</Label>
        <Select value={filters.state} onValueChange={(v) => set({ state: v, zone: '', unit: '' })}>
          <SelectTrigger><SelectValue placeholder="All states" /></SelectTrigger>
          <SelectContent>{states.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Zone</Label>
        <Select value={filters.zone} onValueChange={(v) => set({ zone: v, unit: '' })}>
          <SelectTrigger><SelectValue placeholder="All zones" /></SelectTrigger>
          <SelectContent>{levelZones.map((z) => <SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Unit</Label>
        <Select value={filters.unit} onValueChange={(v) => set({ unit: v })}>
          <SelectTrigger><SelectValue placeholder="All units" /></SelectTrigger>
          <SelectContent>{levelUnits.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Role</Label>
        <Select value={filters.role} onValueChange={(v) => set({ role: v })}>
          <SelectTrigger><SelectValue placeholder="All roles" /></SelectTrigger>
          <SelectContent>{roles.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Sector</Label>
        <Select value={filters.sector} onValueChange={(v) => set({ sector: v })}>
          <SelectTrigger><SelectValue placeholder="All sectors" /></SelectTrigger>
          <SelectContent>{sectors.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Responsibility</Label>
        <Select value={filters.responsibility} onValueChange={(v) => set({ responsibility: v })}>
          <SelectTrigger><SelectValue placeholder="All responsibilities" /></SelectTrigger>
          <SelectContent>{responsibilities.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Manpower Type</Label>
        <Select value={filters.manpowerType} onValueChange={(v) => set({ manpowerType: v })}>
          <SelectTrigger><SelectValue placeholder="All types" /></SelectTrigger>
          <SelectContent>{manpowerTypes.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Commitment Level</Label>
        <Select value={filters.commitment} onValueChange={(v) => set({ commitment: v })}>
          <SelectTrigger><SelectValue placeholder="All levels" /></SelectTrigger>
          <SelectContent>{Object.entries(COMMITMENT_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Status</Label>
        <Select value={filters.status} onValueChange={(v) => set({ status: v })}>
          <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

// Applies the same filter logic used by the Manpower list to a set of records.
export function applyManpowerFilters(people, filters, lookups) {
  const { states, zones, units, responsibilities } = lookups;
  let list = [...people];
  Object.entries(filters).forEach(([key, val]) => {
    if (!val) return;
    if (key === 'level') list = list.filter((p) => p.administrative_level === val);
    else if (key === 'state') list = list.filter((p) => p.state_id === val);
    else if (key === 'zone') list = list.filter((p) => p.zone_id === val);
    else if (key === 'unit') list = list.filter((p) => p.unit_id === val);
    else if (key === 'role') list = list.filter((p) => p.role_id === val || p.secondary_role_id === val);
    else if (key === 'sector') list = list.filter((p) => p.sector_id === val);
    else if (key === 'responsibility') list = list.filter((p) => (p.responsibility_ids || []).includes(val));
    else if (key === 'manpowerType') list = list.filter((p) => p.manpower_type_id === val);
    else if (key === 'commitment') list = list.filter((p) => p.commitment_level === val);
    else if (key === 'status') list = list.filter((p) => p.status === val);
  });
  return list;
}