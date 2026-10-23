import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, nameById, LEVEL_LABELS, COMMITMENT_LABELS, COMMITMENT_COLORS } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Image } from '@/components/ui/image';
import { Users, UserPlus, Search, SlidersHorizontal, Phone, MapPin, Eye, Pencil, Trash2, Power, FolderTree, X } from 'lucide-react';
import { toast } from 'sonner';
import CardMenu from '@/components/CardMenu';

const COMMITMENT_ORDER = { low: 1, moderate: 2, high: 3, very_high: 4 };

export default function ManpowerList() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const qc = useQueryClient();
  const { isLoading: lookupsLoading, states, zones, units, roles, responsibilities, sectors, manpowerTypes } = useLookups();
  const manpower = useQuery({ queryKey: ['manpower'], queryFn: () => base44.entities.Manpower.list() });

  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState('name_asc');
  const [filters, setFilters] = useState({
    level: searchParams.get('level') || '',
    state: '',
    zone: '',
    unit: '',
    role: '',
    sector: '',
    responsibility: '',
    manpowerType: '',
    commitment: '',
    status: '',
  });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const people = manpower.data || [];
  const loading = lookupsLoading || manpower.isLoading;

  const filtered = useMemo(() => {
    let list = [...people];
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((p) => {
        const haystack = [
          p.full_name, p.phone, p.email, p.address,
          nameById(states, p.state_id), nameById(zones, p.zone_id),
          nameById(units, p.unit_id), nameById(roles, p.role_id),
          nameById(sectors, p.sector_id), nameById(manpowerTypes, p.manpower_type_id),
          ...(p.responsibility_ids || []).map((id) => nameById(responsibilities, id)),
        ].join(' ').toLowerCase();
        return haystack.includes(q);
      });
    }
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

    const [field, dir] = sort.split('_');
    list.sort((a, b) => {
      let av, bv;
      if (field === 'name') { av = (a.full_name || '').toLowerCase(); bv = (b.full_name || '').toLowerCase(); }
      else if (field === 'level') { av = a.administrative_level || ''; bv = b.administrative_level || ''; }
      else if (field === 'joining') { av = a.joining_date || ''; bv = b.joining_date || ''; }
      else if (field === 'commitment') { av = COMMITMENT_ORDER[a.commitment_level] || 0; bv = COMMITMENT_ORDER[b.commitment_level] || 0; }
      if (av < bv) return dir === 'asc' ? -1 : 1;
      if (av > bv) return dir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [people, search, filters, sort, states, zones, units, roles, sectors, responsibilities, manpowerTypes]);

  const activeFilterCount = Object.values(filters).filter(Boolean).length + (search ? 1 : 0);

  const toggleStatus = async (person) => {
    const newStatus = person.status === 'active' ? 'inactive' : 'active';
    await qc.cancelQueries({ queryKey: ['manpower'] });
    const prev = qc.getQueryData(['manpower']);
    qc.setQueryData(['manpower'], (old) =>
      (old || []).map((m) => (m.id === person.id ? { ...m, status: newStatus } : m))
    );
    try {
      await base44.entities.Manpower.update(person.id, { status: newStatus });
    } catch {
      qc.setQueryData(['manpower'], prev);
      toast.error('Failed to update status');
      return;
    }
    qc.invalidateQueries({ queryKey: ['manpower'] });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    await qc.cancelQueries({ queryKey: ['manpower'] });
    const prev = qc.getQueryData(['manpower']);
    qc.setQueryData(['manpower'], (old) => (old || []).filter((m) => m.id !== target.id));
    setDeleteTarget(null);
    try {
      try { await base44.entities.SessionAssignment.deleteMany({ manpower_id: target.id }); } catch {}
      await base44.entities.Manpower.delete(target.id);
    } catch {
      qc.setQueryData(['manpower'], prev);
      toast.error('Failed to delete member');
      return;
    }
    qc.invalidateQueries({ queryKey: ['manpower'] });
    qc.invalidateQueries({ queryKey: ['sessionAssignments'] });
  };

  const clearFilters = () => {
    setFilters({ level: '', state: '', zone: '', unit: '', role: '', sector: '', responsibility: '', manpowerType: '', commitment: '', status: '' });
    setSearch('');
  };

  const levelZones = filters.state ? zones.filter((z) => z.state_id === filters.state) : zones;
  const levelUnits = filters.zone ? units.filter((u) => u.zone_id === filters.zone) : units;

  return (
    <div>
      <PageHeader
        title="Manpower"
        subtitle={`${filtered.length} ${filtered.length === 1 ? 'person' : 'people'} found`}
      />

      {/* Search + filters bar */}
      <div className="mb-4 flex items-stretch gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, role…"
            className="h-9 pl-10"
          />
        </div>
        <Button variant="outline" data-noresize onClick={() => setShowFilters((s) => !s)} className="relative h-9 w-9 shrink-0 p-0" aria-label="Filters">
          <SlidersHorizontal size={16} />
          {activeFilterCount > 0 && (
            <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-slate-900 px-1 text-[10px] text-white">{activeFilterCount}</span>
          )}
        </Button>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-700">Advanced Filters</h3>
            {activeFilterCount > 0 && (
              <button onClick={clearFilters} className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900">
                <X size={14} /> Clear all
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <Label className="text-xs">Administrative Level</Label>
              <Select value={filters.level || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, level: v === 'all' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="All levels" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All levels</SelectItem>
                  {Object.entries(LEVEL_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">State</Label>
              <Select value={filters.state} onValueChange={(v) => setFilters((f) => ({ ...f, state: v, zone: '', unit: '' }))}>
                <SelectTrigger><SelectValue placeholder="All states" /></SelectTrigger>
                <SelectContent>{states.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Zone</Label>
              <Select value={filters.zone} onValueChange={(v) => setFilters((f) => ({ ...f, zone: v, unit: '' }))}>
                <SelectTrigger><SelectValue placeholder="All zones" /></SelectTrigger>
                <SelectContent>{levelZones.map((z) => <SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Unit</Label>
              <Select value={filters.unit} onValueChange={(v) => setFilters((f) => ({ ...f, unit: v }))}>
                <SelectTrigger><SelectValue placeholder="All units" /></SelectTrigger>
                <SelectContent>{levelUnits.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Role</Label>
              <Select value={filters.role} onValueChange={(v) => setFilters((f) => ({ ...f, role: v }))}>
                <SelectTrigger><SelectValue placeholder="All roles" /></SelectTrigger>
                <SelectContent>{roles.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Sector</Label>
              <Select value={filters.sector} onValueChange={(v) => setFilters((f) => ({ ...f, sector: v }))}>
                <SelectTrigger><SelectValue placeholder="All sectors" /></SelectTrigger>
                <SelectContent>{sectors.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Responsibility</Label>
              <Select value={filters.responsibility} onValueChange={(v) => setFilters((f) => ({ ...f, responsibility: v }))}>
                <SelectTrigger><SelectValue placeholder="All responsibilities" /></SelectTrigger>
                <SelectContent>{responsibilities.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Manpower Type</Label>
              <Select value={filters.manpowerType} onValueChange={(v) => setFilters((f) => ({ ...f, manpowerType: v }))}>
                <SelectTrigger><SelectValue placeholder="All types" /></SelectTrigger>
                <SelectContent>{manpowerTypes.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Commitment Level</Label>
              <Select value={filters.commitment} onValueChange={(v) => setFilters((f) => ({ ...f, commitment: v }))}>
                <SelectTrigger><SelectValue placeholder="All levels" /></SelectTrigger>
                <SelectContent>{Object.entries(COMMITMENT_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Status</Label>
              <Select value={filters.status} onValueChange={(v) => setFilters((f) => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No manpower records found"
          message={activeFilterCount > 0 ? 'Try adjusting your search or filters.' : 'Add your first manpower record to get started.'}
          action={<Button onClick={() => navigate('/manpower/new')} className="gap-2"><UserPlus size={16} /> Add Manpower</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => (
            <div key={p.id} className="relative rounded-xl border border-slate-200 bg-white p-3 transition-shadow hover:shadow-md">
              <div className="absolute right-1.5 top-1.5 z-10">
                <CardMenu items={[
                  { label: 'View', icon: <Eye size={14} />, onClick: () => navigate(`/manpower/${p.id}`) },
                  { label: 'Edit', icon: <Pencil size={14} />, onClick: () => navigate(`/manpower/${p.id}/edit`) },
                  { label: p.status === 'active' ? 'Deactivate' : 'Activate', icon: <Power size={14} />, onClick: () => toggleStatus(p) },
                  { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => setDeleteTarget(p) },
                ]} />
              </div>
              <div className="flex items-start gap-2.5 pr-7">
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-slate-100">
                  {p.photo_url ? (
                    <Image src={p.photo_url} alt={p.full_name} fittingType="fill" className="h-full w-full" />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-base font-semibold text-muted-foreground">
                      {(p.full_name || '?').charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <button onClick={() => navigate(`/manpower/${p.id}`)} className="block truncate text-left text-sm font-semibold text-slate-900 hover:underline">
                    {p.full_name}
                  </button>
                  <div className="truncate text-xs text-slate-500">{nameById(roles, p.role_id) || 'No role assigned'}</div>
                </div>
              </div>

              <div className="mt-2 space-y-0.5 text-xs text-slate-500">
                <div className="flex items-center gap-1.5"><MapPin size={12} className="shrink-0" /> <span className="truncate">{[nameById(states, p.state_id), nameById(zones, p.zone_id), nameById(units, p.unit_id)].filter(Boolean).join(' • ') || 'No location'}</span></div>
                <div className="flex items-center gap-1.5"><Phone size={12} className="shrink-0" /> <span>{p.phone || '—'}</span></div>
              </div>
              {p.status === 'inactive' && <div className="mt-1.5"><span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[11px] font-medium text-rose-700">Inactive</span></div>}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.full_name}?`}
        description="This will permanently remove the manpower record. This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </div>
  );
}