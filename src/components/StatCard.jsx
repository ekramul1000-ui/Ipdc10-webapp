import React from 'react';

export default function StatCard({ label, value, icon: Icon, accent = 'slate', onClick }) {
  const accents = {
    slate: 'bg-muted text-foreground',
    blue: 'bg-blue-100 text-blue-700',
    emerald: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-700',
    violet: 'bg-violet-100 text-violet-700',
    rose: 'bg-rose-100 text-rose-700',
  };
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className={`flex items-center gap-4 rounded-xl border border-border bg-card p-5 text-left transition-shadow hover:shadow-md ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
    >
      {Icon && (
        <div className={`grid h-12 w-12 place-items-center rounded-lg ${accents[accent]}`}>
          <Icon size={22} />
        </div>
      )}
      <div>
        <div className="text-2xl font-bold text-card-foreground">{value}</div>
        <div className="text-sm text-muted-foreground">{label}</div>
      </div>
    </button>
  );
}