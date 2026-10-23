import React, { useState, useEffect, useRef } from 'react';
import { Trash2, ChevronDown, Check, Pencil } from 'lucide-react';

// Multi-select forms dropdown. Checkboxes pick forms for batch
// Print / Export; the "Edit" action sets the active form to edit below.
// Props:
//   forms, activeId, onSelect(id), checked (ids[]), onCheck(ids[]), onDelete(id), renderLabel(form, index)
export default function MultiFormSelector({ forms, activeId, onSelect, checked, onCheck, onDelete, renderLabel, className = 'w-64' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const active = forms.find((f) => f.id === activeId);
  const activeIndex = forms.indexOf(active);
  const selectedCount = checked.length;
  const allSelected = selectedCount === forms.length;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex h-8 ${className} items-center justify-between rounded-md border border-input bg-transparent px-3 text-sm shadow-sm`}
      >
        <span className="truncate">
          {active ? renderLabel(active, activeIndex) : 'Select form'}
          {selectedCount > 0 && <span className="ml-1 text-xs text-slate-400">· {selectedCount} selected</span>}
        </span>
        <ChevronDown size={14} className="shrink-0 opacity-50" />
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-72 rounded-md border border-slate-200 bg-white p-1 shadow-lg">
          <div className="mb-1 flex items-center justify-between px-2 py-1">
            <span className="text-xs font-medium text-slate-600">Select forms to batch print / export</span>
            <button
              onClick={() => onCheck(allSelected ? [] : forms.map((f) => f.id))}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              {allSelected ? 'Clear' : 'All'}
            </button>
          </div>
          {forms.map((f, i) => {
            const on = checked.includes(f.id);
            return (
              <div key={f.id} className={`flex items-center justify-between rounded ${f.id === activeId ? 'bg-slate-100' : 'hover:bg-slate-50'}`}>
                <button
                  type="button"
                  onClick={() => onCheck(on ? checked.filter((x) => x !== f.id) : [...checked, f.id])}
                  className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-sm"
                >
                  <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'}`}>
                    {on && <Check size={11} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{renderLabel(f, i)}</span>
                </button>
                <div className="flex shrink-0 items-center">
                  <button type="button" title="Edit this form" onClick={() => { onSelect(f.id); setOpen(false); }} className="px-1.5 py-1.5 text-slate-400 hover:text-slate-900">
                    <Pencil size={12} />
                  </button>
                  {forms.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onDelete(f.id); }}
                      className="mr-1 rounded p-1 text-rose-600 opacity-60 hover:bg-rose-50 hover:opacity-100"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}