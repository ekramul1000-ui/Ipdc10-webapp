import React, { useState, useEffect, useRef } from 'react';
import { Trash2, ChevronDown } from 'lucide-react';

// Custom multi-form picker: lists forms, click to select, trash button per item to delete.
// renderLabel(form, index) -> string shown for each row; renderActive(active) -> trigger text.
export default function FormSelector({ forms, activeId, onSelect, onDelete, renderLabel, renderActive, className = 'w-56' }) {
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
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} className={`flex h-8 ${className} items-center justify-between rounded-md border border-input bg-transparent px-3 text-sm shadow-sm`}>
        <span className="truncate">{active ? (renderActive ? renderActive(active, activeIndex) : renderLabel(active, activeIndex)) : 'Select form'}</span>
        <ChevronDown size={14} className="shrink-0 opacity-50" />
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-64 rounded-md border border-slate-200 bg-white p-1 shadow-lg">
          {forms.length === 0 && <div className="px-2 py-2 text-sm text-slate-400">No forms</div>}
          {forms.map((f, i) => (
            <div key={f.id} className={`group flex items-center justify-between rounded ${f.id === activeId ? 'bg-slate-100' : 'hover:bg-slate-50'}`}>
              <button type="button" onClick={() => { onSelect(f.id); setOpen(false); }} className="min-w-0 flex-1 truncate px-2 py-1.5 text-left text-sm">
                {renderLabel(f, i)}
              </button>
              {forms.length > 1 && (
                <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(f.id); }} className="mr-1 shrink-0 rounded p-1 text-rose-600 opacity-60 hover:bg-rose-50 hover:opacity-100">
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}