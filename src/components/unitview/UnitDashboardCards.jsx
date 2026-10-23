import React from 'react';
import { Users, BookOpen, NotebookText, Wallet, ArrowUpRight } from 'lucide-react';

// Colorful dashboard cards for the 4 core unit modules — uniform sizing, 2-up on phones.
const CARD_STYLES = {
  manpower: { icon: Users, label: 'Unit Manpower', grad: 'from-emerald-500 to-teal-600' },
  library: { icon: BookOpen, label: 'Unit Library', grad: 'from-sky-500 to-blue-600' },
  records: { icon: NotebookText, label: 'Record Book', grad: 'from-violet-500 to-purple-600' },
  finance: { icon: Wallet, label: 'Unit Financial', grad: 'from-amber-500 to-orange-600' },
};

export default function UnitDashboardCards({ stats, onOpen }) {
  const items = [
    { key: 'manpower', value: stats?.manpower?.count, sub: stats?.manpower ? `${stats.manpower.active} active` : '' },
    { key: 'library', value: stats?.library?.titles, sub: stats?.library ? `${stats.library.available} of ${stats.library.copies} copies available` : '' },
    { key: 'records', value: stats?.records?.count, sub: stats?.records ? `${stats.records.thisMonth} this month` : '' },
    { key: 'finance', value: stats?.finance ? `$${stats.finance.contributed.toLocaleString()}` : undefined, sub: stats?.finance ? `$${stats.finance.spent.toLocaleString()} spent · $${stats.finance.contributedAll.toLocaleString()} all-time` : '' },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(({ key, value, sub }) => {
        const s = CARD_STYLES[key];
        const Icon = s.icon;
        return (
          <button
            key={key}
            onClick={() => onOpen(key)}
            className={`group flex min-h-[136px] flex-col justify-between rounded-xl bg-gradient-to-br p-4 text-left text-white shadow-md transition-transform hover:scale-[1.02] active:scale-[0.98] ${s.grad}`}
          >
            <div className="flex items-center justify-between">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/20"><Icon size={18} /></div>
              <ArrowUpRight size={16} className="opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <div className="mt-4">
              <div className="text-2xl font-bold leading-tight">{value ?? '…'}</div>
              <div className="mt-0.5 text-xs font-semibold">{s.label}</div>
              {sub && <div className="mt-0.5 text-[11px] leading-tight opacity-80">{sub}</div>}
            </div>
          </button>
        );
      })}
    </div>
  );
}