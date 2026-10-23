import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

// Multi-select dropdown with checkboxes, alphabetically sorted options and a
// search box for long lists (units, roles, …).
export default function MultiSelectFilter({ label, options, selected, onChange, placeholder = 'All' }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);
  useEffect(() => { if (!open) setQuery(''); }, [open]);

  const sorted = useMemo(
    () => [...options].sort((a, b) => (a.label || '').localeCompare(b.label || '')),
    [options]
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? sorted.filter((o) => (o.label || '').toLowerCase().includes(q)) : sorted;
  }, [sorted, query]);

  const toggle = (val) => {
    if (selected.includes(val)) onChange(selected.filter((v) => v !== val));
    else onChange([...selected, val]);
  };
  const count = selected.length;

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex h-9 w-full items-center justify-between rounded-md border border-input bg-transparent px-3 text-sm shadow-sm">
        <span className="truncate">
          {label}
          {count > 0 && <span className="ml-1.5 rounded-full bg-slate-900 px-1.5 text-[10px] text-white">{count}</span>}
        </span>
        <ChevronDown size={14} className="shrink-0 opacity-50" />
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-56 rounded-md border border-slate-200 bg-white p-1 shadow-lg">
          <div className="flex items-center gap-1.5 border-b border-slate-100 px-2 py-1.5">
            <Search size={13} className="shrink-0 text-slate-400" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </div>
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-xs text-slate-500">{count > 0 ? `${count} selected` : placeholder}</span>
            {count > 0 && <button onClick={() => onChange([])} className="text-xs text-slate-500 hover:text-slate-900"><X size={12} /></button>}
          </div>
          <div className="max-h-52 overflow-auto">
            {filtered.length === 0 ? (
              <div className="px-2 py-2 text-sm text-slate-400">No matches</div>
            ) : filtered.map((o) => {
              const checked = selected.includes(o.value);
              return (
                <button key={o.value} type="button" onClick={() => toggle(o.value)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-slate-50">
                  <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${checked ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'}`}>
                    {checked && <Check size={11} />}
                  </span>
                  <span className="truncate">{o.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}