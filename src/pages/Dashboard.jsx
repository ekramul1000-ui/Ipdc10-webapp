import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, LEVEL_LABELS, COMMITMENT_COLORS, COMMITMENT_LABELS } from '@/hooks/useLookups';
import StatCard from '@/components/StatCard';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import {
  Users, Building2, Network, Layers, Briefcase, FolderTree, Tags,
  UserPlus, MapPin, Search, FileBarChart, ListChecks,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from 'recharts';

const PIE_COLORS = ['#0f172a', '#2563eb', '#16a34a', '#f59e0b', '#8b5cf6', '#e11d48', '#0891b2', '#db2777'];

export default function Dashboard() {
  const navigate = useNavigate();
  const { isLoading: lookupsLoading, states, zones, units, roles, sectors, manpowerTypes } = useLookups();
  const manpower = useQuery({ queryKey: ['manpower'], queryFn: () => base44.entities.Manpower.list() });

  const people = manpower.data || [];
  const loading = lookupsLoading || manpower.isLoading;

  const stats = useMemo(() => {
    const byLevel = { central: 0, state: 0, zone: 0, unit: 0 };
    people.forEach((p) => { if (byLevel[p.administrative_level] !== undefined) byLevel[p.administrative_level]++; });
    return {
      total: people.length,
      active: people.filter((p) => p.status === 'active').length,
      ...byLevel,
    };
  }, [people]);

  const levelData = useMemo(
    () => [
      { name: 'Central', value: stats.central },
      { name: 'State', value: stats.state },
      { name: 'Zone', value: stats.zone },
      { name: 'Unit', value: stats.unit },
    ],
    [stats]
  );

  const sectorData = useMemo(() => {
    const counts = {};
    people.forEach((p) => {
      if (p.sector_id) counts[p.sector_id] = (counts[p.sector_id] || 0) + 1;
    });
    return Object.entries(counts).map(([id, value]) => ({
      name: sectors.find((s) => s.id === id)?.name || 'Unassigned',
      value,
    })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [people, sectors]);

  const commitmentData = useMemo(() => {
    const counts = { low: 0, moderate: 0, high: 0, very_high: 0 };
    people.forEach((p) => { if (counts[p.commitment_level] !== undefined) counts[p.commitment_level]++; });
    return Object.entries(counts).map(([k, v]) => ({ name: COMMITMENT_LABELS[k], value: v }));
  }, [people]);

  const quickActions = [
    { label: 'Add Manpower', icon: UserPlus, to: '/manpower/new' },
    { label: 'Add State', icon: MapPin, to: '/organization' },
    { label: 'Add Role', icon: Briefcase, to: '/roles' },
    { label: 'Add Responsibility', icon: ListChecks, to: '/responsibilities' },
    { label: 'Add Sector', icon: FolderTree, to: '/sectors' },
    { label: 'Add Type', icon: Tags, to: '/manpower-types' },
    { label: 'Search', icon: Search, to: '/search' },
    { label: 'Reports', icon: FileBarChart, to: '/reports' },
  ];

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Overview of manpower across all administrative levels"
        showBack={false}
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Central" value={stats.central.toLocaleString()} icon={Building2} accent="violet" onClick={() => navigate('/manpower?level=central')} />
        <StatCard label="State" value={stats.state.toLocaleString()} icon={Users} accent="blue" onClick={() => navigate('/manpower?level=state')} />
        <StatCard label="Zone" value={stats.zone.toLocaleString()} icon={Network} accent="amber" onClick={() => navigate('/manpower?level=zone')} />
        <StatCard label="Unit" value={stats.unit.toLocaleString()} icon={Layers} accent="rose" onClick={() => navigate('/manpower?level=unit')} />
      </div>

      {/* Quick actions */}
      <div className="mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Quick Actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {quickActions.map((a) => (
            <button
              key={a.label}
              onClick={() => navigate(a.to)}
              className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 text-center transition-shadow hover:shadow-md"
            >
              <div className="grid h-10 w-10 place-items-center rounded-lg bg-slate-900 text-white">
                <a.icon size={18} />
              </div>
              <span className="text-xs font-medium text-slate-700">{a.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Charts */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="mb-4 text-base font-semibold text-slate-900">Manpower by Administrative Level</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={levelData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#64748b" />
              <YAxis tick={{ fontSize: 12 }} stroke="#64748b" allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0' }} />
              <Bar dataKey="value" fill="#0f172a" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="mb-4 text-base font-semibold text-slate-900">Manpower by Sector</h3>
          {sectorData.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">No sector data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={sectorData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} innerRadius={50} paddingAngle={2}>
                  {sectorData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <h3 className="mb-4 text-base font-semibold text-slate-900">Commitment Level Distribution</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={commitmentData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
              <XAxis type="number" tick={{ fontSize: 12 }} stroke="#64748b" allowDecimals={false} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 12 }} stroke="#64748b" width={80} />
              <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0' }} />
              <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                {commitmentData.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}