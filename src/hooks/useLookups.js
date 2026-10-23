import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

// Loads all reference data once and caches it via react-query.
export function useLookups() {
  const states = useQuery({ queryKey: ['states'], queryFn: () => base44.entities.State.list() });
  const zones = useQuery({ queryKey: ['zones'], queryFn: () => base44.entities.Zone.list() });
  const units = useQuery({ queryKey: ['units'], queryFn: () => base44.entities.Unit.list() });
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => base44.entities.Role.list() });
  const responsibilities = useQuery({ queryKey: ['responsibilities'], queryFn: () => base44.entities.Responsibility.list() });
  const sectors = useQuery({ queryKey: ['sectors'], queryFn: () => base44.entities.Sector.list() });
  const manpowerTypes = useQuery({ queryKey: ['manpowerTypes'], queryFn: () => base44.entities.ManpowerType.list() });

  const isLoading =
    states.isLoading || zones.isLoading || units.isLoading ||
    roles.isLoading || responsibilities.isLoading || sectors.isLoading || manpowerTypes.isLoading;

  return {
    isLoading,
    states: states.data || [],
    zones: zones.data || [],
    units: units.data || [],
    roles: [...(roles.data || [])].map(r => ({
      ...r,
      administrative_level: String(r.administrative_level || 'state').toLowerCase()
    })).sort(
      (a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999) || String(a.name || '').localeCompare(String(b.name || ''))
    ),
    responsibilities: responsibilities.data || [],
    sectors: sectors.data || [],
    manpowerTypes: manpowerTypes.data || [],
  };
}

export const nameById = (list, id) => {
  if (!id || !list) return '';
  const item = list.find((x) => x.id === id);
  return item ? item.name : '';
};

export const LEVEL_LABELS = {
  central: 'Central',
  state: 'State',
  zone: 'Zone',
  unit: 'Unit',
};

export const COMMITMENT_LABELS = {
  low: 'Low',
  moderate: 'Moderate',
  high: 'High',
  very_high: 'Very High',
};

export const COMMITMENT_COLORS = {
  low: 'bg-slate-100 text-slate-700',
  moderate: 'bg-blue-100 text-blue-700',
  high: 'bg-amber-100 text-amber-700',
  very_high: 'bg-emerald-100 text-emerald-700',
};

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Global date format: dd-mmm-yy (e.g. 12-Mar-26)
export const formatDate = (value) => {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const dd = String(d.getDate()).padStart(2, '0');
  const mmm = MONTH_ABBR[d.getMonth()];
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}-${mmm}-${yy}`;
};
