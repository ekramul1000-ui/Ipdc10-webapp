import React, { useState, useEffect, useRef } from 'react';
import { Plus, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PROGRAM_TYPES } from '@/components/unitview/programTypes';

// "+ Program" trigger: dropdown that generates a new form for the chosen program.
export default function ProgramMenu({ onSelect }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <Button size="sm" onClick={() => setOpen((o) => !o)} className="gap-1.5">
        <Plus size={14} /> Program <ChevronDown size={13} className="opacity-60" />
      </Button>
      {open && (
        <div className="absolute right-0 z-50 mt-1 w-56 rounded-md border border-slate-200 bg-white p-1 shadow-lg">
          {PROGRAM_TYPES.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => { onSelect(p.key); setOpen(false); }}
              className="block w-full rounded px-2 py-2 text-left text-sm hover:bg-slate-50"
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}