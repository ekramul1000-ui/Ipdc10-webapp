import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Printer, ChevronDown, Check } from 'lucide-react';
import { LEVEL_LABELS } from '@/hooks/useLookups';
import { printSessionSetup } from '@/components/session/printSession';

// Print dropdown with multi-selection: tick the levels to include, then Print.
export default function PrintMenu({ session, roles, assignments, manpowers }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(['all']);
  const ref = useRef(null);

  useEffect(() => {
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const toggle = (lvl) => {
    setSelected((prev) => {
      if (lvl === 'all') return ['all'];
      const next = prev.filter((x) => x !== 'all');
      return next.includes(lvl) ? next.filter((x) => x !== lvl) : [...next, lvl];
    });
  };

  const print = () => {
    const levels = selected.length === 0 ? ['all'] : selected;
    printSessionSetup({ session, levels, roles, assignments, manpowers });
    setOpen(false);
  };

  const options = [{ key: 'all', label: 'All Levels' }, ...Object.entries(LEVEL_LABELS).map(([k, v]) => ({ key: k, label: v }))];

  return (
    <div className="relative" ref={ref}>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen((o) => !o)}>
        <Printer size={15} /> Print <ChevronDown size={14} />
      </Button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-52 rounded-lg border border-border bg-popover p-2 shadow-lg">
          <div className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Select levels</div>
          {options.map((o) => {
            const checked = selected.includes(o.key);
            return (
              <button
                key={o.key}
                type="button"
                onClick={() => toggle(o.key)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
              >
                <span className={`grid h-4 w-4 place-items-center rounded border ${checked ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}>
                  {checked && <Check size={11} />}
                </span>
                {o.label}
              </button>
            );
          })}
          <Button size="sm" className="mt-2 w-full gap-1.5" onClick={print} disabled={selected.length === 0}>
            <Printer size={14} /> Print Selected
          </Button>
        </div>
      )}
    </div>
  );
}