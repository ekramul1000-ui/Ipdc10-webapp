import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, nameById, LEVEL_LABELS, COMMITMENT_LABELS, COMMITMENT_COLORS } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Image } from '@/components/ui/image';
import { Search as SearchIcon, Users, SlidersHorizontal, X } from 'lucide-react';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import ManpowerFilterPanel, { EMPTY_FILTERS, applyManpowerFilters } from '@/components/ManpowerFilterPanel';

export default function SearchPage() {
  const navigate = useNavigate();
  const { isLoading: lookupsLoading, states, zones, units, roles, sectors, responsibilities, manpowerTypes } = useLookups();
  const manpower = useQuery({ queryKey: ['manpower'], queryFn: () => base44.entities.Manpower.list() });
  const [query, setQuery] = useState('');
  const [field, setField] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS });

  const people = manpower.data || [];
  const lookups = { states, zones, units, roles, responsibilities, sectors, manpowerTypes };
  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = people.filter((p) => {
      const fields = {
        all: [p.full_name, p.phone, p.address, p.email, nameById(roles, p.role_id), nameById(sectors, p.sector_id), nameById(states, p.state_id), nameById(zones, p.zone_id), nameById(units, p.unit_id), nameById(manpowerTypes, p.manpower_type_id), ...(p.responsibility_ids || []).map((id) => nameById(responsibilities, id))],
        name: [p.full_name],
        phone: [p.phone],
        address: [p.address],
        role: [nameById(roles, p.role_id)],
        sector: [nameById(sectors, p.sector_id)],
        responsibility: (p.responsibility_ids || []).map((id) => nameById(responsibilities, id)),
        state: [nameById(states, p.state_id)],
        zone: [nameById(zones, p.zone_id)],
        unit: [nameById(units, p.unit_id)],
        type: [nameById(manpowerTypes, p.manpower_type_id)],
      }[field] || [];
      return fields.some((v) => (v || '').toString().toLowerCase().includes(q));
    });
    return applyManpowerFilters(matched, filters, lookups);
  }, [people, query, field, filters, states, zones, units, roles, sectors, responsibilities, manpowerTypes]);

  return (
    <div>
      <PageHeader title="Search & Filters" subtitle="Find manpower instantly across all fields" />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Start typing to search…" className="pl-10 text-base" autoFocus />
        </div>
        <Select value={field} onValueChange={setField}>
          <SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Fields</SelectItem>
            <SelectItem value="name">Name</SelectItem>
            <SelectItem value="phone">Phone</SelectItem>
            <SelectItem value="address">Address</SelectItem>
            <SelectItem value="role">Role</SelectItem>
            <SelectItem value="sector">Sector</SelectItem>
            <SelectItem value="responsibility">Responsibility</SelectItem>
            <SelectItem value="state">State</SelectItem>
            <SelectItem value="zone">Zone</SelectItem>
            <SelectItem value="unit">Unit</SelectItem>
            <SelectItem value="type">Manpower Type</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => setShowFilters((s) => !s)} className="gap-2">
          <SlidersHorizontal size={16} /> Filters
          {activeFilterCount > 0 && <span className="ml-1 rounded-full bg-slate-900 px-2 py-0.5 text-xs text-white">{activeFilterCount}</span>}
        </Button>
      </div>

      {showFilters && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-700">Advanced Filters</h3>
            {activeFilterCount > 0 && (
              <button onClick={() => setFilters({ ...EMPTY_FILTERS })} className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"><X size={14} /> Clear all</button>
            )}
          </div>
          <ManpowerFilterPanel filters={filters} onChange={setFilters} lookups={lookups} />
        </div>
      )}

      {!query && activeFilterCount === 0 ? (
        <EmptyState icon={SearchIcon} title="Search manpower" message="Type a name, phone, role, sector, or any field, or use the filters to see results." />
      ) : lookupsLoading || manpower.isLoading ? (
        <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>
      ) : results.length === 0 ? (
        <EmptyState icon={Users} title="No results" message={query ? `No matches for "${query}".` : 'No records match the selected filters.'} />
      ) : (
        <div>
          <p className="mb-3 text-sm text-slate-500">{results.length} result(s){query ? ` for "${query}"` : ''}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((p) => (
              <button key={p.id} onClick={() => navigate(`/manpower/${p.id}`)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-shadow hover:shadow-md">
                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-slate-100">
                  {p.photo_url ? <Image src={p.photo_url} alt={p.full_name} fittingType="fill" className="h-full w-full" /> : (
                    <div className="grid h-full w-full place-items-center font-semibold text-slate-400">{(p.full_name || '?').charAt(0)}</div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-slate-900">{p.full_name}</div>
                  <div className="truncate text-sm text-slate-500">{nameById(roles, p.role_id) || 'No role'}</div>
                  <div className="mt-0.5 flex gap-1.5">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{LEVEL_LABELS[p.administrative_level]}</span>
                    <span className={`rounded px-1.5 py-0.5 text-xs ${COMMITMENT_COLORS[p.commitment_level] || 'bg-slate-100'}`}>{COMMITMENT_LABELS[p.commitment_level] || '—'}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}