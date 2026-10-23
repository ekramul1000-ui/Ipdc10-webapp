import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useLookups, nameById } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import { Tags } from 'lucide-react';

export default function ManpowerStatusDetail() {
  const { id } = useParams();
  const { states, roles, units } = useLookups();
  const [type, setType] = useState(null);
  const [members, setMembers] = useState([]);

  useEffect(() => {
    base44.entities.ManpowerType.get(id).then(setType).catch(() => setType(null));
    base44.entities.Manpower.list().then((all) => setMembers(all.filter((p) => p.manpower_type_id === id)));
  }, [id]);

  if (!type) {
    return <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>;
  }

  const byState = {};
  members.forEach((p) => { const sid = p.state_id || 'none'; (byState[sid] = byState[sid] || []).push(p); });
  const groups = Object.entries(byState)
    .map(([sid, list]) => ({ name: sid === 'none' ? 'Unassigned' : (nameById(states, sid) || '—'), list }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div>
      <PageHeader title={type.name} subtitle={`${members.length} manpower · grouped by state`} />
      {members.length === 0 ? (
        <EmptyState icon={Tags} title="No manpower with this status" message="No members are currently assigned this manpower status." />
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <div key={g.name} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 p-3">
                <h3 className="text-sm font-semibold text-slate-800">{g.name}</h3>
                <span className="text-xs text-slate-500">{g.list.length}</span>
              </div>
              <div className="divide-y divide-slate-50">
                {g.list.map((p) => (
                  <Link key={p.id} to={`/manpower/${p.id}`} className="flex items-center gap-3 p-3 hover:bg-slate-50">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 font-semibold text-slate-500">{(p.full_name || '?').charAt(0).toUpperCase()}</div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-slate-900">{p.full_name}</div>
                      <div className="truncate text-sm text-slate-500">{nameById(roles, p.role_id) || 'No role'}{nameById(units, p.unit_id) ? ` · ${nameById(units, p.unit_id)}` : ''}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}